// Pruebas de regresión de los flujos críticos del calendario. Se corren con `npm run prueba`
// antes de cada publicación: compila, sirve dist/ con `astro preview`, usa el servidor de
// desarrollo para los parámetros ?hoy=…, y conduce Chrome con puppeteer-core.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '/adviento-daniela/';

/** Servidor que Astro ya tiene registrado para este proyecto (.astro/dev.json o preview.json), si lo hay. */
function servidorDelProyecto(comando) {
  try {
    return new URL(BASE, JSON.parse(readFileSync(join(RAIZ, `.astro/${comando}.json`), 'utf8')).url).href;
  } catch {
    return null;
  }
}

const DEV = process.env.PRUEBA_DEV ?? servidorDelProyecto('dev') ?? `http://127.0.0.1:4325${BASE}`;
const PUERTO_PROD = 4347;
// Astro admite un solo `astro preview` por proyecto: si ya hay uno, se reutiliza (relee dist/ en cada petición).
let PROD = `http://127.0.0.1:${PUERTO_PROD}${BASE}`;
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Otro lanzador del CLI de Astro (p. ej., si el Node del sistema es más viejo de lo que pide el binario).
const ASTRO = process.env.PRUEBA_ASTRO ?? join(RAIZ, 'node_modules/astro/bin/astro.mjs');
const MOVIL = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const ESCRITORIO = { width: 1280, height: 800 };
const PROGRESO = 'adviento-daniela:progreso:v1';
const SIN_NOVEDADES = { 'adviento-daniela:novedades:v1': '1' }; // la tira de novedades es modal y taparía los toques
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
class Omitida extends Error {}
function afirmar(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

// ── Procesos (sin shell: en Windows, matar el shell dejaría vivo el servidor) ─────────
const hijos = [];
function lanzarAstro(args) {
  const h = spawn(process.execPath, [ASTRO, ...args], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = '';
  h.stdout.on('data', (d) => (salida += d));
  h.stderr.on('data', (d) => (salida += d));
  h.salida = () => salida;
  hijos.push(h);
  return h;
}
function apagarHijos() {
  for (const h of hijos) if (h.exitCode === null) h.kill();
}
process.on('SIGINT', () => {
  apagarHijos();
  process.exit(130);
});

async function responde(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    return false;
  }
}

async function esperarServidor(url, h, ms = 60000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await responde(url)) return;
    if (h.exitCode !== null) throw new Error(`el servidor se cerró:\n${h.salida().slice(-1500)}`);
    await dormir(300);
  }
  throw new Error(`${url} no respondió en ${ms / 1000} s`);
}

function compilar() {
  const h = lanzarAstro(['build']);
  return new Promise((r) => h.on('exit', (codigo) => r({ ok: codigo === 0, salida: h.salida() })));
}

// ── Utilidades de página ──────────────────────────────────────────────────────
const diagnostico = (p) =>
  p
    .evaluate(() => {
      const reto = document.querySelector('[data-reto]');
      return JSON.stringify({
        url: location.href,
        acceso: document.documentElement.dataset.acceso,
        bloqueo: document.documentElement.dataset.bloqueo ?? null,
        reloj: document.querySelector('.fechario')?.dataset.reloj,
        reto: reto?.open ? reto.dataset.fase : 'cerrado',
        serie: document.querySelector('[data-serie-texto]')?.textContent || null,
        carta: Boolean(document.querySelector('[data-carta]')?.open),
      });
    })
    .catch(() => '(página no disponible)');

async function esperar(p, fn, mensaje, { args = [], ms = 15000 } = {}) {
  try {
    return await p.waitForFunction(fn, { timeout: ms, polling: 50 }, ...args);
  } catch (e) {
    if (e?.name !== 'TimeoutError') throw e;
    throw new Error(`${mensaje} (tras ${ms / 1000} s; estado: ${await diagnostico(p)})`);
  }
}

async function clic(p, selector) {
  try {
    await p.locator(selector).setTimeout(15000).click();
  } catch (e) {
    if (e?.name !== 'TimeoutError') throw e;
    throw new Error(`no se pudo pulsar ${selector} (estado: ${await diagnostico(p)})`);
  }
}

/** Escribe claves en localStorage del origen antes de cargar la página de verdad. */
async function sembrar(p, base, datos) {
  await p.goto(base + 'favicon.svg');
  await p.evaluate((d) => {
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
  }, datos);
}

async function abrirPlana(p, url) {
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await esperar(
    p,
    () => document.querySelector('.fechario')?.dataset.reloj === 'verificado' && document.querySelector('.vineta')?.dataset.estado,
    'la plana no terminó de arrancar con hora verificada',
    { ms: 30000 },
  );
}

const estados = (p, dias) => p.evaluate((ds) => ds.map((d) => document.getElementById(`vineta-${d}`)?.dataset.estado), dias);
const progresoGuardado = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), PROGRESO);

async function girar(p) {
  await esperar(
    p,
    () => {
      const d = document.querySelector('[data-reto]');
      const b = d?.querySelector('[data-accion="girar"]');
      return d?.open && d.dataset.fase === 'ruleta' && b && !b.hidden && !b.disabled;
    },
    'la ruleta no quedó lista para girar',
  );
  await clic(p, '[data-accion="girar"]');
  await esperar(p, () => !document.querySelector('[data-ruleta-resultado]').hidden, 'la ruleta no anunció ningún reto');
}

async function empezarReto(p) {
  await esperar(
    p,
    () => {
      const d = document.querySelector('[data-reto]');
      return d.dataset.fase === 'antesala' && !d.querySelector('[data-accion="empezar"]').disabled;
    },
    'la antesala no habilitó «¡Empezar!»',
    { ms: 20000 },
  );
  await clic(p, '[data-accion="empezar"]');
  await esperar(p, () => document.querySelector('[data-reto]').dataset.fase === 'curso', 'el reto no empezó');
}

async function empezarYGanar(p) {
  await empezarReto(p);
  await p.evaluate(() => window.__ganarReto());
}

/** Qué gajo queda bajo la aguja (arriba, 0°) según el ángulo de .ruleta__gira y el centro de cada gajo. */
function leerRuleta() {
  const angulo = (t) => Number(/rotate\(\s*(-?[\d.e+-]+)/.exec(t ?? '')?.[1]);
  const gira = document.querySelector('.ruleta__gira');
  const a = angulo(gira.getAttribute('transform'));
  const gajos = [...gira.querySelectorAll('.ruleta__gajo')];
  const ancho = 360 / gajos.length;
  const bajo = ((-a % 360) + 360) % 360; // ángulo de la rueda que la rotación lleva hasta la aguja
  let bajoAguja = null;
  let margen = -1;
  // El gajo elegido se reordena en el DOM: el centro se lee de su propia rotación, no de su posición.
  for (const g of gajos) {
    const centro = angulo(g.querySelector('g[transform^="rotate("]')?.getAttribute('transform'));
    const distancia = Math.abs(((bajo - centro + 540) % 360) - 180);
    if (distancia < ancho / 2) {
      bajoAguja = g.dataset.tipo;
      margen = ancho / 2 - distancia;
    }
  }
  return {
    a: Math.round(a * 10) / 10,
    n: gajos.length,
    bajoAguja,
    margen: Math.round(margen * 10) / 10,
    elegidos: [...gira.querySelectorAll('.ruleta__gajo--elegido')].map((g) => g.dataset.tipo),
    anunciado: document.querySelector('[data-ruleta-resultado]').dataset.tipo ?? null,
  };
}

function archivosDist() {
  const dist = join(RAIZ, 'dist');
  return readdirSync(dist, { recursive: true })
    .map(String)
    .filter((f) => /\.(html|js|mjs)$/.test(f))
    .map((f) => join(dist, f));
}

/** La clave no se escribe en el repositorio (es público): se deduce del resumen publicado. */
function fechaDeClave(resumen) {
  for (let mes = 1; mes <= 12; mes++) {
    for (let dia = 1; dia <= 31; dia++) {
      const dm = `${String(dia).padStart(2, '0')}-${String(mes).padStart(2, '0')}`;
      if (createHash('sha256').update(`adviento-daniela:${dm}`).digest('hex') === resumen) return { dia, mes };
    }
  }
  return null;
}

const leerCuenta = (p) =>
  p.$eval('[data-bloqueo-reloj]', (r) => ['h', 'm', 's'].map((k) => r.querySelector(`[data-bloqueo-${k}]`).textContent).join(':'));
const aSegundos = (hms) => hms.split(':').reduce((t, x) => t * 60 + Number(x), 0);
function cuentaCuerda(cuenta, fin) {
  const esperado = Math.max(0, (fin - Date.now()) / 1000);
  return /^\d{2}:[0-5]\d:[0-5]\d$/.test(cuenta) && Math.abs(aSegundos(cuenta) - esperado) < 120;
}

// ── Pruebas ───────────────────────────────────────────────────────────────────
async function progresoAntiguo(t) {
  const p = await t.pagina();
  const antiguo = { abiertos: [1, 2], vistos: ['juego:memoria'], ultimoReto: 'juego:memoria', intentos: { 2: 1 } };
  await sembrar(p, DEV, { [PROGRESO]: JSON.stringify(antiguo) });
  await abrirPlana(p, `${DEV}?hoy=2026-12-03`);
  const [e1, e2, e3] = await estados(p, [1, 2, 3]);
  afirmar(e1 === 'leida' && e2 === 'leida', `con el progreso antiguo, las viñetas 1 y 2 están «${e1}» y «${e2}», no «leida»`);
  afirmar(e3 === 'hoy', `la viñeta 3 está «${e3}», no «hoy»`);
  const r = await p.evaluate((k) => ({ principal: localStorage.getItem(k), copia: localStorage.getItem(`${k}:copia`) }), PROGRESO);
  afirmar(r.copia !== null, 'no se creó la copia espejo «…:v1:copia»');
  const copia = JSON.parse(r.copia);
  const principal = JSON.parse(r.principal);
  afirmar(String(copia.abiertos) === '1,2', `la copia no conserva los días abiertos: ${r.copia}`);
  afirmar(String(principal.abiertos) === '1,2' && principal.intentos?.['2'] === 1, `el guardado principal cambió: ${r.principal}`);
  return 'viñetas 1–2 leídas, 3 hoy; copia espejo creada';
}

async function ruletaCae(t, viewport) {
  const p = await t.pagina(viewport);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-03&abrir=3&singuardia=1`);
  const giros = [];
  for (let i = 1; i <= 5; i++) {
    if (i > 1) {
      await clic(p, 'section[data-solo="antesala"] [data-accion="cerrar"]');
      await esperar(p, () => !document.querySelector('[data-reto]').open, '«Ahora no» no cerró el reto');
      await clic(p, '#vineta-3');
    }
    await girar(p);
    const g = await p.evaluate(leerRuleta);
    giros.push(g);
    afirmar(g.elegidos.length === 1, `giro ${i}: hay ${g.elegidos.length} gajos marcados como elegidos`);
    afirmar(
      g.bajoAguja !== null && g.bajoAguja === g.elegidos[0] && g.elegidos[0] === g.anunciado,
      `giro ${i}: la aguja señala «${g.bajoAguja}», el gajo elegido es «${g.elegidos[0]}» y se anunció «${g.anunciado}» (rotate(${g.a}), ${g.n} gajos)`,
    );
  }
  await empezarYGanar(p);
  await esperar(p, () => document.querySelector('[data-carta]')?.open, 'tras ganar, la carta del día 3 no se abrió', { ms: 20000 });
  const fin = await p.evaluate(() => ({
    estado: document.getElementById('vineta-3').dataset.estado,
    titulo: document.querySelector('[data-carta-titulo]').textContent.trim(),
  }));
  afirmar(fin.estado === 'leida', `tras ganar, la viñeta 3 está «${fin.estado}»`);
  afirmar(fin.titulo, 'la carta del día 3 se abrió sin título');
  afirmar((await progresoGuardado(p))?.abiertos?.includes(3), 'el día 3 no quedó guardado como abierto');
  const margen = Math.min(...giros.map((g) => g.margen));
  return `5 giros (${giros.map((g) => g.elegidos[0]).join(', ')}), margen mínimo ${margen}°; carta 3 abierta`;
}

/** Para evaluateOnNewDocument: quita data-por-escribir en cuanto aparece (como si todo estuviera escrito). */
const quitarPorEscribir = () =>
  new MutationObserver((_, o) => {
    const n = document.getElementById('cartas-selladas');
    if (!n) return;
    n.removeAttribute('data-por-escribir');
    o.disconnect();
  }).observe(document, { childList: true, subtree: true });

/** Toca la viñeta y devuelve el texto visible de su cartela (falla si la cartela no aparece junto a ella). */
async function tocarYLeerCartela(p, dia) {
  await clic(p, `#vineta-${dia}`);
  await esperar(
    p,
    (d) => !document.querySelector('[data-cartela]').hidden && document.getElementById(`vineta-${d}`).hasAttribute('data-senalada'),
    `la cartela del día ${dia} no apareció`,
    { args: [dia] },
  );
  const texto = await p.$eval('[data-cartela]', (c) => c.innerText);
  await p.keyboard.press('Escape'); // que la cartela no tape la viñeta siguiente
  return texto;
}

const RETENIDOS = [];

async function serieAdelantar(t) {
  const serieTexto = (p) => p.$eval('[data-serie-texto]', (e) => e.textContent);
  const enRuleta = (texto) =>
    document.querySelector('[data-reto]').dataset.fase === 'ruleta' && document.querySelector('[data-serie-texto]').textContent.includes(texto);

  async function abrirSerie() {
    const p = await t.pagina();
    await p.evaluateOnNewDocument(quitarPorEscribir);
    await sembrar(p, DEV, SIN_NOVEDADES);
    await abrirPlana(p, `${DEV}?hoy=2026-12-03&singuardia=1&adelantar=4`);
    afirmar(
      await p.evaluate(() => !document.getElementById('cartas-selladas').hasAttribute('data-por-escribir')),
      'preparación de la prueba: no se pudo quitar data-por-escribir',
    );
    await esperar(
      p,
      () => document.querySelector('[data-reto]').open && /Reto 1 de \d+/.test(document.querySelector('[data-serie-texto]').textContent),
      'no se abrió la serie para adelantar el día 4 (sin marcador «Reto 1 de N»)',
    );
    const texto = await serieTexto(p);
    afirmar(texto.includes('Reto 1 de 2'), `adelantar un día debería pedir 2 retos (README), el marcador dice «${texto}»`);
    return p;
  }

  // Serie completa: dos victorias seguidas.
  const p = await abrirSerie();
  await girar(p);
  await empezarYGanar(p);
  await esperar(p, enRuleta, 'tras el primer reto ganado, la serie no pasó a «Reto 2 de 2»', { args: ['Reto 2 de 2'] });
  await girar(p);
  // «¡ADELANTADO!» dura ~160 ms antes de «¡Lo lograste!»: se registra cada texto que aparece.
  await p.evaluate(() => {
    const exito = document.querySelector('[data-exito]');
    window.__textosExito = [];
    new MutationObserver(() => window.__textosExito.push(exito.textContent)).observe(exito, { childList: true, characterData: true, subtree: true });
  });
  await empezarYGanar(p);
  await esperar(p, () => document.getElementById('vineta-4').dataset.estado === 'leida', 'tras ganar la serie, el día 4 no quedó «leida»', { ms: 20000 });
  const textos = await p.evaluate(() => window.__textosExito);
  afirmar(textos.includes('¡ADELANTADO!'), `no apareció «¡ADELANTADO!» (textos: ${textos.join(' → ') || 'ninguno'})`);
  afirmar((await progresoGuardado(p))?.abiertos?.includes(4), 'el día 4 adelantado no quedó guardado');

  // Serie abandonada en el segundo reto: marcador «Llegaste al reto 2 de 2» y vuelta a empezar.
  const q = await abrirSerie();
  await girar(q);
  await empezarYGanar(q);
  await esperar(q, enRuleta, 'la segunda serie no pasó a «Reto 2 de 2»', { args: ['Reto 2 de 2'] });
  await girar(q);
  await empezarReto(q);
  await clic(q, '[data-accion="abandonar"]');
  await esperar(q, () => document.querySelector('[data-reto]').dataset.fase === 'aviso', '«Abandonar» no mostró el aviso');
  const aviso = await q.evaluate(() => ({
    serie: document.querySelector('[data-serie-texto]').textContent,
    motivo: document.querySelector('[data-aviso-motivo]').textContent,
  }));
  afirmar(aviso.serie.includes('Llegaste al reto 2 de 2'), `al abandonar, el marcador dice «${aviso.serie}»`);
  afirmar(aviso.motivo.includes('La serie empieza de nuevo'), `el aviso no dice que la serie se reinicia: «${aviso.motivo}»`);
  await clic(q, '[data-accion="otro"]');
  await esperar(q, enRuleta, '«Otro reto» no reinició la serie en «Reto 1 de 2»', { args: ['Reto 1 de 2'] });
  const [estado4] = await estados(q, [4]);
  afirmar(estado4 === 'boceto', `tras abandonar, el día 4 está «${estado4}»`);
  const intentos = (await progresoGuardado(q))?.intentos?.['4'];
  afirmar(intentos === 1, `el abandono debería contar 1 intento fallido del día 4, cuenta ${intentos}`);
  return 'serie 2/2 ganada → ¡ADELANTADO! y día 4 leído; abandono en 2/2 → «Llegaste al reto 2 de 2» y vuelve a 1/2';
}

async function adelantarSalvoRetenidos(t) {
  const p = await t.pagina();
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-03`);
  const porEscribir = await p.evaluate(
    (retenidos) =>
      (document.getElementById('cartas-selladas')?.dataset.porEscribir ?? '')
        .split(',')
        .map(Number)
        // Solo del 1 al 23: la edición extraordinaria no se ve sin la evolución.
        .filter((d) => d > 0 && d < 24 && !retenidos.includes(d) && document.getElementById(`vineta-${d}`)?.dataset.estado === 'boceto'),
    RETENIDOS,
  );
  // Si ya no queda nada por escribir, basta cualquier boceto no retenido.
  const libre = porEscribir[0] ?? 6;
  const texto = await tocarYLeerCartela(p, libre);
  afirmar(texto.includes('Adelantarlo'), `el día ${libre} no ofrece «¡Adelantarlo!»: «${texto.trim()}»`);
  afirmar(!texto.includes('se está dibujando'), `el día ${libre} dice que se está dibujando: «${texto.trim()}»`);
  for (const d of RETENIDOS) {
    const visible = await tocarYLeerCartela(p, d);
    afirmar(visible.includes(`el ${d} de diciembre`), `la cartela del día retenido ${d} no es la de boceto: «${visible.trim()}»`);
    afirmar(!visible.includes('Adelantarlo'), `el día retenido ${d} ofrece «¡Adelantarlo!»`);
  }
  const quien = porEscribir.length ? `día ${libre}, por escribir,` : `día ${libre} (ya no hay días por escribir)`;
  const retenidos = RETENIDOS.length ? `los retenidos ${RETENIDOS.join(', ')} no` : 'no hay días retenidos';
  return `${quien} ofrece «¡Adelantarlo!»; ${retenidos}`;
}

async function diasRetenidos(t) {
  if (!RETENIDOS.length) throw new Omitida('no hay días retenidos (DIAS_RETENIDOS = [])');
  const retoAbierto = (p) => p.evaluate(() => Boolean(document.querySelector('[data-reto]')?.open));
  const p = await t.pagina();
  await p.evaluateOnNewDocument(quitarPorEscribir);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-21&singuardia=1`);
  const e = await estados(p, [20, 21]);
  afirmar(String(e) === 'entintada,hoy', `el 21, las viñetas 20–21 están ${e.join(', ')}`);
  const texto = await tocarYLeerCartela(p, 21);
  afirmar(texto.includes('se está dibujando'), `al tocar el día 21 la cartela no dice que se está dibujando: «${texto.trim()}»`);
  await dormir(800);
  afirmar(!(await retoAbierto(p)), 'tocar el día retenido 21 abrió el reto');

  const antes = await t.pagina();
  await antes.evaluateOnNewDocument(quitarPorEscribir);
  await sembrar(antes, DEV, SIN_NOVEDADES);
  await abrirPlana(antes, `${DEV}?hoy=2026-12-19&singuardia=1`);
  const cartela = await tocarYLeerCartela(antes, 21);
  afirmar(!cartela.includes('Adelantarlo'), 'el día retenido 21 ofrece «¡Adelantarlo!» sin data-por-escribir');

  // Los atajos de desarrollo tampoco lo abren.
  for (const [hoy, param] of [['2026-12-21', 'abrir=21'], ['2026-12-19', 'adelantar=21']]) {
    const q = await t.pagina();
    await q.evaluateOnNewDocument(quitarPorEscribir);
    await sembrar(q, DEV, SIN_NOVEDADES);
    await abrirPlana(q, `${DEV}?hoy=${hoy}&singuardia=1&${param}`);
    await dormir(1500);
    afirmar(!(await retoAbierto(q)), `?${param} abrió el reto de un día retenido`);
    afirmar(await q.evaluate(() => !document.querySelector('[data-cartela]').hidden), `?${param} no mostró la cartela`);
  }
  afirmar(!(await progresoGuardado(p))?.abiertos?.some((d) => RETENIDOS.includes(d)), 'un día retenido quedó guardado como abierto');
  return '21 «hoy» muestra la cartela sin abrir el reto; el 19 no ofrece «¡Adelantarlo!»; ?abrir=21 y ?adelantar=21 no abren nada';
}

/** El 24 solo se abre con contraseña. El repositorio es público: el acierto se prueba con el resumen, nunca con la contraseña. */
async function dia24Sellado(t) {
  const abiertos = (p) =>
    p.evaluate(() => ({ reto: Boolean(document.querySelector('[data-reto]')?.open), sellado: Boolean(document.querySelector('[data-sellado]')?.open) }));
  const p = await t.pagina();
  await p.evaluateOnNewDocument(quitarPorEscribir);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-03&singuardia=1`);
  afirmar(await p.$('#vineta-24 .vineta__candado'), 'la viñeta 24 no lleva el candado');

  // Ni el boceto ofrece «¡Adelantarlo!» (?cartela=24 lo explica sin oferta).
  const q = await t.pagina();
  await q.evaluateOnNewDocument(quitarPorEscribir);
  await sembrar(q, DEV, SIN_NOVEDADES);
  await abrirPlana(q, `${DEV}?hoy=2026-12-03&cartela=24`);
  const cartela = await q.$eval('[data-cartela]', (c) => (c.hidden ? null : c.innerText));
  afirmar(cartela !== null && !cartela.includes('Adelantarlo'), `la cartela del 24 ofrece adelantarlo o no apareció: «${cartela}»`);

  await clic(p, '#vineta-24');
  await esperar(p, () => document.querySelector('[data-sellado]')?.open, 'tocar el 24 no abrió el diálogo de la contraseña');
  afirmar(await p.$eval('[data-cartela]', (c) => c.hidden), 'tocar el 24 mostró la cartela de boceto');
  afirmar(!(await abiertos(p)).reto, 'tocar el 24 abrió un reto');

  await p.type('#sellado-clave', '0000000');
  await p.keyboard.press('Enter');
  await esperar(p, () => !document.querySelector('[data-sellado-error]').hidden, 'una contraseña equivocada no mostró «¡NOP!»');
  const [tras] = await estados(p, [24]);
  afirmar((await abiertos(p)).sellado && tras === 'boceto', `una contraseña equivocada abrió el 24 (estado «${tras}»)`);
  afirmar(!(await progresoGuardado(p))?.abiertos?.includes(24), 'una contraseña equivocada guardó el 24 como abierto');

  await p.evaluate(async () => {
    const { RESUMEN_DIA24 } = await import('/adviento-daniela/src/lib/clave24.ts');
    window.__abrirDia24ConResumen(RESUMEN_DIA24);
  });
  await esperar(p, () => document.querySelector('[data-carta]')?.open, 'el acierto no abrió la carta del 24', { ms: 20000 });
  const [fin] = await estados(p, [24]);
  afirmar(fin === 'leida', `tras acertar, la viñeta 24 está «${fin}»`);
  afirmar((await progresoGuardado(p))?.abiertos?.includes(24), 'tras acertar, el 24 no quedó guardado como abierto');

  // Los atajos de desarrollo tampoco lo abren: muestran el diálogo de la contraseña.
  for (const param of ['hoy=2026-12-24&abrir=24', 'hoy=2026-12-03&adelantar=24']) {
    const r = await t.pagina();
    await sembrar(r, DEV, SIN_NOVEDADES);
    await abrirPlana(r, `${DEV}?singuardia=1&${param}`);
    await esperar(r, () => document.querySelector('[data-sellado]')?.open, `?${param} no mostró el diálogo de la contraseña`);
    await dormir(800);
    afirmar(!(await abiertos(r)).reto, `?${param} abrió el reto del 24`);
  }
  return 'candado visible; sin «¡Adelantarlo!»; tocar → contraseña; equivocada → «¡NOP!»; resumen correcto → impresa y carta abierta; ?abrir=24 y ?adelantar=24 piden contraseña';
}

/**
 * La evolución secreta. El repositorio es público: la secuencia no se escribe aquí,
 * se deduce del resumen que publica src/data/secretos.ts (como la prueba 9 con el 24).
 */
async function evolucionSecreta(t) {
  const p = await t.pagina();
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-11&singuardia=1&leidas=1-11`);
  const visible = () => p.evaluate(() => getComputedStyle(document.querySelector('[data-suplemento]')).display !== 'none');
  afirmar(!(await visible()), 'la edición extraordinaria se ve antes de evolucionar');

  const secuencia = await p.evaluate(async () => {
    const { RESUMEN_EVOLUCION } = await import('/adviento-daniela/src/data/secretos.ts');
    const { resumenSecuencia } = await import('/adviento-daniela/src/lib/secuencias.ts');
    for (let a = 1; a <= 24; a++)
      for (let b = 1; b <= 24; b++)
        for (let c = 1; c <= 24; c++) if (resumenSecuencia([a, b, c]) === RESUMEN_EVOLUCION) return [a, b, c];
    return null;
  });
  afirmar(secuencia, 'ninguna secuencia de tres viñetas coincide con RESUMEN_EVOLUCION');

  for (const [i, d] of secuencia.entries()) {
    await clic(p, `#vineta-${d}`);
    if (i === secuencia.length - 1) break;
    await dormir(900);
    // Una viñeta leída abre su carta: se cierra antes del siguiente toque.
    await p.keyboard.press('Escape');
    await esperar(p, () => !document.querySelector('dialog[open]'), `la carta del día ${d} no se cerró`);
  }
  await esperar(p, () => document.querySelector('[data-evolucion-dialogo]')?.open, 'la secuencia no abrió la evolución');
  afirmar(!(await p.evaluate(() => document.querySelector('[data-carta]')?.open)), 'el último toque de la secuencia abrió su carta');
  await esperar(
    p,
    () => document.documentElement.dataset.evolucion === 'si' && !document.querySelector('[data-evolucion-dialogo]')?.open,
    'la evolución no terminó',
    { ms: 20000 },
  );
  afirmar(await visible(), 'tras evolucionar no se ve la edición extraordinaria');
  afirmar((await progresoGuardado(p))?.hitos?.includes('evolucion'), 'la evolución no quedó guardada en el progreso');

  // El 25 ya tiene carta: antes de su fecha está en boceto como cualquier día; el oculto sigue sin salir en ningún calendario.
  for (const [d, frase] of [
    [25, 'Se entinta el 25 de diciembre'],
    [32, 'ningún calendario'],
  ]) {
    const texto = await tocarYLeerCartela(p, d);
    afirmar(texto.includes(frase), `al tocar el día ${d} la cartela no dice «${frase}»: «${texto.trim()}»`);
    await dormir(600);
    afirmar(!(await p.evaluate(() => document.querySelector('[data-reto]')?.open)), `tocar el día ${d} abrió un reto`);
  }

  // Al recargar, la plana ya nace evolucionada (el script del <head> la pinta antes del primer cuadro).
  await p.goto(`${DEV}?hoy=2026-12-11&singuardia=1`, { waitUntil: 'domcontentloaded' });
  afirmar(await p.evaluate(() => document.documentElement.dataset.evolucion === 'si'), 'al recargar, la plana volvió a la edición normal');
  return 'la secuencia (deducida del resumen) abre la evolución sin abrir la carta; queda guardada; el 25 en boceto hasta su fecha y el oculto sin calendario; al recargar sigue evolucionada';
}

/**
 * La edición extraordinaria (25–31) se abre por fecha, como los demás días: el 26,
 * el 25 está entintado y se juega, el 26 es «¡HOY!», el 27 está en boceto y se puede
 * adelantar, salvo los que sigan retenidos (src/data/retenidos.ts, se leen del servidor);
 * el oculto sigue sin abrirse. El ramo del 25 se monta en su carta.
 */
async function edicionPorFecha(t) {
  const p = await t.pagina();
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-26&singuardia=1&evolucion=1`);
  const retenidos = await p.evaluate(async () => (await import('/adviento-daniela/src/data/retenidos.ts')).DIAS_RETENIDOS);
  const [e25, e26, e27, e32] = await estados(p, [25, 26, 27, 32]);
  afirmar(e25 === 'entintada' && e26 === 'hoy' && e27 === 'boceto', `estados del 25, 26 y 27: ${e25}, ${e26}, ${e27}`);
  afirmar(e32 === 'boceto', `el día oculto no está en boceto: ${e32}`);

  for (const d of [25, 26]) {
    if (retenidos.includes(d)) {
      const texto = await tocarYLeerCartela(p, d);
      afirmar(texto.includes('se está dibujando'), `el día retenido ${d} no dice que se está dibujando: «${texto.trim()}»`);
      await dormir(600);
      afirmar(!(await p.evaluate(() => document.querySelector('[data-reto]')?.open)), `tocar el día retenido ${d} abrió la ruleta`);
      continue;
    }
    await clic(p, `#vineta-${d}`);
    await esperar(p, () => document.querySelector('[data-reto]')?.open, `tocar el ${d} (ya llegó) no abrió la ruleta`);
    await p.keyboard.press('Escape');
    await esperar(p, () => !document.querySelector('dialog[open]'), `la ruleta del ${d} no se cerró`);
  }

  const texto27 = await tocarYLeerCartela(p, 27);
  afirmar(texto27.includes('Se entinta el 27'), `la cartela del 27 no es la de boceto: «${texto27.trim()}»`);
  afirmar(texto27.includes('retos seguidos') === !retenidos.includes(27), `el 27 ${retenidos.includes(27) ? 'retenido ofrece' : 'no ofrece'} adelantarlo: «${texto27.trim()}»`);
  const texto32 = await tocarYLeerCartela(p, 32);
  afirmar(texto32.includes('ningún calendario'), `el oculto dejó de estar escondido: «${texto32.trim()}»`);

  // Sin la evolución, la edición extraordinaria no se ve aunque ya sea 26.
  const q = await t.pagina();
  await sembrar(q, DEV, SIN_NOVEDADES);
  await abrirPlana(q, `${DEV}?hoy=2026-12-26&singuardia=1`);
  afirmar(await q.evaluate(() => getComputedStyle(document.querySelector('[data-suplemento]')).display === 'none'), 'sin la evolución se ve la edición extraordinaria');

  // La carta del 25 trae el ramo (en 3D, o su dibujo plano sin WebGL).
  const r = await t.pagina();
  await sembrar(r, DEV, SIN_NOVEDADES);
  await abrirPlana(r, `${DEV}?hoy=2026-12-25&singuardia=1&evolucion=1&carta=25`);
  await esperar(r, () => document.querySelector('[data-carta]')?.open && document.querySelector('.sorpresa--ramo .objeto3d__lienzo, .sorpresa--ramo .objeto3d__plano'), 'la carta del 25 no trae el ramo', { ms: 20000 });
  const bloqueados = retenidos.filter((d) => d >= 25 && d <= 31);
  return `el 25 entintado, el 26 es hoy, el 27 en boceto${bloqueados.length ? ` (retenidos: ${bloqueados.join(', ')}, sin abrirse ni adelantarse)` : ' ofrece adelantarlo'}; el oculto sigue escondido, sin evolución no se ve y la carta del 25 trae el ramo`;
}

/** Un regalo secreto se abre con su secuencia (leída de src/data/secretos.ts) como si fuera una carta. */
async function regaloSecreto(t) {
  const p = await t.pagina();
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-11&singuardia=1&leidas=1-11`);
  const regalo = await p.evaluate(async () => {
    const { REGALOS } = await import('/adviento-daniela/src/data/secretos.ts');
    const { REGALOS_SECRETOS } = await import('/adviento-daniela/src/data/regalos-secretos.ts');
    const r = REGALOS.find((x) => !x.conEvolucion);
    return r ? { id: r.id, secuencia: r.secuencia, titulo: REGALOS_SECRETOS.find((c) => c.dia === r.carta)?.titulo } : null;
  });
  afirmar(regalo?.titulo, 'no hay un regalo secreto sin evolución con su carta');
  for (const [i, d] of regalo.secuencia.entries()) {
    await clic(p, `#vineta-${d}`);
    if (i === regalo.secuencia.length - 1) break;
    await dormir(900);
    await p.keyboard.press('Escape');
    await esperar(p, () => !document.querySelector('dialog[open]'), `lo que abrió el día ${d} no se cerró`);
  }
  await esperar(
    p,
    (titulo) => document.querySelector('[data-carta]')?.open && document.querySelector('[data-carta-titulo]')?.textContent === titulo,
    `la secuencia no abrió la carta «${regalo.titulo}»`,
    { args: [regalo.titulo], ms: 8000 },
  );
  afirmar((await progresoGuardado(p))?.hitos?.includes(regalo.id), 'el regalo no quedó guardado en el progreso');
  afirmar(await p.$eval('[data-carta-guardar]', (b) => b.hidden), 'un regalo secreto ofrece «Guardar como imagen»');
  return `la secuencia abre «${regalo.titulo}» como carta, queda guardado y no se guarda como imagen`;
}

/** Regalos que llegan por la hora verificada: la luna de medianoche y la cápsula de los siete meses. */
async function regalosPorHora(t) {
  const luna = async (hora) => {
    const p = await t.pagina();
    await sembrar(p, DEV, SIN_NOVEDADES);
    await abrirPlana(p, `${DEV}?hoy=2026-12-11&hora=${hora}`);
    return p.$eval('[data-luna]', (b) => !b.hidden);
  };
  afirmar(await luna('00:20'), 'a las 00:20 no salió la luna de medianoche');
  afirmar(!(await luna('12:00')), 'a mediodía se ve la luna de medianoche');

  const p = await t.pagina();
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-11&evolucion=1`);
  const golpes = await p.evaluate(async () => (await import('/adviento-daniela/src/data/secretos.ts')).GOLPES_CAPSULA);
  const bocetoVisible = () => p.evaluate(() => getComputedStyle(document.querySelector('#vineta-29 .garabato')).display !== 'none');
  afirmar(!(await bocetoVisible()), 'el boceto de la viñeta 29 se ve antes de romperla');
  for (let i = 0; i < golpes; i++) {
    await p.click('#vineta-29');
    await dormir(120);
  }
  await esperar(
    p,
    () => document.documentElement.dataset.capsula === 'si' && getComputedStyle(document.querySelector('[data-capsula-abrir]')).display !== 'none',
    'romper la viñeta 29 no sacó la cápsula a la cabecera',
    { ms: 10000 },
  );
  afirmar((await progresoGuardado(p))?.hitos?.includes('siete-meses'), 'el regalo de los siete meses no quedó guardado');
  afirmar(await bocetoVisible(), 'tras romperla, la viñeta 29 no muestra su boceto');
  await p.evaluate(() => document.querySelector('[data-secreto-aviso]')?.click());
  await clic(p, '[data-capsula-abrir]');
  await esperar(p, () => document.querySelector('dialog[data-capsula]')?.open && document.querySelector('dialog[data-capsula] .criptico'), 'la cápsula no abrió su modal con el críptico');
  return 'la luna sale a las 00:20 y no a mediodía; romper la viñeta 29 saca la cápsula a la cabecera, queda guardada y abre su modal con el críptico';
}

/** Un acertijo se lee con la guardia puesta: sin copiar, y se tapa si se sale de la página. */
async function acertijoVigilado(t) {
  const p = await t.pagina();
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-11&leidas=1-11&carta=9`);
  await esperar(p, () => document.querySelector('[data-carta]')?.open && document.querySelector('.sorpresa--criptico'), 'la carta del día 9 no abrió su acertijo');
  afirmar(await p.evaluate(() => document.documentElement.classList.contains('reto-activo')), 'con el acertijo abierto no hay guardia');
  afirmar(await p.$eval('[data-carta-guardar]', (b) => b.hidden), 'el acertijo ofrece «Guardar como imagen»');
  const copia = await p.evaluate(() => {
    const dt = new DataTransfer();
    const ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
    document.querySelector('.pista__acertijo').dispatchEvent(ev);
    return { prevenido: ev.defaultPrevented, texto: dt.getData('text/plain') };
  });
  const acertijo = await p.$eval('.pista__acertijo', (el) => el.firstChild?.textContent?.slice(0, 30) ?? '');
  afirmar(copia.prevenido && !copia.texto.includes(acertijo), 'copiar dentro del acertijo deja pasar su texto');
  await dormir(800);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await esperar(p, () => !document.querySelector('.acertijo-tapado')?.hidden, 'perder el foco no tapó el acertijo');
  afirmar(await p.$eval('.sorpresa--criptico', (s) => s.dataset.velado === 'si'), 'el acertijo tapado no quedó desenfocado');
  await clic(p, '.acertijo-tapado button');
  await esperar(p, () => document.querySelector('.acertijo-tapado')?.hidden, '«Volver a mirarlo» no destapó el acertijo');
  await clic(p, '[data-carta-volver]');
  await esperar(p, () => !document.querySelector('[data-carta]')?.open, 'la carta no se cerró');
  afirmar(!(await p.evaluate(() => document.documentElement.classList.contains('reto-activo'))), 'al cerrar la carta la guardia sigue puesta');
  return 'guardia puesta con el acertijo; sin «Guardar como imagen»; copiar no lleva el acertijo; perder el foco lo tapa y «Volver a mirarlo» lo destapa; al cerrar se quita';
}

async function enlaceRespaldo(t) {
  const a = await t.pagina();
  await abrirPlana(a, `${DEV}?hoy=2026-12-03`);
  const codigo = await a.evaluate(async () => {
    const P = await import('/adviento-daniela/src/lib/progreso.ts');
    const R = await import('/adviento-daniela/src/lib/respaldo.ts');
    P.marcarAbierto(1);
    P.marcarAbierto(2);
    P.marcarAbierto(3);
    P.registrarIntentoFallido(2);
    return R.codificarRespaldo(P.leerProgreso());
  });
  afirmar(typeof codigo === 'string' && codigo.startsWith('r1.'), `código de respaldo inesperado: ${codigo}`);

  const b = await t.pagina();
  await abrirPlana(b, `${DEV}?hoy=2026-12-03#respaldo=${encodeURIComponent(codigo)}`);
  const r = await b.evaluate(() => {
    const banner = document.getElementById('respaldo-tope');
    return { hash: location.hash, search: location.search, banner: banner && !banner.hidden ? banner.innerText : null };
  });
  const e = await estados(b, [1, 2, 3, 4]);
  afirmar(String(e.slice(0, 3)) === 'leida,leida,leida', `tras abrir el enlace, las viñetas 1–3 están ${e.slice(0, 3).join(', ')}`);
  afirmar(e[3] === 'boceto', `la viñeta 4 debería seguir en boceto, está «${e[3]}»`);
  afirmar(r.hash === '', `el enlace no se quitó de la barra de direcciones: ${r.hash.slice(0, 40)}…`);
  afirmar(r.search === '?hoy=2026-12-03', `al quitar el enlace se perdió la búsqueda: «${r.search}»`);
  afirmar(r.banner?.includes('3 cartas'), `el aviso de recuperación no apareció o no dice «3 cartas»: ${r.banner}`);
  const guardado = await progresoGuardado(b);
  afirmar(String(guardado?.abiertos) === '1,2,3' && guardado.intentos?.['2'] === 1, `progreso guardado tras restaurar: ${JSON.stringify(guardado)}`);
  return 'días 1–3 restaurados, enlace limpiado y aviso «3 cartas» visible';
}

async function clave(t, dist) {
  const fin = Number(/FIN_BLOQUEO_MS = (\d+)/.exec(dist)?.[1]);
  afirmar(Number.isFinite(fin), 'no encontré FIN_BLOQUEO_MS en dist/index.html');
  if (Math.abs(fin - Date.now()) < 60000) throw new Omitida('a menos de un minuto del fin del cierre por obras: vuelve a correrla');
  const p = await t.pagina();
  await p.goto(PROD, { waitUntil: 'load' });
  return Date.now() < fin ? cierre(t, p, fin) : puerta(p, dist);
}

async function cierre(t, p, fin) {
  await esperar(p, () => document.documentElement.dataset.bloqueo === 'activo', 'antes del fin del cierre por obras, la pantalla no está cerrada');
  const tapa = await p.evaluate(() => Boolean(document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('[data-bloqueo-pantalla]')));
  afirmar(tapa, 'el cierre está activo pero no tapa la página');
  await esperar(p, () => /^\d{2}$/.test(document.querySelector('[data-bloqueo-s]').textContent), 'la cuenta atrás no arrancó');
  const cuenta = await leerCuenta(p);
  afirmar(cuentaCuerda(cuenta, fin), `cuenta atrás «${cuenta}» no cuadra con el fin real del cierre`);

  // Reloj del dispositivo adelantado más allá del fin: la hora de red debe volver a cerrar.
  const q = await t.pagina();
  await q.evaluateOnNewDocument((fin) => {
    const real = Date.now.bind(Date);
    const salto = fin - real() + 3600e3;
    Date.now = () => real() + salto;
  }, fin);
  await q.goto(PROD, { waitUntil: 'load' });
  try {
    await esperar(q, () => document.documentElement.dataset.bloqueo === 'activo', 'con el reloj adelantado el cierre no volvió', { ms: 10000 });
  } catch (e) {
    const reloj = await q.evaluate(() => document.querySelector('.fechario')?.dataset.reloj);
    if (reloj !== 'verificado') throw new Omitida(`sin hora de red (reloj «${reloj}»): no se puede comprobar el reloj adelantado`);
    throw e;
  }
  await dormir(4000);
  const sigue = await q.evaluate(() => document.documentElement.dataset.bloqueo === 'activo');
  afirmar(sigue, 'con el reloj adelantado el cierre se abrió tras la consulta de red');
  const cuentaFalsa = await leerCuenta(q);
  afirmar(cuentaCuerda(cuentaFalsa, fin), `con el reloj adelantado la cuenta atrás muestra «${cuentaFalsa}»: no usa la hora de red`);
  return `rama CIERRE (activo hasta ${new Date(fin).toISOString()}): tapa la página, cuenta ${cuenta}; con Date.now adelantado sigue cerrado (${cuentaFalsa})`;
}

async function puerta(p, dist) {
  const resumen = /RESUMEN_ACCESO = "([0-9a-f]{64})"/.exec(dist)?.[1];
  afirmar(resumen, 'no encontré RESUMEN_ACCESO en dist/index.html');
  const fecha = fechaDeClave(resumen);
  afirmar(fecha, 'RESUMEN_ACCESO no corresponde a ninguna fecha: nadie podría entrar');
  const inicio = await p.evaluate(() => {
    const pantalla = document.querySelector('[data-acceso-pantalla]');
    return {
      acceso: document.documentElement.dataset.acceso,
      bloqueo: document.documentElement.dataset.bloqueo ?? null,
      visible: Boolean(pantalla && pantalla.getBoundingClientRect().height > 0 && getComputedStyle(pantalla).display !== 'none'),
      inerte: document.querySelector('.plana').inert,
    };
  });
  afirmar(inicio.bloqueo === null, `pasado el fin del cierre, html sigue con data-bloqueo="${inicio.bloqueo}"`);
  afirmar(inicio.acceso === 'cerrado' && inicio.visible && inicio.inerte, `sin ficha guardada no se pide la clave: ${JSON.stringify(inicio)}`);

  const escribir = async (texto) => {
    await p.$eval('#acceso-clave', (c) => (c.value = ''));
    await p.type('#acceso-clave', texto);
    await p.keyboard.press('Enter');
  };
  const otroDia = fecha.dia < 28 ? fecha.dia + 1 : fecha.dia - 1;
  await escribir(`${otroDia} de ${MESES[fecha.mes - 1]}`);
  await esperar(p, () => !document.querySelector('[data-acceso-error]').hidden, 'una fecha equivocada no mostró el error');
  afirmar((await p.evaluate(() => document.documentElement.dataset.acceso)) === 'cerrado', 'una fecha equivocada abrió el calendario');

  await escribir(`${String(fecha.dia).padStart(2, '0')}/${String(fecha.mes).padStart(2, '0')}`);
  await esperar(
    p,
    () => document.documentElement.dataset.acceso === 'abierto' && !document.querySelector('[data-acceso-pantalla]'),
    'la fecha correcta en formato dd/mm no abrió el calendario',
    { ms: 8000 },
  );
  afirmar(!(await p.evaluate(() => document.querySelector('.plana').inert)), 'tras entrar, la plana sigue inerte');

  await p.reload({ waitUntil: 'load' });
  const otraVez = await p.evaluate(() => {
    const pantalla = document.querySelector('[data-acceso-pantalla]');
    return {
      acceso: document.documentElement.dataset.acceso,
      visible: Boolean(pantalla && pantalla.getBoundingClientRect().height > 0 && getComputedStyle(pantalla).display !== 'none'),
    };
  });
  afirmar(otraVez.acceso === 'abierto' && !otraVez.visible, `al recargar vuelve a pedir la clave: ${JSON.stringify(otraVez)}`);
  return 'rama CLAVE: fecha equivocada rechazada, «dd/mm» aceptada y al recargar entra directo';
}

// ── Secretos de Navidad (src/scripts/navidad/disparadores.ts) ─────────────────
const centroDe = (p, sel) =>
  p.evaluate((s) => {
    const el = document.querySelector(s);
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top };
  }, sel);

/** Un trazo con ratón o dedo; con dedo, quieto `armar` ms antes de moverse (así se arman los gestos). */
async function trazar(p, tactil, puntos, { armar = 0, paso = 16 } = {}) {
  const [a, ...resto] = puntos;
  if (tactil) {
    await p.touchscreen.touchStart(a.x, a.y);
    if (armar) await dormir(armar);
    for (const q of resto) {
      await p.touchscreen.touchMove(q.x, q.y);
      await dormir(paso);
    }
    await p.touchscreen.touchEnd();
  } else {
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    for (const q of resto) {
      await p.mouse.move(q.x, q.y, { steps: 2 });
      await dormir(paso);
    }
    await p.mouse.up();
  }
}

/** Lleva el puntero (ya apretado) hasta la viñeta `dia`, aunque haya que desplazar la página. */
async function arrastrarHasta(p, tactil, x, dia) {
  const mover = (mx, my) => (tactil ? p.touchscreen.touchMove(mx, my) : p.mouse.move(mx, my, { steps: 4 }));
  const caja = () => p.evaluate((d) => ({ ...document.querySelector(`button.vineta[data-dia="${d}"]`).getBoundingClientRect().toJSON(), alto: innerHeight }), dia);
  let r = await caja();
  if (r.top < 0 || r.bottom > r.alto) {
    const arriba = r.top < 0;
    await mover(x, arriba ? 30 : r.alto - 30);
    for (let i = 0; i < 100; i++) {
      r = await caja();
      if (arriba ? r.top > 60 : r.bottom < r.alto - 60) break;
      await dormir(40);
      await mover(x, (arriba ? 30 : r.alto - 30) + (i % 2));
    }
  }
  await mover(r.left + r.width / 2, Math.min(Math.max(r.top + r.height / 2, 90), r.alto - 90));
  await dormir(80);
  if (tactil) await p.touchscreen.touchEnd();
  else await p.mouse.up();
}

const GESTOS_NAVIDAD = {
  esfera: { gesto: async (p) => clic(p, '[data-arbolito]') },
  'bola-nieve': {
    gesto: async (p, tactil, k) => {
      const c = await centroDe(p, `button.vineta[data-dia="${k.VINETA_NIEVE}"]`);
      const pts = [{ x: c.x, y: c.y }];
      for (let i = 0; i < k.COPOS_BOLA; i++) pts.push({ x: c.x + (i % 2 ? -40 : 40), y: c.y });
      await trazar(p, tactil, pts, { paso: 30 });
    },
  },
  guirnalda: {
    gesto: async (p, tactil, k) => {
      const c = await centroDe(p, `button.vineta[data-dia="${k.VINETA_GUIRNALDA}"]`);
      const m = 6;
      const [L, T, R, B] = [c.l + m, c.t + m, c.l + c.w - m, c.t + c.h - m];
      const pts = [];
      for (let i = 0; i <= 14; i++) pts.push({ x: L + ((R - L) * i) / 14, y: T });
      for (let i = 0; i <= 14; i++) pts.push({ x: R, y: T + ((B - T) * i) / 14 });
      for (let i = 0; i <= 14; i++) pts.push({ x: R - ((R - L) * i) / 14, y: B });
      for (let i = 0; i <= 14; i++) pts.push({ x: L, y: B - ((B - T) * i) / 14 });
      await trazar(p, tactil, pts, { armar: tactil ? 400 : 0, paso: 12 });
    },
  },
  muerdago: {
    gesto: async (p, tactil, k) => {
      const a = await centroDe(p, `button.vineta[data-dia="${k.MUERDAGO_DESDE}"]`);
      if (tactil) {
        await p.touchscreen.touchStart(a.x, a.y);
        await dormir(400);
        await p.touchscreen.touchMove(a.x, a.y - 30);
      } else {
        await p.mouse.move(a.x, a.y);
        await p.mouse.down();
        await p.mouse.move(a.x, a.y - 30, { steps: 3 });
      }
      await arrastrarHasta(p, tactil, a.x, k.MUERDAGO_HASTA);
    },
  },
  'caja-musica': {
    gesto: async (p, tactil, k) => {
      const c = await centroDe(p, `button.vineta[data-dia="${k.VINETA_CUERDA}"]`);
      const radio = Math.min(c.w, c.h) * 0.32;
      const pts = [];
      for (let i = 0; i <= (k.VUELTAS_CUERDA + 0.6) * 24; i++) pts.push({ x: c.x + Math.cos((i / 24) * Math.PI * 2) * radio, y: c.y + Math.sin((i / 24) * Math.PI * 2) * radio });
      await trazar(p, tactil, pts, { armar: tactil ? 400 : 0, paso: 8 });
    },
  },
  media: {
    gesto: async (p, tactil, k) => {
      await p.evaluate(() => scrollTo(0, 0));
      const c = await p.evaluate(() => {
        const r = [...document.querySelectorAll('.mancheta')].find((x) => x.getBoundingClientRect().width > 0).getBoundingClientRect();
        return { x: r.left + r.width * 0.2, y: r.top + r.height / 2 };
      });
      const pts = [{ x: c.x, y: c.y }];
      for (let i = 1; i <= 12; i++) pts.push({ x: c.x, y: c.y + (i * (k.JALON_MEDIA + 40)) / 12 });
      await trazar(p, tactil, pts, { paso: 20 });
    },
  },
  trineo: {
    consulta: (k) => `?hoy=2026-12-13&hora=${String(k.TRINEO_HORA).padStart(2, '0')}:${String(k.TRINEO_MINUTO + 3).padStart(2, '0')}`,
    gesto: async (p) => {
      await p.evaluate(() => scrollTo(0, 0));
      await esperar(p, () => !document.querySelector('[data-trineo-cielo]')?.hidden, 'a su hora no pasó el trineo por la línea de fecha', { ms: 8000 });
      await p.evaluate(() => {
        const t = document.querySelector('[data-trineo]');
        t.style.animationPlayState = 'paused';
        t.style.left = '50%';
      });
      await clic(p, '[data-trineo]');
    },
  },
  // Perder un reto (el aviso forzado de desarrollo hace de derrota).
  chocolate: { consulta: () => '?hoy=2026-12-13&abrir=5&aviso=fallo', gesto: async () => undefined },
};

/** Cada secreto de Navidad se encuentra con su gesto: cinemática, carta con su sorpresa y guardado. */
async function secretosNavidad(t, viewport) {
  const tactil = Boolean(viewport.hasTouch);
  const hechos = [];
  for (const [id, { gesto, consulta }] of Object.entries(GESTOS_NAVIDAD)) {
    const p = await t.pagina(viewport);
    await sembrar(p, DEV, SIN_NOVEDADES);
    await abrirPlana(p, `${DEV}?hoy=2026-12-13`);
    const k = await p.evaluate(async () => ({ ...(await import('/adviento-daniela/src/data/secretos.ts')) }));
    if (consulta) await abrirPlana(p, DEV + consulta(k));
    await dormir(800);
    await gesto(p, tactil, k);
    await esperar(p, () => document.querySelector('dialog.navidad-escena[open]'), `${id}: el gesto no abrió su cinemática`, { ms: 15000 });
    await dormir(800);
    await p.keyboard.press('Escape');
    await esperar(p, () => document.querySelector('[data-carta][open] .sorpresa') && !document.querySelector('dialog.navidad-escena'), `${id}: tras la cinemática no se abrió su carta`, { ms: 20000 });
    afirmar((await progresoGuardado(p))?.hitos?.includes(id), `${id}: el secreto no quedó guardado`);
    if (id === 'esfera' || id === 'muerdago') {
      afirmar(await p.$eval(`[data-colgado="${id}"]`, (b) => getComputedStyle(b).display !== 'none'), `${id}: no quedó colgado en la cabecera`);
    }
    if (id === 'chocolate') afirmar(!(await p.evaluate(() => document.querySelector('dialog[data-reto]')?.open)), 'chocolate: el reto perdido siguió abierto debajo de la carta');
    hechos.push(id);
  }
  return `${tactil ? 'con el dedo' : 'con el ratón'}: ${hechos.join(', ')} → cinemática, carta y guardado`;
}

/** Los gestos no estorban lo de siempre: tocar abre la viñeta y deslizar mueve la página. */
async function gestosNoEstorban(t) {
  const p = await t.pagina(MOVIL);
  await sembrar(p, DEV, SIN_NOVEDADES);
  await abrirPlana(p, `${DEV}?hoy=2026-12-13`);
  const k = await p.evaluate(async () => ({ ...(await import('/adviento-daniela/src/data/secretos.ts')) }));
  // Un toque rápido sobre la viñeta de la cuerda la abre como siempre (reto o cartela).
  const c = await centroDe(p, `button.vineta[data-dia="${k.VINETA_CUERDA}"]`);
  await p.touchscreen.tap(c.x, c.y);
  await esperar(p, () => document.querySelector('[data-reto]')?.open || document.querySelector('.cartela:not([hidden])'), 'un toque en la viñeta de la cuerda no la abrió');
  afirmar(!(await p.$('.navidad-cuerda')), 'un toque rápido sacó la llave de la cuerda');
  await p.evaluate(() => document.querySelector('dialog[data-reto][open]')?.close());
  await dormir(500);
  // Deslizar hacia arriba empezando en la viñeta del hilo desplaza la página y no tiende hilo.
  const a = await centroDe(p, `button.vineta[data-dia="${k.MUERDAGO_DESDE}"]`);
  const antes = await p.evaluate(() => scrollY);
  await p.touchscreen.touchStart(a.x, a.y);
  for (let i = 1; i <= 8; i++) {
    await p.touchscreen.touchMove(a.x, a.y - i * 30);
    await dormir(16);
  }
  await p.touchscreen.touchEnd();
  await dormir(600);
  const despues = await p.evaluate(() => scrollY);
  afirmar(despues !== antes, `deslizar sobre la viñeta del hilo no desplazó la página (${antes} → ${despues})`);
  afirmar(!(await p.$('.navidad-hilo')), 'deslizar normal tendió un hilo');
  return 'un toque abre la viñeta sin sacar la llave; deslizar sobre las viñetas de los gestos mueve la página sin tender hilos';
}

async function sinAtajos(t) {
  const p = await t.pagina();
  await p.goto(`${PROD}?hoy=2026-12-24&carta=3&abrir=3`, { waitUntil: 'load' });
  await esperar(p, () => document.querySelector('.vineta')?.dataset.estado, 'los scripts de la plana no arrancaron');
  await dormir(1500);
  const r = await p.evaluate(() => ({
    ganar: typeof window.__ganarReto,
    medianoche: typeof window.__pasarMedianoche,
    dia24: typeof window.__abrirDia24ConResumen,
    evolucionar: typeof window.__evolucionar,
    dialogos: [...document.querySelectorAll('[data-carta][open], [data-reto][open]')].length,
  }));
  afirmar(
    r.ganar === 'undefined' && r.medianoche === 'undefined' && r.dia24 === 'undefined' && r.evolucionar === 'undefined',
    `en producción existen atajos: __ganarReto ${r.ganar}, __pasarMedianoche ${r.medianoche}, __abrirDia24ConResumen ${r.dia24}, __evolucionar ${r.evolucionar}`,
  );
  afirmar(r.dialogos === 0, 'en producción ?carta=3&abrir=3 abrió un diálogo');
  const con = archivosDist().filter((f) => /__ganarReto|__pasarMedianoche|__abrirDia24ConResumen|__evolucionar/.test(readFileSync(f, 'utf8')));
  afirmar(!con.length, `dist/ contiene atajos de desarrollo en: ${con.map((f) => f.slice(RAIZ.length + 1)).join(', ')}`);
  return 'sin __ganarReto, __pasarMedianoche, __abrirDia24ConResumen ni __evolucionar (ventana y dist/); los parámetros ?carta/?abrir no hacen nada';
}

// ── Ejecución ─────────────────────────────────────────────────────────────────
const resultados = [];
let navegador;

async function prueba(nombre, fn, { viewport = MOVIL, limite = 150000, sinPoder = null } = {}) {
  const inicio = Date.now();
  let estado = 'PASA';
  let detalle = '';
  const t = { errores: [], contextos: [] };
  t.pagina = async (vp = viewport) => {
    const ctx = await navegador.createBrowserContext();
    t.contextos.push(ctx);
    const p = await ctx.newPage();
    await p.setViewport(vp);
    p.on('pageerror', (e) => t.errores.push(e.message.split('\n')[0]));
    return p;
  };
  try {
    if (sinPoder) throw new Error(sinPoder);
    let reloj;
    detalle = await Promise.race([
      fn(t),
      new Promise((_, no) => (reloj = setTimeout(() => no(new Error(`se pasó de ${limite / 1000} s`)), limite))),
    ]).finally(() => clearTimeout(reloj));
    await dormir(300);
    if (t.errores.length) throw new Error(`la página lanzó errores sin capturar: ${t.errores.join(' | ')}`);
  } catch (e) {
    estado = e instanceof Omitida ? 'OMITIDA' : 'FALLA';
    detalle = e.message;
    if (!(e instanceof Omitida) && t.errores.length && !detalle.includes('sin capturar')) {
      detalle += ` — además, errores sin capturar: ${t.errores.join(' | ')}`;
    }
  } finally {
    for (const c of t.contextos) await c.close().catch(() => undefined);
  }
  const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
  resultados.push({ nombre, estado, detalle, segundos });
  console.log(`  ${estado.padEnd(7)} ${nombre} (${segundos} s)`);
}

function imprimirTabla() {
  const ancho = Math.max(...resultados.map((r) => r.nombre.length));
  console.log(`\n${'RESULTADO'.padEnd(10)}${'PRUEBA'.padEnd(ancho + 2)}TIEMPO`);
  console.log('─'.repeat(ancho + 22));
  for (const r of resultados) {
    console.log(`${r.estado.padEnd(10)}${r.nombre.padEnd(ancho + 2)}${r.segundos} s`);
    if (r.detalle) console.log(`${' '.repeat(10)}→ ${r.detalle}`);
  }
  const cuenta = (e) => resultados.filter((r) => r.estado === e).length;
  console.log('─'.repeat(ancho + 22));
  console.log(`${resultados.length} pruebas: ${cuenta('PASA')} pasan, ${cuenta('FALLA')} fallan, ${cuenta('OMITIDA')} omitidas.`);
  console.log(cuenta('FALLA') ? '✘ NO PUBLIQUES: algo del regalo está roto.' : '✔ Todo en orden: se puede publicar.');
  return cuenta('FALLA');
}

async function main() {
  if (!existsSync(CHROME)) {
    console.error(`No encuentro Chrome en ${CHROME}. Indica otra ruta con la variable CHROME_PATH.`);
    return 2;
  }

  console.log('Compilando (astro build)…');
  const build = await compilar();
  if (!build.ok) {
    resultados.push({ nombre: 'Compilación (npm run build)', estado: 'FALLA', detalle: build.salida.trim().split('\n').slice(-12).join('\n  '), segundos: '-' });
  }

  let sinProd = build.ok ? null : 'no se pudo compilar dist/';
  if (build.ok) {
    const ajeno = servidorDelProyecto('preview');
    if (ajeno && (await responde(ajeno))) {
      PROD = ajeno;
      console.log(`Uso el astro preview que ya corre para este proyecto: ${PROD}`);
    } else if (await responde(PROD)) {
      sinProd = `el puerto ${PUERTO_PROD} ya está ocupado: cierra ese proceso y vuelve a correr las pruebas`;
    } else {
      const preview = lanzarAstro(['preview', '--port', String(PUERTO_PROD), '--host', '127.0.0.1']);
      await esperarServidor(PROD, preview).catch((e) => (sinProd = `no arrancó astro preview: ${e.message}`));
    }
  }

  let sinDev = null;
  if (!(await responde(DEV))) {
    const puerto = new URL(DEV).port || '4321';
    console.log(`El servidor de desarrollo no responde en ${DEV}: arranco uno en el puerto ${puerto}…`);
    const dev = lanzarAstro(['dev', '--port', puerto, '--host', '127.0.0.1']);
    await esperarServidor(DEV, dev).catch((e) => (sinDev = `no hay servidor de desarrollo: ${e.message}`));
  }

  navegador = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const dist = build.ok ? readFileSync(join(RAIZ, 'dist/index.html'), 'utf8') : '';
  console.log(`Probando… (desarrollo: ${DEV} · producción: ${PROD})`);
  await prueba('1. Progreso antiguo se conserva', progresoAntiguo, { sinPoder: sinDev });
  await prueba('2a. Ruleta cae en el reto sorteado (móvil 390×844)', (t) => ruletaCae(t, MOVIL), { sinPoder: sinDev });
  await prueba('2b. Ruleta cae en el reto sorteado (escritorio 1280×800)', (t) => ruletaCae(t, ESCRITORIO), { sinPoder: sinDev });
  await prueba('3. Serie para adelantar un día', serieAdelantar, { sinPoder: sinDev });
  await prueba('4. Se adelanta todo salvo los días retenidos', adelantarSalvoRetenidos, { sinPoder: sinDev });
  await prueba('5. Enlace de respaldo', enlaceRespaldo, { sinPoder: sinDev });
  await prueba('6. Cierre por obras o clave de entrada (producción)', (t) => clave(t, dist), { sinPoder: sinProd });
  await prueba('7. Sin atajos de desarrollo en producción', sinAtajos, { sinPoder: sinProd });
  await prueba('8. Días retenidos no se abren ni jugando', diasRetenidos, { sinPoder: sinDev });
  await prueba('9. El 24 solo se abre con contraseña', dia24Sellado, { sinPoder: sinDev });
  await prueba('10. Edición extraordinaria: secuencia, guardado y días retenidos', evolucionSecreta, { sinPoder: sinDev });
  await prueba('11. Un regalo secreto se abre con su secuencia', regaloSecreto, { sinPoder: sinDev });
  await prueba('12. Los acertijos se leen con la guardia puesta', acertijoVigilado, { sinPoder: sinDev });
  await prueba('13. Regalos que llegan por la hora y la fecha', regalosPorHora, { sinPoder: sinDev });
  await prueba('14a. Secretos de Navidad con el dedo (móvil 390×844)', (t) => secretosNavidad(t, MOVIL), { sinPoder: sinDev, limite: 600000 });
  await prueba('14b. Secretos de Navidad con el ratón (escritorio 1280×800)', (t) => secretosNavidad(t, ESCRITORIO), { sinPoder: sinDev, limite: 600000 });
  await prueba('15. Los gestos de Navidad no estorban tocar ni deslizar', gestosNoEstorban, { sinPoder: sinDev });
  await prueba('16. Edición extraordinaria: se abre por fecha (25–31)', edicionPorFecha, { sinPoder: sinDev });
  await navegador.close();
  return imprimirTabla() ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (e) {
  console.error('Error del ejecutor de pruebas:', e);
  process.exitCode = 2;
} finally {
  await navegador?.close().catch(() => undefined);
  apagarHijos();
}
