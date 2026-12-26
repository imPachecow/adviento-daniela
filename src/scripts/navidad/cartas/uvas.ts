/**
 * La carta de las doce uvas (31 de diciembre): el racimo en 3D, y cada uva que
 * arranca (tocándola o con «Arrancar una uva») suena como una campanada y
 * suelta, en orden, una cosa que me gustó de pasar el año junto a ella, en un
 * papelito que se desenrolla. Con la duodécima: la campanada final, fuegos
 * artificiales de trama detrás del racimo vacío y el brindis estampado.
 * Lo arrancado viaja con el progreso (bit i = la uva i del racimo): al volver,
 * esas uvas ya no están y sus papelitos sí. Ya completas, el racimo se puede
 * volver a colgar para repetirlo sin borrar nada.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import type { Uvas } from '../objetos/uvas';
import { acciones, boton, el, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const TOTAL = 12;
const TODAS = 0xfff;

const contar = (m: number): number => {
  let n = 0;
  for (let i = 0; i < TOTAL; i++) n += (m >> i) & 1;
  return n;
};
const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ── El racimo plano (sin WebGL) ───────────────────────────────
/** Un punto del contorno de la hoja de parra (cinco lóbulos en punta, como la del 3D). */
function puntoHoja(th: number): [number, number] {
  let r = 0.15;
  for (const [c, h] of [
    [0, 1],
    [0.95, 0.82],
    [-0.95, 0.82],
    [1.9, 0.55],
    [-1.9, 0.55],
  ] as const)
    r += h * 0.3 * Math.exp(-Math.abs(th - c) / 0.3);
  r *= 0.2 + 0.8 * Math.min(1, (Math.PI - Math.abs(th)) / 0.55);
  return [Math.sin(th) * r, 0.07 + Math.cos(th) * r];
}

const trazo = (puntos: [number, number][]): string => 'M' + puntos.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');

function hojaPlana(x: number, y: number, escala: number, giro: number): string {
  const p: [number, number][] = [];
  for (let i = 0; i < 90; i++) {
    const [hx, hy] = puntoHoja(-Math.PI + (i / 90) * Math.PI * 2);
    p.push([x + (hx * Math.cos(giro) - hy * Math.sin(giro)) * escala, y - (hx * Math.sin(giro) + hy * Math.cos(giro)) * escala]);
  }
  return `<path d="${trazo(p)}Z" fill="#3d9a46" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>`;
}

function zarcilloPlano(): string {
  const p: [number, number][] = [[75, 16]];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = Math.PI * 0.95 + t * Math.PI * 4.2;
    const r = 6 * (1 - t * 0.8);
    p.push([84 + Math.cos(a) * r, 22 - Math.sin(a) * r]);
  }
  return `<path d="${trazo(p)}" fill="none" stroke="#141414" stroke-width="3.4" stroke-linecap="round"/><path d="${trazo(p)}" fill="none" stroke="#3d9a46" stroke-width="1.4" stroke-linecap="round"/>`;
}

/** Las uvas del dibujo, en el mismo orden que las del 3D: cuatro, cuatro, tres y una. */
const UVAS_PLANAS: [number, number][] = [
  [33.5, 33],
  [44.5, 32],
  [55.5, 32.5],
  [66.5, 33.5],
  [34.5, 44],
  [45, 44.5],
  [55.5, 44],
  [66, 45],
  [39.5, 55.5],
  [50, 55],
  [60.5, 56],
  [50, 66],
];

const RESPALDO =
  '<path d="M50 -2V15" stroke="#141414" stroke-width="1.2"/>' +
  hojaPlana(29, 16, 34, 0.95) +
  hojaPlana(70, 15, 24, -0.85) +
  zarcilloPlano() +
  // El raquis con un pedúnculo por uva: es lo que queda cuando se las come todas.
  `<path d="${'M50 15Q52 22 50 30V61' + UVAS_PLANAS.map(([x, y]) => `M50 ${y - 9}Q${(50 + x) / 2} ${y - 11} ${x} ${y - 6}`).join('')}" fill="none" stroke="#141414" stroke-width="4.6" stroke-linecap="round"/>` +
  `<path d="${'M50 15Q52 22 50 30V61' + UVAS_PLANAS.map(([x, y]) => `M50 ${y - 9}Q${(50 + x) / 2} ${y - 11} ${x} ${y - 6}`).join('')}" fill="none" stroke="#7a3f1d" stroke-width="1.8" stroke-linecap="round"/>` +
  '<path d="M24 17Q37 13 50 15T76 16" fill="none" stroke="#141414" stroke-width="6.4" stroke-linecap="round"/>' +
  '<path d="M24 17Q37 13 50 15T76 16" fill="none" stroke="#7a3f1d" stroke-width="3" stroke-linecap="round"/>' +
  UVAS_PLANAS.map(
    ([x, y], i) =>
      `<g class="uvas-plano__uva" data-uva="${i}"><circle cx="${x}" cy="${y}" r="6.6" fill="#7b3f8f" stroke="#141414" stroke-width="2"/>` +
      `<path d="M${x - 3.4} ${y - 0.8}Q${x - 2.6} ${y - 3.6} ${x + 0.2} ${y - 4}" fill="none" stroke="#f2eee2" stroke-width="1.6" stroke-linecap="round"/></g>`,
  ).join('');

// ── Los fuegos artificiales (lienzo 2D detrás del racimo) ──────
const ROJO = '#e4372c';
const CIAN = '#1ba3dc';
const PLANCHAS = [ROJO, CIAN, '#f5d223', '#ec8a2a', '#3d9a46'];

/** Un estallido en trama: doce rayos de puntos (los de afuera más chicos) con su plancha fuera de registro. */
function estallido(g: CanvasRenderingContext2D, x: number, y: number, radio: number, color: string, k: number, giro: number): void {
  const abre = 1 - (1 - k) ** 3;
  const caida = k * k * radio * 0.22;
  for (const [tinta, corrido] of [
    [color === CIAN ? ROJO : CIAN, 0.34],
    [color, 0],
  ] as const) {
    g.fillStyle = tinta;
    g.beginPath();
    for (let j = 0; j < TOTAL; j++) {
      const a = giro + (j * Math.PI) / 6;
      for (let p = 0; p < 5; p++) {
        const f = 0.32 + p * 0.17;
        const d = radio * 0.085 * (1.1 - f * 0.65) * (1 - k * k * 0.85);
        const px = x + Math.cos(a) * radio * abre * f + d * corrido;
        const py = y + Math.sin(a) * radio * abre * f + caida * f + d * corrido * 0.8;
        g.moveTo(px + d, py);
        g.arc(px, py, d, 0, Math.PI * 2);
      }
    }
    g.fill();
  }
  // El fogonazo: un estallido de puntas amarillo con tinta, solo al abrir.
  if (k < 0.3) {
    const r = radio * 0.26 * (1 - k / 0.3);
    g.beginPath();
    for (let j = 0; j < 20; j++) {
      const a = giro + (j * Math.PI) / 10;
      const rr = j % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = '#f5d223';
    g.fill();
    g.lineWidth = Math.max(1.5, radio * 0.03);
    g.strokeStyle = '#141414';
    g.stroke();
  }
}

/** El cohete que sube: una cabeza de tinta con su estela de puntos. */
function cohete(g: CanvasRenderingContext2D, x: number, desde: number, hasta: number, k: number, tam: number): void {
  const e = 1 - (1 - k) ** 2;
  g.fillStyle = '#141414';
  g.beginPath();
  for (let p = 0; p < 5; p++) {
    const y = desde + (hasta - desde) * e + p * tam * 2.4;
    const d = tam * (1 - p * 0.18);
    const px = x + Math.sin(k * 9 + p) * tam * 0.3;
    g.moveTo(px + d, y);
    g.arc(px, y, d, 0, Math.PI * 2);
  }
  g.fill();
}

/** La salva: dónde (fracción del cuadro), de qué tamaño y cuándo sale cada cohete. */
const SALVA = [
  { x: 0.27, y: 0.28, r: 0.2, t: 0 },
  { x: 0.74, y: 0.2, r: 0.22, t: 0.35 },
  { x: 0.52, y: 0.42, r: 0.26, t: 0.8 },
  { x: 0.18, y: 0.56, r: 0.16, t: 1.25 },
  { x: 0.82, y: 0.5, r: 0.18, t: 1.6 },
  { x: 0.42, y: 0.17, r: 0.2, t: 2.05 },
  { x: 0.66, y: 0.36, r: 0.17, t: 2.5 },
];
const SUBE = 0.42;
const ABRE = 1.35;

function crearFuegos(marco: HTMLElement): { lanzar(): void; parar(): void } {
  let lienzo: HTMLCanvasElement | null = null;
  let pedido = 0;
  const parar = (): void => {
    cancelAnimationFrame(pedido);
    pedido = 0;
    lienzo?.getContext('2d')?.clearRect(0, 0, lienzo.width, lienzo.height);
  };
  return {
    parar,
    lanzar() {
      parar();
      if (!lienzo) {
        lienzo = el('canvas', 'uvas-fuegos');
        lienzo.setAttribute('aria-hidden', 'true');
        // Detrás del racimo: el lienzo 3D es transparente.
        marco.prepend(lienzo);
      }
      const c = lienzo;
      const escala = Math.min(globalThis.devicePixelRatio || 1, 2);
      c.width = Math.round(marco.clientWidth * escala);
      c.height = Math.round(marco.clientHeight * escala);
      const g = c.getContext('2d');
      if (!g) return;
      const inicio = performance.now();
      const fin = SALVA[SALVA.length - 1]!.t + SUBE + ABRE;
      const cuadro = (ahora: number): void => {
        const t = (ahora - inicio) / 1000;
        g.clearRect(0, 0, c.width, c.height);
        if (t > fin || !c.isConnected) return parar();
        SALVA.forEach((f, i) => {
          const k = t - f.t;
          if (k < 0) return;
          const [x, y, r] = [f.x * c.width, f.y * c.height, f.r * c.width];
          if (k < SUBE) cohete(g, x, c.height * 1.02, y, k / SUBE, c.width * 0.008);
          else if (k < SUBE + ABRE) estallido(g, x, y, r, PLANCHAS[i % PLANCHAS.length]!, (k - SUBE) / ABRE, i * 0.37);
        });
        pedido = requestAnimationFrame(cuadro);
      };
      pedido = requestAnimationFrame(cuadro);
    },
  };
}

/** La postal: el racimo lleno con fuegos detrás (componerFoto le pone el papel y el brindis). */
async function postal(u: Uvas): Promise<Blob | null> {
  const png = await u.foto();
  if (!png) return null;
  const imagen = await createImageBitmap(png);
  const c = document.createElement('canvas');
  c.width = imagen.width;
  c.height = imagen.height;
  const g = c.getContext('2d')!;
  const fondo: [number, number, number, number][] = [
    [0.2, 0.2, 0.17, 0.5],
    [0.8, 0.16, 0.15, 0.62],
    [0.16, 0.74, 0.14, 0.58],
    [0.84, 0.7, 0.16, 0.5],
  ];
  fondo.forEach(([x, y, r, k], i) => estallido(g, x * c.width, y * c.height, r * c.width, PLANCHAS[i]!, k, i * 0.5));
  g.drawImage(imagen, 0, 0);
  imagen.close();
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

// ── La carta ──────────────────────────────────────────────────
export function pintar(s: De<'uvas'>, dia: number, _piezas: Piezas): HTMLElement[] {
  /** Las que ya se comió (lo guardado: solo crece). */
  let comidas = (estadoSorpresa(dia).uvas ?? 0) & TODAS;
  /** Las que no están en el racimo ahora (al volver a colgarlo empieza de cero, sin borrar lo guardado). */
  let fuera = comidas;
  let repaso = false;
  let uvas: Uvas | null = null;
  let plano: SVGSVGElement | null = null;

  const { figura, listo } = objeto3d<Uvas>({
    etiqueta: 'Un racimo de doce uvas moradas que cuelga de un sarmiento con dos hojas de parra. Toca una uva para arrancarla; gira el racimo con el dedo, el ratón o las flechas.',
    pista: 'Toca una uva para arrancarla',
    respaldo: RESPALDO,
    montar: async (lienzo) => {
      const { montarUvas } = await import('../objetos/uvas');
      uvas = await montarUvas(lienzo, { quitadas: fuera, alTocar: (i) => void arrancar(i) });
      return uvas;
    },
  });
  const marco = figura.querySelector<HTMLElement>('.objeto3d__marco')!;
  const pista = figura.querySelector<HTMLElement>('.objeto3d__pista')!;
  const brindis = el('p', 'uvas-brindis', s.brindis);
  marco.append(brindis);
  const fuegos = crearFuegos(marco);

  const pips = el('span', 'uvas-cuenta__pips');
  pips.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < TOTAL; i++) pips.append(el('span', 'uvas-cuenta__pip'));
  const numero = el('span', 'uvas-cuenta__numero');
  const cuenta = el('p', 'uvas-cuenta', pips, numero);
  const anuncio = el('p', 'solo-lector');
  anuncio.setAttribute('aria-live', 'polite');
  const anunciar = (texto: string): void => {
    anuncio.textContent = texto;
  };

  const arrancarla = boton('Arrancar una uva', 'boton boton--cartela uvas-arrancar');
  const colgarlo = boton('Volver a colgar el racimo');
  const guardar = guardarComoImagen(
    listo.then((u) => u && { foto: () => postal(u) }),
    s.brindis,
    'doce-uvas.png',
  );
  const finales = acciones(guardar, colgarlo);

  // Los papelitos: el más nuevo arriba, pegadito al racimo.
  const lista = el('ol', 'uvas-papelitos');
  lista.reversed = true;
  lista.setAttribute('aria-label', 'Lo que me gustó de este año contigo');
  const papelito = (k: number): HTMLLIElement => {
    const li = el(
      'li',
      `uvas-papelito${k % 2 ? ' uvas-papelito--par' : ''}`,
      el('span', 'uvas-papelito__numero', `Uva ${k + 1} de ${TOTAL}`),
      el('span', 'uvas-papelito__texto', s.cosas[k] ?? ''),
    );
    li.dataset.k = String(k);
    return li;
  };
  for (let k = 0; k < contar(comidas); k++) lista.prepend(papelito(k));

  function pintarCuenta(): void {
    const n = contar(fuera);
    numero.textContent = `${n} de ${TOTAL} uvas`;
    [...pips.children].forEach((p, i) => p.classList.toggle('uvas-cuenta__pip--comida', i < n));
    arrancarla.hidden = fuera === TODAS;
    lista.hidden = lista.childElementCount === 0;
    plano?.querySelectorAll<SVGGElement>('[data-uva]').forEach((g) => g.classList.toggle('uvas-plano__uva--comida', ((fuera >> Number(g.dataset.uva)) & 1) === 1));
  }

  const pistaRacimo = (): string =>
    fuera === TODAS ? 'El racimo se quedó solito' : plano ? 'Toca una uva o el botón para arrancarla' : 'Toca una uva para arrancarla';

  function soltarPapelito(k: number): void {
    const li = lista.querySelector<HTMLLIElement>(`[data-k="${k}"]`) ?? papelito(k);
    li.classList.remove('uvas-papelito--nuevo');
    void li.offsetWidth; // reinicia la animación cuando lo vuelve a leer
    li.classList.add('uvas-papelito--nuevo');
    lista.prepend(li);
    lista.hidden = false;
    li.scrollIntoView({ block: 'nearest', behavior: movimientoReducido() ? 'auto' : 'smooth' });
  }

  async function arrancar(elegida?: number): Promise<void> {
    if (fuera === TODAS) return;
    let i = elegida ?? (uvas ? uvas.siguiente(fuera) : -1);
    if (i < 0) for (i = 0; i < TOTAL && (fuera >> i) & 1; i++);
    if (i >= TOTAL || (fuera >> i) & 1) return;
    const conFoco = document.activeElement === arrancarla;
    fuera |= 1 << i;
    const k = contar(fuera) - 1;
    if (!repaso) {
      comidas = (estadoSorpresa(dia).uvas ?? 0) | fuera;
      marcarSorpresa(dia, { uvas: comidas });
    }
    pintarCuenta();
    const u = uvas ?? (await listo);
    if (u) await u.arrancar(i, movimientoReducido());
    sonar('campana');
    soltarPapelito(k);
    if (k < TOTAL - 1) anunciar(`Uva ${k + 1} de ${TOTAL}: ${s.cosas[k] ?? ''}`);
    else await final(true, conFoco);
  }

  async function final(animado: boolean, conFoco = false): Promise<void> {
    const reducido = movimientoReducido();
    if (animado) {
      // La uva termina de salir y suena la última campanada.
      await esperar(reducido ? 200 : 700);
      if (!marco.isConnected) return; // cerró la carta a media campanada
      sonar('campana');
      if (!reducido) fuegos.lanzar();
      await esperar(reducido ? 0 : 450);
      if (!marco.isConnected) return;
      sonar('sello');
      anunciar(`Uva ${TOTAL} de ${TOTAL}: ${s.cosas[TOTAL - 1] ?? ''}. ${s.brindis}`);
    }
    brindis.hidden = false;
    brindis.classList.toggle('uvas-brindis--estampa', animado);
    finales.hidden = false;
    pista.textContent = pistaRacimo();
    if (conFoco) (guardar.hidden ? colgarlo : guardar).focus({ preventScroll: true });
  }

  async function colgar(): Promise<void> {
    const conFoco = finales.contains(document.activeElement);
    repaso = true;
    fuera = 0;
    fuegos.parar();
    brindis.hidden = true;
    finales.hidden = true;
    pintarCuenta();
    pista.textContent = pistaRacimo();
    if (conFoco) arrancarla.focus({ preventScroll: true });
    anunciar('El racimo está otra vez lleno: doce uvas.');
    sonar('papel');
    await (uvas ?? (await listo))?.colgar(movimientoReducido());
  }

  arrancarla.addEventListener('click', () => void arrancar());
  colgarlo.addEventListener('click', () => void colgar());

  // Sin 3D: el dibujo plano también deja arrancar uvas (y el botón sigue).
  void listo.then((u) => {
    if (u) return;
    plano = figura.querySelector<SVGSVGElement>('.objeto3d__plano');
    plano?.addEventListener('click', (e) => {
      const g = (e.target as Element).closest<SVGGElement>('[data-uva]');
      if (g) void arrancar(Number(g.dataset.uva));
    });
    pintarCuenta();
    pista.textContent = pistaRacimo();
  });

  brindis.hidden = true;
  finales.hidden = true;
  pintarCuenta();
  pista.textContent = pistaRacimo();
  if (fuera === TODAS) void final(false);

  return [rotulo('Doce uvas, doce campanadas'), figura, el('div', 'uvas-tablero', cuenta, arrancarla), finales, anuncio, lista];
}
