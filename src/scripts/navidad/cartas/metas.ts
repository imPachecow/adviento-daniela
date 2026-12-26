/**
 * La hoja de metas del 30: «Las mías» impresas (se entintan una a una al
 * verse), «Las tuyas» para que ella las escriba y «Las de los dos», cada una
 * con su casilla para tacharla durante el año. Todo se guarda en su navegador
 * y «Mandarme nuestras metas» imprime la hoja como imagen y la comparte por
 * WhatsApp, con el mismo enfoque que los deseos de ella (regalos.ts).
 * Todo el texto entra con textContent, nunca como HTML.
 */
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import { boton, el, rotulo, ROTULO_FIN_DE_ANO, type De, type Piezas } from './comun';

const MAX = 90;
const EXTRAS = 2;
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';

type Grupo = 'mias' | 'tuyas' | 'juntos' | 'extras';
interface Hoja {
  tuyas: string[];
  extras: string[];
  hechas: Record<Grupo, boolean[]>;
}

// ── Lo guardado (localStorage, con la forma comprobada al leer) ─────────

function leer(clave: string, largo: Record<Grupo, number>): Hoja {
  let o: Record<string, unknown> = {};
  try {
    const g: unknown = JSON.parse(localStorage.getItem(clave) ?? '{}');
    if (g && typeof g === 'object') o = g as Record<string, unknown>;
  } catch {
    /* sin almacenamiento o dañado: hoja en blanco */
  }
  const h = (o.hechas && typeof o.hechas === 'object' ? o.hechas : {}) as Record<string, unknown>;
  const lista = <T>(v: unknown, n: number, f: (x: unknown) => T): T[] => Array.from({ length: n }, (_, i) => f(Array.isArray(v) ? v[i] : undefined));
  const texto = (x: unknown): string => (typeof x === 'string' ? x.slice(0, MAX) : '');
  const marca = (x: unknown): boolean => x === true;
  return {
    tuyas: lista(o.tuyas, largo.tuyas, texto),
    extras: lista(o.extras, largo.extras, texto),
    hechas: {
      mias: lista(h.mias, largo.mias, marca),
      tuyas: lista(h.tuyas, largo.tuyas, marca),
      juntos: lista(h.juntos, largo.juntos, marca),
      extras: lista(h.extras, largo.extras, marca),
    },
  };
}

// ── La hoja impresa (canvas 2D, 1080 px de ancho) ───────────────────────

const ROTULO = '"Knewave", "Segoe Print", cursive';
const MANO = '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive';
const VERSAL = '"Patrick Hand SC", "Patrick Hand", "Segoe Print", cursive';
const ANCHO = 1080;
const MARGEN = 104;
const COLUMNA = ANCHO - 2 * MARGEN;

interface Meta {
  texto: string;
  hecha: boolean;
}
interface Grupal {
  titulo: string;
  metas: Meta[];
  plano?: boolean;
}
interface Pieza {
  alto: number;
  pintar(y: number): void;
}

/** Parte un texto en renglones que caben en `ancho` (con la letra ya puesta en el contexto). */
function partir(g: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const renglones: string[] = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (!actual || g.measureText(junto).width <= ancho) actual = junto;
    else {
      renglones.push(actual);
      actual = palabra;
    }
  }
  if (actual) renglones.push(actual);
  return renglones;
}

/** Grano de papel periódico: motas pardas en un mosaico. */
function grano(g: CanvasRenderingContext2D): CanvasPattern | null {
  const lado = 200;
  const tile = document.createElement('canvas');
  tile.width = lado;
  tile.height = lado;
  const t = tile.getContext('2d');
  if (!t) return null;
  const img = t.createImageData(lado, lado);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = 92;
    img.data[i + 1] = 79;
    img.data[i + 2] = 56;
    img.data[i + 3] = Math.random() < 0.5 ? 0 : Math.round(Math.random() ** 3 * 90);
  }
  t.putImageData(img, 0, 0);
  return g.createPattern(tile, 'repeat');
}

async function imprimirHoja(anio: string, grupos: Grupal[]): Promise<Blob> {
  const css = getComputedStyle(document.documentElement);
  const color = (n: string, d: string): string => css.getPropertyValue(`--${n}`).trim() || d;
  const tinta = color('tinta', '#141414');
  const suave = color('tinta-suave', '#4a443a');
  const rojo = color('rojo', '#e4372c');
  const rojoTinta = color('rojo-tinta', '#ad271d');
  const cian = color('cian', '#1ba3dc');

  const muestra = `Nuestras metas ${anio} ${grupos.map((gr) => `${gr.titulo} ${gr.metas.map((m) => m.texto).join(' ')}`).join(' ')} Daniela`;
  await Promise.all(['Knewave', 'Patrick Hand', 'Patrick Hand SC'].map((f) => document.fonts.load(`40px "${f}"`, muestra).catch(() => [])));

  const lienzo = document.createElement('canvas');
  const g = lienzo.getContext('2d');
  if (!g) throw new Error('sin lienzo 2D');

  const rotular = (texto: string, x: number, y: number, tam: number, sombra: string, alinear: CanvasTextAlign = 'center'): void => {
    g.font = `${tam}px ${ROTULO}`;
    g.textAlign = alinear;
    g.textBaseline = 'middle';
    g.fillStyle = sombra;
    g.fillText(texto, x + tam * 0.05, y + tam * 0.045);
    g.fillStyle = tinta;
    g.fillText(texto, x, y);
  };
  const versal = (texto: string, y: number, tam: number): void => {
    g.font = `${tam}px ${VERSAL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = suave;
    g.fillText(texto, ANCHO / 2, y);
  };
  const filetes = (y: number): void => {
    g.fillStyle = tinta;
    g.fillRect(MARGEN - 20, y, COLUMNA + 40, 5);
    g.fillRect(MARGEN - 20, y + 10, COLUMNA + 40, 2);
  };

  const piezas: Pieza[] = [];
  const espacio = (alto: number): void => void piezas.push({ alto, pintar: () => undefined });

  // Cabecera: línea de fecha entre filetes, titular y el año como un sello de goma.
  espacio(84);
  piezas.push({
    alto: 70,
    pintar(y) {
      filetes(y);
      versal('Edición privada · diciembre de 2026', y + 35, 30);
      filetes(y + 58);
    },
  });
  piezas.push({
    alto: 300,
    pintar(y) {
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.font = `104px ${ROTULO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = cian;
      g.fillText('Nuestras metas', ANCHO / 2 + 10, y + 100 + 9);
      g.restore();
      rotular('Nuestras metas', ANCHO / 2, y + 100, 104, rojo);
      g.save();
      g.translate(ANCHO / 2, y + 222);
      g.rotate((-5 * Math.PI) / 180);
      g.font = `92px ${ROTULO}`;
      const w = g.measureText(anio).width + 64;
      g.strokeStyle = rojoTinta;
      g.lineWidth = 8;
      g.strokeRect(-w / 2, -58, w, 116);
      g.lineWidth = 2.5;
      g.strokeRect(-w / 2 + 12, -46, w - 24, 92);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = rojo;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(anio, 0, 6);
      g.restore();
    },
  });

  // Las tres listas, cada meta con su casilla (tachada y con su visto si ya se cumplió).
  const LETRA = 40;
  const RENGLON = 54;
  const SANGRIA = 70;
  const CAJA = 38;
  for (const grupo of grupos) {
    const dentro = grupo.plano ? 36 : 0;
    const x = MARGEN + dentro;
    g.font = `${LETRA}px ${MANO}`;
    const filas = grupo.metas.map((m) => ({ ...m, renglones: partir(g, m.texto, COLUMNA - 2 * dentro - SANGRIA) }));
    const altoFila = (n: number): number => Math.max(1, n) * RENGLON + 18;
    const alto = 92 + filas.reduce((s, f) => s + altoFila(f.renglones.length), 0) + dentro * 2;
    espacio(44);
    piezas.push({
      alto,
      pintar(y0) {
        if (grupo.plano) {
          g.fillStyle = color('amarillo', '#f5d223');
          g.fillRect(MARGEN, y0, COLUMNA, alto);
          g.strokeStyle = tinta;
          g.lineWidth = 4;
          g.strokeRect(MARGEN, y0, COLUMNA, alto);
        }
        let y = y0 + dentro;
        rotular(grupo.titulo, x, y + 38, 56, rojo, 'left');
        y += 92;
        for (const f of filas) {
          const cy = y + RENGLON / 2;
          g.fillStyle = color('papel-claro', '#f2eee2');
          g.fillRect(x, cy - CAJA / 2, CAJA, CAJA);
          g.strokeStyle = tinta;
          g.lineWidth = 4;
          g.strokeRect(x, cy - CAJA / 2, CAJA, CAJA);
          g.font = `${LETRA}px ${MANO}`;
          g.textAlign = 'left';
          g.textBaseline = 'middle';
          f.renglones.forEach((r, i) => {
            const ry = y + i * RENGLON + RENGLON / 2;
            g.fillStyle = tinta;
            g.fillText(r, x + SANGRIA, ry);
            if (!f.hecha) return;
            g.strokeStyle = rojo;
            g.lineWidth = 5;
            g.beginPath();
            g.moveTo(x + SANGRIA - 6, ry + 3);
            g.lineTo(x + SANGRIA + g.measureText(r).width + 8, ry - 1);
            g.stroke();
          });
          if (f.hecha) {
            // El visto, un poco fuera de registro: rojo que se sale de la casilla.
            g.strokeStyle = rojo;
            g.lineWidth = 8;
            g.lineCap = 'round';
            g.lineJoin = 'round';
            g.beginPath();
            g.moveTo(x + 6, cy - 2);
            g.lineTo(x + 17, cy + 13);
            g.lineTo(x + CAJA + 10, cy - CAJA / 2 - 10);
            g.stroke();
            g.lineCap = 'butt';
          }
          y += altoFila(f.renglones.length);
        }
      },
    });
  }

  // Firma y pie.
  espacio(56);
  piezas.push({ alto: 80, pintar: (y) => rotular('— Daniela', ANCHO - MARGEN, y + 40, 60, cian, 'right') });
  espacio(48);
  piezas.push({
    alto: 60,
    pintar(y) {
      filetes(y);
      versal(`Para cumplirlas de la mano · ${anio}`, y + 40, 28);
    },
  });
  espacio(84);

  const alto = Math.ceil(piezas.reduce((s, p) => s + p.alto, 0));
  lienzo.width = ANCHO;
  lienzo.height = alto;
  g.fillStyle = color('papel', '#e7e1cf');
  g.fillRect(0, 0, ANCHO, alto);
  const motas = grano(g);
  if (motas) {
    g.fillStyle = motas;
    g.fillRect(0, 0, ANCHO, alto);
  }
  g.strokeStyle = tinta;
  g.lineWidth = 6;
  g.strokeRect(34, 34, ANCHO - 68, alto - 68);
  g.lineWidth = 1.5;
  g.strokeRect(47, 47, ANCHO - 94, alto - 94);
  let y = 0;
  for (const p of piezas) {
    p.pintar(y);
    y += p.alto;
  }
  return new Promise((r, x) => lienzo.toBlob((png) => (png ? r(png) : x(new Error('sin imagen'))), 'image/png'));
}

/**
 * Manda la hoja: en el celular, hoja de compartir con la imagen y el texto;
 * en el PC, la descarga y abre WhatsApp con el mensaje para adjuntarla.
 * Réplica de compartirDeseos (postal.ts), que fija el nombre «once-deseos.png».
 */
async function mandarHoja(png: Blob, nombre: string, mensaje: string): Promise<'compartida' | 'descargada' | 'otra-vez'> {
  const archivo = new File([png], nombre, { type: 'image/png' });
  const datos: ShareData = { files: [archivo], text: mensaje };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(datos)) {
    try {
      await navigator.share(datos);
      return 'compartida';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'compartida';
      // El gesto caducó mientras se imprimía: hace falta otro toque.
      if (e instanceof DOMException && e.name === 'NotAllowedError') return 'otra-vez';
    }
  }
  const url = URL.createObjectURL(archivo);
  const enlace = el('a', '');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  window.open(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener');
  return 'descargada';
}

// ── La carta ───────────────────────────────────────────────────────────

/** Llama a `fn` una vez, cuando `nodo` se ve de verdad (la carta lo funde al abrirse). */
function alVerse(nodo: HTMLElement, fn: () => void): void {
  const opaco = (): boolean => {
    for (let n: HTMLElement | null = nodo; n && n.tagName !== 'DIALOG'; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.95) return false;
    return true;
  };
  const io = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const t0 = performance.now();
      const mirar = (): void => {
        if (!nodo.isConnected) return;
        if (opaco() || performance.now() - t0 > 4000) fn();
        else requestAnimationFrame(mirar);
      };
      mirar();
    },
    { threshold: 0.2 },
  );
  io.observe(nodo);
}

export function pintar(s: De<'metas'>, _dia: number, _piezas: Piezas): HTMLElement[] {
  const clave = `adviento-daniela:metas:${s.anio}`;
  const hoja = leer(clave, { mias: s.mias.length, tuyas: s.pedir, juntos: s.juntos.length, extras: EXTRAS });
  const guardar = (): void => {
    try {
      localStorage.setItem(clave, JSON.stringify(hoja));
    } catch {
      /* sin almacenamiento: quedan solo en pantalla */
    }
  };
  let imagen: { clave: string; png: Blob } | null = null;
  const cuenta = el('p', 'metas-cuenta');
  cuenta.setAttribute('aria-live', 'polite');
  const mandar = boton('Mandarme nuestras metas', 'boton boton--cartela metas-mandar');
  const aviso = el('p', 'metas-aviso');
  aviso.setAttribute('role', 'status');

  const cambio = (): void => {
    guardar();
    imagen = null;
    aviso.textContent = '';
  };
  const campos: HTMLTextAreaElement[] = [];
  const crecer = (c: HTMLTextAreaElement): void => {
    c.style.height = 'auto';
    c.style.height = `${c.scrollHeight + 3}px`; // + el filete de abajo (border-box)
  };

  function casilla(li: HTMLElement, grupo: Grupo, i: number): HTMLInputElement {
    const c = el('input', 'metas-casilla');
    c.type = 'checkbox';
    c.checked = hoja.hechas[grupo][i] === true;
    li.toggleAttribute('data-hecha', c.checked);
    c.addEventListener('change', () => {
      hoja.hechas[grupo][i] = c.checked;
      li.toggleAttribute('data-hecha', c.checked);
      cambio();
      if (!c.checked) return;
      sonar('sello');
      if (!movimientoReducido()) c.animate([{ transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'none' }], { duration: 260, easing: GOLPE });
    });
    return c;
  }

  /** Una meta impresa: su texto es la etiqueta de la casilla. */
  function impresa(texto: string, grupo: Grupo, i: number): HTMLLIElement {
    const li = el('li', 'metas-meta');
    li.append(el('label', 'metas-meta__fila', casilla(li, grupo, i), el('span', 'metas-meta__texto', texto)));
    return li;
  }

  /** Un renglón para que ella escriba; su casilla espera a que haya texto. */
  function escrita(grupo: 'tuyas' | 'extras', i: number, nombre: string, pista: string): HTMLLIElement {
    const li = el('li', 'metas-meta metas-meta--escrita');
    const c = casilla(li, grupo, i);
    // Un renglón que crece si la meta es larga (a 390 px no cabe en una línea).
    const campo = el('textarea', 'metas-campo');
    campo.rows = 1;
    campo.maxLength = MAX;
    campo.autocomplete = 'off';
    campo.enterKeyHint = 'next';
    campo.value = hoja[grupo][i] ?? '';
    campo.placeholder = pista;
    campo.setAttribute('aria-label', nombre);
    campos.push(campo);
    // Enter no parte la meta: pasa al renglón siguiente (o cierra el teclado en el último).
    campo.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const siguiente = campos[campos.indexOf(campo) + 1];
      if (siguiente) siguiente.focus();
      else campo.blur();
    });
    c.setAttribute('aria-label', `Cumplida: ${nombre.toLowerCase()}`);
    const vacia = (): void => {
      const sinTexto = !campo.value.trim();
      c.disabled = sinTexto;
      if (sinTexto && c.checked) {
        c.checked = false;
        hoja.hechas[grupo][i] = false;
        li.removeAttribute('data-hecha');
      }
    };
    campo.addEventListener('input', () => {
      // Sin saltos de línea: una meta es un renglón (también si la pegan con saltos).
      if (/\n/.test(campo.value)) campo.value = campo.value.replace(/\s*\n\s*/g, ' ');
      hoja[grupo][i] = campo.value;
      crecer(campo);
      vacia();
      cambio();
      contar();
    });
    vacia();
    li.append(c, campo);
    return li;
  }

  const lista = (nombre: string, filas: HTMLLIElement[]): HTMLOListElement => {
    const ol = el('ol', 'metas-lista', ...filas);
    ol.setAttribute('aria-label', nombre);
    return ol;
  };
  const bloque = (clase: string, titulo: string, ...hijos: HTMLElement[]): HTMLElement =>
    el('div', `metas-bloque metas-bloque--${clase}`, el('p', 'metas-bloque__titulo', titulo), ...hijos);

  const mias = lista('Las mías', s.mias.map((m, i) => impresa(m, 'mias', i)));
  const tuyas = Array.from({ length: s.pedir }, (_, i) => escrita('tuyas', i, `Tu meta número ${i + 1}`, i === 0 ? 'Escribe tu primera meta…' : 'Otra meta tuya…'));
  const juntos = [
    ...s.juntos.map((m, i) => impresa(m, 'juntos', i)),
    ...Array.from({ length: EXTRAS }, (_, i) => escrita('extras', i, `Otra meta de los dos, número ${i + 1}`, i === 0 ? '¿Se te ocurre otra de los dos?' : 'Y otra más, si quieres…')),
  ];

  function contar(): void {
    const llenas = hoja.tuyas.filter((t) => t.trim()).length;
    cuenta.textContent = llenas === s.pedir ? `¡Tus ${s.pedir} metas están listas!` : `${llenas} de ${s.pedir} metas`;
    mandar.disabled = llenas === 0;
  }

  const sello = el('p', 'metas-sello', s.anio);
  const papel = el(
    'div',
    'metas-hoja',
    el('div', 'metas-cabeza', el('p', 'metas-titulo', 'Nuestras metas'), sello),
    el(
      'div',
      'metas-cuerpo',
      bloque('mias', 'Las mías', mias),
      bloque('tuyas', 'Las tuyas', lista('Las tuyas', tuyas), cuenta),
      bloque('juntos', 'Las de los dos', lista('Las de los dos', juntos)),
    ),
    el('p', 'metas-pie', `Durante ${s.anio}, toca la casilla de cada meta que cumplamos y quedará tachada.`),
  );

  // Al verse la hoja, los renglones toman su alto, el año cae como un sello y las mías se entintan una a una.
  const reducido = movimientoReducido();
  if (!reducido) papel.classList.add('metas-hoja--espera');
  alVerse(papel, () => {
    campos.forEach(crecer);
    if (reducido) return;
    papel.classList.remove('metas-hoja--espera');
    sonar('sello');
    sello.animate([{ opacity: 0, transform: 'scale(1.7) rotate(-14deg)' }, { opacity: 1 }], { duration: 300, easing: GOLPE, fill: 'backwards' });
    [...mias.children].forEach((li, i) =>
      li.animate([{ color: 'var(--boceto)', transform: 'translate(1px, 1px)' }, { color: 'var(--tinta)', transform: 'none' }], {
        duration: 420,
        delay: 380 + i * 300,
        easing: SALIDA,
        fill: 'backwards',
      }),
    );
  });

  mandar.addEventListener('click', async () => {
    const metas = (textos: string[], hechas: boolean[]): Meta[] => textos.flatMap((t, i) => (t.trim() ? [{ texto: t.trim(), hecha: hechas[i] === true }] : []));
    const grupos: Grupal[] = [
      { titulo: 'Las mías', metas: metas(s.mias, hoja.hechas.mias) },
      { titulo: 'Las tuyas', metas: metas(hoja.tuyas, hoja.hechas.tuyas) },
      { titulo: 'Las de los dos', metas: [...metas(s.juntos, hoja.hechas.juntos), ...metas(hoja.extras, hoja.hechas.extras)], plano: true },
    ];
    if (!grupos[1]!.metas.length) return;
    const huella = JSON.stringify(grupos);
    mandar.setAttribute('aria-busy', 'true');
    try {
      if (!imagen || imagen.clave !== huella) imagen = { clave: huella, png: await imprimirHoja(s.anio, grupos) };
      const r = await mandarHoja(imagen.png, `nuestras-metas-${s.anio}.png`, `Nuestras metas para ${s.anio} ✨`);
      aviso.textContent =
        r === 'compartida'
          ? '¡Enviadas! Ya las tengo guardaditas.'
          : r === 'descargada'
            ? 'Se descargó la hoja: adjúntala en el chat de WhatsApp que se abrió.'
            : '¡Ya salió de la prensa! Toca otra vez para mandarlas.';
      if (r !== 'otra-vez') sonar('campana');
    } catch {
      aviso.textContent = '¡Se atascó la prensa! Inténtalo otra vez.';
    } finally {
      mandar.removeAttribute('aria-busy');
    }
  });
  contar();

  return [rotulo(ROTULO_FIN_DE_ANO.metas), papel, el('div', 'sorpresa__acciones metas-acciones', mandar), aviso];
}
