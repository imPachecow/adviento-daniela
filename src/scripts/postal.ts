/**
 * La carta como postal: imprime la carta abierta, completa, en un PNG de 1080 px
 * de ancho dibujado a mano en un <canvas> (sin capturar el DOM, que en iOS no es
 * fiable) y la entrega: hoja de compartir en el móvil, descarga en el PC.
 * Solo recibe una carta ya abierta por carta.ts: aquí no se descifra nada.
 */
import qrcode from 'qrcode-generator';
import type { CartaLista, SorpresaLista } from '../lib/cifrado';
import { estadoSorpresa } from '../lib/progreso';
import { ROTULO_FIN_DE_ANO } from './navidad/cartas/comun';
import { FONDO, paletaDe, type IdPlancha } from './tintas';

type Ctx = CanvasRenderingContext2D;
type De<T extends SorpresaLista['tipo']> = Extract<SorpresaLista, { tipo: T }>;

/** Un trozo de la plana: cuánto mide y cómo se pinta a partir de su borde superior. */
interface Bloque {
  alto: number;
  pintar(ctx: Ctx, y: number): void;
}

const ANCHO = 1080;
const MARGEN = 108;
const COLUMNA = ANCHO - 2 * MARGEN;
const MAX_PIXELES = 16_000_000; // tope de área de un canvas en iOS (≈16,7 MP)

const ROTULO = '"Knewave", "Segoe Print", cursive';
const MANO = '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive';
const VERSAL = '"Patrick Hand SC", "Patrick Hand", "Segoe Print", cursive';
const fuente = (tam: number, familia: string): string => `${tam}px ${familia}`;

const QUE_SUENA: Record<De<'cancion'>['clase'], string> = {
  track: 'Una canción para ti',
  album: 'Un álbum para ti',
  playlist: 'Una playlist para ti',
  episode: 'Un episodio para ti',
};

// ── Tinta y papel ──────────────────────────────────────────────────────────
let tinta: Record<'papel' | 'papelClaro' | 'tinta' | 'tintaSuave' | 'cian' | 'amarillo' | 'rojo' | 'rojoTinta', string>;

function leerTintas(): void {
  const css = getComputedStyle(document.documentElement);
  const c = (n: string): string => css.getPropertyValue(`--${n}`).trim();
  tinta = {
    papel: c('papel') || '#e7e1cf',
    papelClaro: c('papel-claro') || '#f2eee2',
    tinta: c('tinta') || '#141414',
    tintaSuave: c('tinta-suave') || '#4a443a',
    cian: c('cian') || '#1ba3dc',
    amarillo: c('amarillo') || '#f5d223',
    rojo: c('rojo') || '#e4372c',
    rojoTinta: c('rojo-tinta') || '#ad271d',
  };
}

/** Ruido suave en 1D: el pulso de la mano a lo largo de un trazo. */
function pulso(paso = 34): (t: number) => number {
  const nudos: number[] = [];
  return (t) => {
    const i = Math.floor(t / paso);
    while (nudos.length <= i + 1) nudos.push(Math.random() * 2 - 1);
    const s = (1 - Math.cos((t / paso - i) * Math.PI)) / 2;
    return nudos[i]! * (1 - s) + nudos[i + 1]! * s;
  };
}

/** Línea de pincel: tiembla a lo largo y se pasa un poco de las esquinas. */
function trazo(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, grosor: number, color = tinta.tinta): void {
  const largo = Math.hypot(x2 - x1, y2 - y1);
  if (largo === 0) return;
  const nx = -(y2 - y1) / largo;
  const ny = (x2 - x1) / largo;
  const ruido = pulso();
  const pasos = Math.max(2, Math.ceil(largo / 6));
  const amplitud = Math.min(1.8, grosor * 0.45);
  ctx.beginPath();
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const d = ruido(t * largo) * amplitud;
    const px = x1 + (x2 - x1) * t + nx * d;
    const py = y1 + (y2 - y1) * t + ny * d;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.lineWidth = grosor;
  ctx.lineCap = 'square';
  ctx.strokeStyle = color;
  ctx.stroke();
}

function marco(ctx: Ctx, x: number, y: number, w: number, h: number, grosor: number, color = tinta.tinta): void {
  trazo(ctx, x, y, x + w, y, grosor, color);
  trazo(ctx, x + w, y, x + w, y + h, grosor, color);
  trazo(ctx, x + w, y + h, x, y + h, grosor, color);
  trazo(ctx, x, y + h, x, y, grosor, color);
}

function discontinuo(ctx: Ctx, x: number, y: number, w: number, h: number, grosor: number, color: string): void {
  ctx.save();
  ctx.setLineDash([16, 10]);
  ctx.lineWidth = grosor;
  ctx.strokeStyle = color;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/** Grano del papel periódico: motas pardas en un mosaico de 240 px. */
function grano(ctx: Ctx, intensidad: number): CanvasPattern | null {
  const lado = 240;
  const tile = document.createElement('canvas');
  tile.width = lado;
  tile.height = lado;
  const g = tile.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(lado, lado);
  const celda = 3;
  const n = lado / celda;
  const grueso = Array.from({ length: n * n }, () => Math.random());
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const v = 0.3 * grueso[Math.floor(y / celda) * n + Math.floor(x / celda)]! + 0.7 * Math.random();
      const a = Math.max(0, Math.min(1, 2.4 * v - 1.3)) * intensidad;
      const i = (y * lado + x) * 4;
      img.data[i] = 92;
      img.data[i + 1] = 79;
      img.data[i + 2] = 56;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

/** Trama Ben-Day a 45°: dos puntos por celda, como las --trama-* de tokens.css. */
function trama(ctx: Ctx, color: string, radio: number, celda = 14, fondo?: string): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = celda;
  tile.height = celda;
  const g = tile.getContext('2d');
  if (!g) return null;
  if (fondo) {
    g.fillStyle = fondo;
    g.fillRect(0, 0, celda, celda);
  }
  g.fillStyle = color;
  for (const [cx, cy] of [[0, 0], [celda, 0], [0, celda], [celda, celda], [celda / 2, celda / 2]] as const) {
    g.beginPath();
    g.arc(cx, cy, radio, 0, Math.PI * 2);
    g.fill();
  }
  return ctx.createPattern(tile, 'repeat');
}

// ── Texto ──────────────────────────────────────────────────────────────────
/** Parte un texto en renglones que caben en `ancho`; respeta los saltos de línea. */
function partir(ctx: Ctx, texto: string, letra: string, ancho: number): string[] {
  ctx.font = letra;
  const cabe = (s: string): boolean => ctx.measureText(s).width <= ancho;
  const renglones: string[] = [];
  for (const linea of texto.trim().split('\n')) {
    let actual = '';
    for (const palabra of linea.split(/[ \t]+/).filter(Boolean)) {
      const junto = actual ? `${actual} ${palabra}` : palabra;
      if (cabe(junto)) {
        actual = junto;
        continue;
      }
      if (actual) renglones.push(actual);
      actual = palabra;
      // Una palabra más larga que la columna (un enlace) se corta a lo bruto.
      while (!cabe(actual) && actual.length > 1) {
        let corte = actual.length - 1;
        while (corte > 1 && !cabe(actual.slice(0, corte))) corte--;
        renglones.push(actual.slice(0, corte));
        actual = actual.slice(corte);
      }
    }
    renglones.push(actual);
  }
  return renglones;
}

interface OpcionesTexto {
  tam: number;
  familia?: string;
  interlineado?: number;
  color?: string;
  x?: number;
  ancho?: number;
  centrado?: boolean;
  /** Sombra de registro (en em) de un rótulo Knewave. */
  sombra?: string;
}

function texto(ctx: Ctx, contenido: string, o: OpcionesTexto): Bloque {
  const familia = o.familia ?? MANO;
  const letra = fuente(o.tam, familia);
  const ancho = o.ancho ?? COLUMNA;
  const x = o.x ?? MARGEN;
  const lh = o.tam * (o.interlineado ?? 1.5);
  const renglones = partir(ctx, contenido, letra, ancho);
  return {
    alto: renglones.length * lh,
    pintar(c, y) {
      c.font = letra;
      c.textBaseline = 'middle';
      c.textAlign = o.centrado ? 'center' : 'left';
      const px = o.centrado ? x + ancho / 2 : x;
      renglones.forEach((r, i) => {
        const py = y + i * lh + lh / 2;
        if (o.sombra) {
          c.fillStyle = o.sombra;
          c.fillText(r, px + o.tam * 0.05, py + o.tam * 0.045);
        }
        c.fillStyle = o.color ?? tinta.tinta;
        c.fillText(r, px, py);
      });
      c.textAlign = 'left';
    },
  };
}

const espacio = (alto: number): Bloque => ({ alto, pintar: () => undefined });

function apilar(bloques: Bloque[]): Bloque {
  return {
    alto: bloques.reduce((s, b) => s + b.alto, 0),
    pintar(ctx, y) {
      for (const b of bloques) {
        b.pintar(ctx, y);
        y += b.alto;
      }
    },
  };
}

/** Caja con fondo y marco de tinta alrededor de unos bloques. */
function caja(contenido: Bloque, o: { fondo?: string; relleno?: number; grosor?: number; x?: number; ancho?: number }): Bloque {
  const relleno = o.relleno ?? 28;
  const x = o.x ?? MARGEN;
  const ancho = o.ancho ?? COLUMNA;
  return {
    alto: contenido.alto + relleno * 2,
    pintar(ctx, y) {
      const h = contenido.alto + relleno * 2;
      if (o.fondo) {
        ctx.fillStyle = o.fondo;
        ctx.fillRect(x, y, ancho, h);
      }
      contenido.pintar(ctx, y + relleno);
      marco(ctx, x, y, ancho, h, o.grosor ?? 3.5);
    },
  };
}

// ── Piezas de la plana ─────────────────────────────────────────────────────
function mancheta(ctx: Ctx): Bloque {
  const lineas = [
    { t: 'Calendario de Adviento', max: 96 },
    { t: 'para Daniela', max: 150 },
  ].map(({ t, max }) => {
    ctx.font = fuente(100, ROTULO);
    const tam = Math.min(max, (100 * (COLUMNA + 40)) / ctx.measureText(t).width);
    return { t, tam, giros: Array.from(t, () => (Math.random() - 0.5) * 0.08), saltos: Array.from(t, () => (Math.random() - 0.5) * 0.03) };
  });
  // Hueco para el rabo de la «p» de «para» sobre los filetes.
  const alto = lineas.reduce((s, l) => s + l.tam * 1.02, 0) + (lineas[1]?.tam ?? 0) * 0.27;
  return {
    alto,
    pintar(c, y) {
      const cianes = trama(c, tinta.cian, 2.4, 7);
      let base = y;
      for (const l of lineas) {
        base += l.tam * 0.98;
        c.font = fuente(l.tam, ROTULO);
        c.textBaseline = 'alphabetic';
        c.textAlign = 'left';
        const total = c.measureText(l.t).width;
        // Letra a letra, con el pulso del rotulista; cian en trama y rojo plano fuera de registro.
        const capas: [string | CanvasPattern | null, number, number][] = [
          [cianes, 0.115, 0.1],
          [tinta.rojo, 0.064, 0.052],
          [tinta.tinta, 0, 0],
        ];
        for (const [color, dx, dy] of capas) {
          if (!color) continue;
          c.save();
          c.globalCompositeOperation = color === tinta.tinta ? 'source-over' : 'multiply';
          c.fillStyle = color;
          let x = ANCHO / 2 - total / 2;
          Array.from(l.t).forEach((letra, i) => {
            const w = c.measureText(letra).width;
            c.save();
            c.translate(x + w / 2 + dx * l.tam, base + (l.saltos[i] ?? 0) * l.tam + dy * l.tam);
            c.rotate(l.giros[i] ?? 0);
            c.fillText(letra, -w / 2, 0);
            c.restore();
            x += w;
          });
          c.restore();
        }
        base += l.tam * 0.04;
      }
    },
  };
}

/** Filetes dobles de periódico (grueso + fino), arriba o abajo. */
function filetes(arriba: boolean): Bloque {
  return {
    alto: 14,
    pintar(ctx, y) {
      const [grueso, fino] = arriba ? [y + 2.5, y + 11] : [y + 11.5, y + 3];
      trazo(ctx, MARGEN - 20, grueso, ANCHO - MARGEN + 20, grueso, 5);
      trazo(ctx, MARGEN - 20, fino, ANCHO - MARGEN + 20, fino, 2);
    },
  };
}

/** Dibuja el numeral del día con su halo de papel, como en la viñeta. */
function numeral(ctx: Ctx, dia: number, x: number, y: number, tam: number, sombra?: string): void {
  ctx.font = fuente(tam, ROTULO);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = tam * 0.13 * 2;
  ctx.strokeStyle = tinta.papel;
  ctx.strokeText(String(dia), x, y);
  if (sombra) {
    ctx.fillStyle = sombra;
    ctx.fillText(String(dia), x + tam * 0.05, y + tam * 0.045);
  }
  ctx.fillStyle = tinta.tinta;
  ctx.fillText(String(dia), x, y);
}

const COLOR_PLANCHA: Record<IdPlancha, keyof typeof tinta> = { y: 'amarillo', r: 'rojo', c: 'cian', k: 'tinta' };
/** Desfase de cada plancha del fondo (el de la viñeta, a escala de la postal). */
const DESFASE: Record<IdPlancha, [number, number]> = { y: [-2, 3], r: [3, 1], c: [1, -2], k: [2, 2] };

/** Las planchas del fondo de la viñeta del día, multiplicadas y fuera de registro. */
function planchas(ctx: Ctx, dia: number, x: number, y: number, w: number, h: number): void {
  const fondo = FONDO[paletaDe(dia).fondo];
  for (const id of ['y', 'r', 'c', 'k'] as const) {
    const valor = fondo[id];
    if (!valor) continue;
    const color = tinta[COLOR_PLANCHA[id]];
    const m = /--trama-\w(-densa)?/.exec(valor);
    const radio = !m ? 0 : m[1] ? 3.4 : id === 'y' ? 3.6 : id === 'k' ? 2.4 : 3.1;
    const relleno = m ? trama(ctx, color, radio) : color;
    if (!relleno) continue;
    const [dx, dy] = DESFASE[id];
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = relleno;
    ctx.translate(x + dx, y + dy);
    ctx.fillRect(-8, -8, w + 16, h + 16);
    ctx.restore();
  }
}

// ── El dibujo del día: la lámina en vivo, clonada y entintada a mano ─────────
const SVG_NS = 'http://www.w3.org/2000/svg';
const ESTILOS = ['fill', 'stroke', 'opacity', 'fill-opacity', 'mix-blend-mode'] as const;

/** Copia en atributos lo que la hoja de estilos resolvió, para que el SVG viva fuera de la página. */
function entintar(clon: Element, vivo: Element, tramas: Set<string>): void {
  const cs = getComputedStyle(vivo);
  for (const prop of ESTILOS) {
    let valor = cs.getPropertyValue(prop).trim();
    if (!valor || (prop === 'mix-blend-mode' && valor === 'normal')) continue;
    const ref = /url\(["']?[^#"')]*#([\w-]+)["']?\)/.exec(valor);
    if (ref) {
      tramas.add(ref[1]!);
      valor = `url(#${ref[1]})`;
    }
    if (prop === 'mix-blend-mode') clon.setAttribute('style', `mix-blend-mode:${valor}`);
    else clon.setAttribute(prop, valor);
  }
  const transformacion = cs.transform;
  if (transformacion && transformacion !== 'none') clon.setAttribute('transform', transformacion);
  clon.removeAttribute('class');
  clon.removeAttribute('filter');
}

/** Clona el garabato del día (escena si la hay) y lo deja listo para drawImage. */
async function dibujoDelDia(arte: HTMLElement | null): Promise<HTMLImageElement | null> {
  const fuenteSvg =
    arte?.querySelector<SVGSVGElement>('svg.garabato--escena') ?? arte?.querySelector<SVGSVGElement>('svg.garabato--suelto');
  const vista = fuenteSvg?.viewBox.baseVal;
  if (!fuenteSvg || !vista?.width) return null;
  const copia = fuenteSvg.cloneNode(true) as SVGSVGElement;
  const vivos = [fuenteSvg, ...fuenteSvg.querySelectorAll('*')];
  const clones = [copia, ...copia.querySelectorAll('*')];
  const tramas = new Set<string>();
  clones.forEach((n, i) => entintar(n, vivos[i]!, tramas));

  // La reserva (hueco en papel bajo el color) era un <use> a la página: se vuelve un clon del color en papel, en registro.
  const color = clones[vivos.findIndex((v) => v.classList.contains('g-color'))];
  for (const uso of copia.querySelectorAll('use')) {
    if (color && vivos[clones.indexOf(uso)]?.classList.contains('g-reserva')) {
      const reserva = color.cloneNode(true) as Element;
      reserva.removeAttribute('transform');
      reserva.removeAttribute('style');
      reserva.setAttribute('opacity', '1');
      for (const n of reserva.querySelectorAll('[fill]')) if (n.getAttribute('fill') !== 'none') n.setAttribute('fill', tinta.papel);
      uso.replaceWith(reserva);
    } else {
      uso.remove();
    }
  }
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));

  // Las tramas (url(#t-…)) se copian de la página con sus colores ya resueltos.
  const defs = document.createElementNS(SVG_NS, 'defs');
  for (const id of tramas) {
    const patron = document.getElementById(id);
    if (!patron) continue;
    const clon = patron.cloneNode(true) as Element;
    const hijosVivos = [...patron.querySelectorAll('*')];
    [...clon.querySelectorAll('*')].forEach((n, i) => n.setAttribute('fill', getComputedStyle(hijosVivos[i]!).fill));
    defs.append(clon);
  }
  copia.prepend(defs);
  copia.removeAttribute('class');
  copia.removeAttribute('style');
  // Tamaño intrínseco explícito: Safari no pinta un SVG sin él. Se rasteriza al ancho de la columna.
  copia.setAttribute('width', String(COLUMNA));
  copia.setAttribute('height', String(Math.round((COLUMNA * vista.height) / vista.width)));
  copia.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(copia)], { type: 'image/svg+xml;charset=utf-8' }),
  );
  try {
    const img = new Image();
    // onload y no decode(): WebKit ha rechazado decode() con imágenes SVG.
    await new Promise((listo, fallo) => {
      img.onload = listo;
      img.onerror = fallo;
      img.src = url;
    });
    // Si el navegador mancha el lienzo con este SVG, mejor el panel sin dibujo que ninguna postal.
    const prueba = document.createElement('canvas').getContext('2d');
    prueba?.drawImage(img, 0, 0, 1, 1);
    prueba?.getImageData(0, 0, 1, 1);
    return img;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function panel(dia: number, dibujo: HTMLImageElement | null, proporcion: number): Bloque {
  const w = COLUMNA;
  const h = Math.round(w * proporcion);
  return {
    alto: h,
    pintar(ctx, y) {
      const x = MARGEN;
      // El plano de color cae fuera de registro: asoma por abajo a la derecha y deja papel arriba a la izquierda.
      const [rx, ry] = [6, 5];
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + rx, y + ry, w, h);
      ctx.clip();
      planchas(ctx, dia, x + rx, y + ry, w, h);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.rect(x + rx, y + ry, w, h);
      ctx.clip();
      if (dibujo) {
        const escala = Math.min(w / dibujo.width, h / dibujo.height);
        const dw = dibujo.width * escala;
        const dh = dibujo.height * escala;
        ctx.drawImage(dibujo, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        numeral(ctx, dia, x + h * 0.06, y + h * 0.04, h * 0.43);
      } else {
        const tam = h * 0.78;
        ctx.font = fuente(tam, ROTULO);
        numeral(ctx, dia, x + (w - ctx.measureText(String(dia)).width) / 2, y + (h - tam) / 2, tam, tinta.rojo);
      }
      const granos = grano(ctx, 0.3);
      if (granos) {
        ctx.fillStyle = granos;
        ctx.fillRect(x, y, w + rx, h + ry);
      }
      ctx.restore();
      marco(ctx, x, y, w, h, 6);
    },
  };
}

/** Cartela amarilla girada −2°: el rótulo de la sorpresa. */
function rotulo(ctx: Ctx, contenido: string): Bloque {
  const letra = fuente(30, VERSAL);
  ctx.font = letra;
  const w = ctx.measureText(contenido).width + 36;
  const h = 50;
  return {
    alto: h + 14,
    pintar(c, y) {
      c.save();
      c.translate(MARGEN + w / 2, y + 7 + h / 2);
      c.rotate((-2 * Math.PI) / 180);
      c.fillStyle = tinta.amarillo;
      c.fillRect(-w / 2, -h / 2, w, h);
      marco(c, -w / 2, -h / 2, w, h, 3);
      c.font = letra;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillStyle = tinta.tinta;
      c.fillText(contenido, 0, 2);
      c.restore();
    },
  };
}

// ── Sorpresas impresas ─────────────────────────────────────────────────────
function cancion(ctx: Ctx, s: De<'cancion'>): Bloque[] {
  const qr = qrcode(0, 'M');
  qr.addData(`https://open.spotify.com/${s.clase}/${s.id}`);
  qr.make();
  const n = qr.getModuleCount();
  const modulo = Math.max(4, Math.floor(410 / (n + 8)));
  const lado = modulo * (n + 8); // zona tranquila de 4 módulos por lado
  const etiqueta = texto(ctx, 'Escanéame para escucharla', { tam: 42, ancho: COLUMNA - lado - 56, x: MARGEN + lado + 56, interlineado: 1.3 });
  return [
    rotulo(ctx, QUE_SUENA[s.clase]),
    espacio(22),
    {
      alto: lado + 8,
      pintar(c, y) {
        const x = MARGEN + 4;
        const qy = Math.round(y + 4); // módulos en píxel entero: sin costuras de antialias entre filas
        c.fillStyle = tinta.papelClaro;
        c.fillRect(x, qy, lado, lado);
        c.fillStyle = tinta.tinta;
        for (let f = 0; f < n; f++) {
          for (let k = 0; k < n; k++) if (qr.isDark(f, k)) c.fillRect(x + (k + 4) * modulo, qy + (f + 4) * modulo, modulo, modulo);
        }
        marco(c, x - 2, y + 2, lado + 4, lado + 4, 4);
        etiqueta.pintar(c, y + 4 + (lado - etiqueta.alto) / 2);
        // Flecha de rotulista hacia el código.
        const fy = y + 4 + lado / 2 + etiqueta.alto / 2 + 30;
        const fx = MARGEN + lado + 64;
        trazo(c, fx + 150, fy, fx + 8, fy, 4);
        trazo(c, fx + 8, fy, fx + 30, fy - 16, 4);
        trazo(c, fx + 8, fy, fx + 30, fy + 16, 4);
      },
    },
  ];
}

function vale(ctx: Ctx, s: De<'vale'>, dia: number): Bloque[] {
  const ancho = COLUMNA - 40;
  const x = MARGEN + 20;
  const interior = ancho - 80;
  const partes: Bloque[] = [
    texto(ctx, 'C u p ó n', { tam: 30, familia: VERSAL, centrado: true, x: x + 40, ancho: interior, interlineado: 1.2 }),
    espacio(8),
    texto(ctx, s.titulo, { tam: 60, familia: ROTULO, centrado: true, x: x + 40, ancho: interior, interlineado: 1.1, sombra: tinta.rojo }),
  ];
  if (s.detalle) partes.push(espacio(12), texto(ctx, s.detalle, { tam: 36, centrado: true, x: x + 40, ancho: interior, interlineado: 1.4 }));
  const fecha = estadoSorpresa(dia).canjeado;
  if (fecha !== undefined) {
    partes.push(espacio(26), {
      alto: 120,
      pintar(c, y) {
        c.save();
        c.translate(x + ancho / 2, y + 60);
        c.rotate((-8 * Math.PI) / 180);
        c.globalCompositeOperation = 'multiply';
        c.font = fuente(52, ROTULO);
        const w = Math.max(c.measureText('¡CANJEADO!').width, 200) + 48;
        marco(c, -w / 2, -54, w, 108, 6, tinta.rojoTinta);
        c.fillStyle = tinta.rojoTinta;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('¡CANJEADO!', 0, -14);
        c.font = fuente(28, VERSAL);
        c.fillText(fecha, 0, 30);
        c.restore();
      },
    });
  }
  const cuerpo = apilar(partes);
  return [
    rotulo(ctx, 'Recórtalo y canjéalo'),
    espacio(30),
    {
      alto: cuerpo.alto + 100,
      pintar(c, y) {
        const h = cuerpo.alto + 80;
        c.fillStyle = tinta.papelClaro;
        c.fillRect(x, y + 10, ancho, h);
        discontinuo(c, x - 10, y, ancho + 20, h + 20, 3, tinta.tinta);
        // Tijeras a pincel sobre la línea de corte (sin glifo: en iOS saldría un emoji a color).
        c.fillStyle = tinta.papel;
        c.fillRect(x + 26, y - 20, 58, 40);
        c.lineWidth = 3.5;
        c.strokeStyle = tinta.tinta;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(x + 38, y + s * 9, 7, 0, Math.PI * 2);
          c.stroke();
          trazo(c, x + 44, y + s * 6, x + 78, y - s * 7, 3.5);
        }
        cuerpo.pintar(c, y + 50);
      },
    },
  ];
}

function lista(ctx: Ctx, s: De<'lista'>): Bloque[] {
  const partes: Bloque[] = [rotulo(ctx, 'Una lista para ti'), espacio(22)];
  if (s.titulo) partes.push(texto(ctx, s.titulo, { tam: 52, familia: ROTULO, interlineado: 1.1, sombra: tinta.rojo }), espacio(14));
  s.elementos.forEach((elemento, i) => {
    const t = texto(ctx, elemento, { tam: 40, x: MARGEN + 84, ancho: COLUMNA - 84, interlineado: 1.4 });
    partes.push({
      alto: Math.max(t.alto, 64) + 14,
      pintar(c, y) {
        c.font = fuente(50, ROTULO);
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillStyle = tinta.rojo;
        c.fillText(String(i + 1), MARGEN + 62 + 2.5, y + 30 + 2.2);
        c.fillStyle = tinta.tinta;
        c.fillText(String(i + 1), MARGEN + 62, y + 30);
        c.textAlign = 'left';
        t.pintar(c, y + 2);
      },
    });
  });
  return partes;
}

function cita(ctx: Ctx, s: De<'cita'>): Bloque[] {
  const etiqueta = 170;
  const filas = (
    [
      ['Plan', s.plan],
      ['Cuándo', s.cuando],
      ['Dónde', s.donde],
    ] as const
  ).map(([nombre, valor]) => {
    const t = texto(ctx, valor, { tam: 38, x: MARGEN + 32 + etiqueta, ancho: COLUMNA - 64 - etiqueta, interlineado: 1.35 });
    return {
      alto: t.alto + 26,
      pintar(c: Ctx, y: number) {
        c.font = fuente(30, VERSAL);
        c.textBaseline = 'middle';
        c.fillStyle = tinta.tintaSuave;
        c.fillText(nombre, MARGEN + 32, y + 38 * 1.35 * 0.5 + 2);
        t.pintar(c, y);
        c.save();
        c.setLineDash([8, 7]);
        c.lineWidth = 2;
        c.strokeStyle = tinta.tintaSuave;
        c.beginPath();
        c.moveTo(MARGEN + 32, y + t.alto + 12);
        c.lineTo(ANCHO - MARGEN - 32, y + t.alto + 12);
        c.stroke();
        c.restore();
      },
    };
  });
  const datos = apilar(filas);
  const cabeza = 84;
  return [
    rotulo(ctx, 'Tienes una cita'),
    espacio(22),
    {
      alto: cabeza + datos.alto + 48,
      pintar(c, y) {
        const h = cabeza + datos.alto + 48;
        c.fillStyle = tinta.papelClaro;
        c.fillRect(MARGEN, y, COLUMNA, h);
        c.fillStyle = tinta.cian;
        c.fillRect(MARGEN, y, COLUMNA, cabeza);
        trazo(c, MARGEN, y + cabeza, ANCHO - MARGEN, y + cabeza, 3);
        c.font = fuente(46, ROTULO);
        c.textBaseline = 'middle';
        c.fillStyle = tinta.tinta;
        c.fillText('Admite a dos', MARGEN + 32, y + cabeza / 2 + 2);
        datos.pintar(c, y + cabeza + 24);
        marco(c, MARGEN, y, COLUMNA, h, 4);
      },
    },
  ];
}

function sorpresa(ctx: Ctx, s: SorpresaLista, dia: number): Bloque[] {
  const enCaja = (contenido: string, tam = 40): Bloque =>
    caja(texto(ctx, contenido, { tam, x: MARGEN + 32, ancho: COLUMNA - 64, interlineado: 1.4 }), { fondo: tinta.papelClaro, grosor: 3.5 });
  switch (s.tipo) {
    case 'cancion':
      return cancion(ctx, s);
    case 'vale':
      return vale(ctx, s, dia);
    case 'lista':
      return lista(ctx, s);
    case 'cita':
      return cita(ctx, s);
    case 'pista':
      return [rotulo(ctx, 'Una pista'), espacio(22), enCaja(s.acertijo)];
    case 'criptico':
      return [rotulo(ctx, 'Un acertijo'), espacio(22), enCaja(s.acertijo)];
    // Los regalos secretos no se guardan como imagen (carta.ts oculta el botón).
    case 'deseos':
    case 'cuenta':
    case 'nana':
    case 'estrella':
    case 'bola-nieve':
    case 'postal-luces':
    case 'muerdago':
    case 'trineo':
    case 'caja-musica':
    case 'esfera':
    case 'media':
    case 'chocolate':
      return [rotulo(ctx, 'Un regalo secreto')];
    // La edición extraordinaria se vive en la carta (3D, animaciones): en la postal queda su rótulo.
    case 'ramo':
    case 'pastel':
    case 'inocentada':
    case 'meses':
    case 'metas':
    case 'uvas':
      return [rotulo(ctx, ROTULO_FIN_DE_ANO[s.tipo])];
    case 'pregunta':
      return [rotulo(ctx, 'Una pregunta para los dos'), espacio(22), enCaja(s.pregunta, 42)];
    case 'rasca': {
      if (estadoSorpresa(dia).rascado) {
        const mensaje = texto(ctx, s.mensaje, { tam: 44, centrado: true, x: MARGEN + 40, ancho: COLUMNA - 80, interlineado: 1.35 });
        return [rotulo(ctx, 'Rasca y gana'), espacio(22), caja(mensaje, { fondo: tinta.papelClaro, relleno: 44, grosor: 6 })];
      }
      return [
        rotulo(ctx, 'Rasca y gana'),
        espacio(22),
        {
          alto: 220,
          pintar(c, y) {
            c.fillStyle = tinta.amarillo;
            c.fillRect(MARGEN, y, COLUMNA, 220);
            const puntos = trama(c, tinta.rojo, 2.6, 12);
            if (puntos) {
              c.fillStyle = puntos;
              c.fillRect(MARGEN, y, COLUMNA, 220);
            }
            c.font = fuente(72, ROTULO);
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.lineJoin = 'round';
            c.lineWidth = 12;
            c.strokeStyle = tinta.papelClaro;
            c.strokeText('¡RASCA AQUÍ!', ANCHO / 2, y + 114);
            c.fillStyle = tinta.tinta;
            c.fillText('¡RASCA AQUÍ!', ANCHO / 2, y + 114);
            c.textAlign = 'left';
            marco(c, MARGEN, y, COLUMNA, 220, 6);
          },
        },
      ];
    }
  }
}

// ── La plana completa ──────────────────────────────────────────────────────
function cabecera(ctx: Ctx, linea: string): Bloque[] {
  return [
    espacio(78),
    mancheta(ctx),
    espacio(18),
    filetes(true),
    texto(ctx, linea, { tam: 32, familia: VERSAL, centrado: true, interlineado: 1.7 }),
    filetes(false),
  ];
}

function pie(ctx: Ctx): Bloque[] {
  return [
    espacio(72),
    filetes(true),
    texto(ctx, 'Calendario de Adviento · Bello, diciembre de 2026', {
      tam: 28,
      familia: VERSAL,
      centrado: true,
      color: tinta.tintaSuave,
      interlineado: 1.8,
    }),
    espacio(80),
  ];
}

function componer(ctx: Ctx, carta: CartaLista, dibujo: HTMLImageElement | null): Bloque[] {
  const { dia } = carta;
  const cuerpo = 40;
  const bloques: Bloque[] = [
    ...cabecera(ctx, `Día ${dia} · diciembre de 2026 · Edición privada`),
    espacio(44),
    panel(dia, dibujo, dibujo ? Math.min(0.62, dibujo.height / dibujo.width) : 0.42),
    espacio(64),
    texto(ctx, carta.titulo, { tam: 78, familia: ROTULO, interlineado: 1.08, sombra: tinta.rojo }),
    espacio(40),
    texto(ctx, carta.saludo, { tam: cuerpo, interlineado: 1.6 }),
  ];
  carta.parrafos.forEach((p, i) => bloques.push(espacio(i === 0 ? 14 : cuerpo * 0.9), texto(ctx, p, { tam: cuerpo, interlineado: 1.6 })));
  if (carta.sorpresa) bloques.push(espacio(56), ...sorpresa(ctx, carta.sorpresa, dia));
  const firma = carta.firma;
  bloques.push(espacio(56), texto(ctx, carta.despedida, { tam: cuerpo, interlineado: 1.6 }), espacio(8), {
    alto: 58 * 1.3 + 24,
    pintar(c, y) {
      c.save();
      c.translate(MARGEN, y + 58 * 0.65 + 12);
      c.rotate((-2 * Math.PI) / 180);
      c.font = fuente(58, ROTULO);
      c.textBaseline = 'middle';
      c.fillStyle = tinta.tinta;
      c.fillText(firma, 0, 0);
      c.restore();
    },
  });
  if (carta.posdata) {
    bloques.push(
      espacio(44),
      caja(texto(ctx, carta.posdata, { tam: 34, x: MARGEN + 28, ancho: COLUMNA - 56, interlineado: 1.45 }), {
        fondo: tinta.amarillo,
        relleno: 22,
        grosor: 3.5,
      }),
    );
  }
  bloques.push(...pie(ctx));
  return bloques;
}

/** Pinta los bloques en papel con su marco y los vuelve PNG. Lanza si el navegador no puede dibujar. */
async function imprimir(muestra: string, componerBloques: (ctx: Ctx) => Bloque[]): Promise<Blob> {
  leerTintas();
  await Promise.all(['Knewave', 'Patrick Hand', 'Patrick Hand SC'].map((f) => document.fonts.load(`40px "${f}"`, muestra).catch(() => [])));

  const lienzo = document.createElement('canvas');
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('sin lienzo 2D');

  const bloques = componerBloques(ctx);
  const alto = Math.ceil(bloques.reduce((s, b) => s + b.alto, 0));
  const escala = Math.min(1, Math.sqrt(MAX_PIXELES / (ANCHO * alto)));
  lienzo.width = Math.floor(ANCHO * escala);
  lienzo.height = Math.floor(alto * escala);
  ctx.scale(escala, escala);

  ctx.fillStyle = tinta.papel;
  ctx.fillRect(0, 0, ANCHO, alto);
  const granos = grano(ctx, 0.36);
  if (granos) {
    ctx.fillStyle = granos;
    ctx.fillRect(0, 0, ANCHO, alto);
  }
  marco(ctx, 34, 34, ANCHO - 68, alto - 68, 6);
  marco(ctx, 47, 47, ANCHO - 94, alto - 94, 1.5);

  let y = 0;
  for (const b of bloques) {
    b.pintar(ctx, y);
    y += b.alto;
  }

  return new Promise((resolver, rechazar) =>
    lienzo.toBlob((png) => (png ? resolver(png) : rechazar(new Error('toBlob vacío'))), 'image/png'),
  );
}

/** Imprime la carta abierta en un PNG. Lanza si el navegador no puede dibujarla. */
export async function imprimirPostal(carta: CartaLista, arte: HTMLElement | null): Promise<Blob> {
  leerTintas();
  const muestra = [carta.titulo, carta.saludo, ...carta.parrafos, carta.despedida, carta.firma, carta.posdata ?? '', JSON.stringify(carta.sorpresa ?? '')].join(' ');
  const dibujo = await dibujoDelDia(arte).catch(() => null);
  return imprimir(muestra, (ctx) => componer(ctx, carta, dibujo));
}

/** El cupón canjeado, suelto, con el mensaje escrito en la imagen (WhatsApp en iOS a veces descarta el texto que acompaña a una foto). */
export async function imprimirCupon(s: De<'vale'>, dia: number): Promise<Blob> {
  const mensaje = '¡Quiero canjear mi cupón!';
  return imprimir(`${mensaje} ${s.titulo} ${s.detalle ?? ''}`, (ctx) => [
    ...cabecera(ctx, `${dia > 32 ? 'Regalo secreto' : `Día ${dia}`} · diciembre de 2026 · Cupón canjeado`),
    espacio(52),
    texto(ctx, mensaje, { tam: 56, familia: ROTULO, centrado: true, interlineado: 1.15, sombra: tinta.cian }),
    espacio(40),
    ...vale(ctx, s, dia),
    ...pie(ctx),
  ]);
}

/** Los deseos de ella, impresos como una página para mandarlos (regalo del 11:11). */
export async function imprimirDeseos(deseos: string[]): Promise<Blob> {
  return imprimir(deseos.join(' '), (ctx) => {
    const partes: Bloque[] = [
      ...cabecera(ctx, 'Edición privada · Bello, diciembre de 2026 · 11:11'),
      espacio(52),
      texto(ctx, `Mis ${deseos.length} deseos contigo`, { tam: 72, familia: ROTULO, centrado: true, interlineado: 1.1, sombra: tinta.rojo }),
      espacio(36),
    ];
    deseos.forEach((deseo, i) => {
      const t = texto(ctx, deseo, { tam: 40, x: MARGEN + 84, ancho: COLUMNA - 84, interlineado: 1.35 });
      partes.push({
        alto: Math.max(t.alto, 64) + 12,
        pintar(c, y) {
          c.font = fuente(50, ROTULO);
          c.textAlign = 'right';
          c.textBaseline = 'middle';
          c.fillStyle = tinta.rojo;
          c.fillText(String(i + 1), MARGEN + 62 + 2.5, y + 30 + 2.2);
          c.fillStyle = tinta.tinta;
          c.fillText(String(i + 1), MARGEN + 62, y + 30);
          c.textAlign = 'left';
          t.pintar(c, y + 2);
        },
      });
    });
    partes.push(espacio(24), texto(ctx, '— Daniela', { tam: 52, familia: ROTULO, centrado: true, sombra: tinta.cian }), ...pie(ctx));
    return partes;
  });
}

type Compartido = 'hecho' | 'otra-vez' | 'sin-compartir';

/** Hoja de compartir solo en pantallas táctiles: en Windows abre un diálogo sin «Guardar». */
async function compartir(archivo: File, texto?: string): Promise<Compartido> {
  const datos: ShareData = texto ? { files: [archivo], text: texto } : { files: [archivo] };
  if (!matchMedia('(pointer: coarse)').matches || !navigator.canShare?.(datos)) return 'sin-compartir';
  try {
    await navigator.share(datos);
    return 'hecho';
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'hecho';
    // El gesto caducó mientras se imprimía: hace falta otro toque.
    if (e instanceof DOMException && e.name === 'NotAllowedError') return 'otra-vez';
    return 'sin-compartir';
  }
}

function descargar(archivo: File): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * Entrega la postal. En pantallas táctiles abre la hoja de compartir (en el
 * iPhone, «Guardar imagen»); en el PC la descarga. Devuelve false si el
 * navegador pide otro toque para compartir (el gesto caducó mientras se imprimía).
 */
export async function entregarPostal(png: Blob, dia: number): Promise<boolean> {
  const archivo = new File([png], `carta-dia-${dia}.png`, { type: 'image/png' });
  const r = await compartir(archivo);
  if (r === 'sin-compartir') descargar(archivo);
  return r !== 'otra-vez';
}

/** Guarda una imagen hecha en la página (un objeto de Navidad): compartir en el móvil, descarga en el PC. */
export async function guardarImagen(png: Blob, nombre: string): Promise<boolean> {
  const archivo = new File([png], nombre, { type: 'image/png' });
  const r = await compartir(archivo);
  if (r === 'sin-compartir') descargar(archivo);
  return r !== 'otra-vez';
}

/**
 * Manda el cupón canjeado con su mensaje: en el móvil, hoja de compartir
 * (WhatsApp recibe imagen y texto); en el PC, baja la imagen y abre WhatsApp
 * con el mensaje para adjuntarla. false si hace falta otro toque.
 */
export async function compartirCupon(png: Blob, dia: number, mensaje: string, whatsapp: string): Promise<boolean> {
  const archivo = new File([png], dia > 32 ? 'cupon-regalo-secreto.png' : `cupon-dia-${dia}.png`, { type: 'image/png' });
  const r = await compartir(archivo, mensaje);
  if (r === 'sin-compartir') {
    descargar(archivo);
    window.open(whatsapp, '_blank', 'noopener');
  }
  return r !== 'otra-vez';
}

export async function compartirDeseos(png: Blob, mensaje: string, whatsapp: string): Promise<boolean> {
  const archivo = new File([png], 'once-deseos.png', { type: 'image/png' });
  const r = await compartir(archivo, mensaje);
  if (r === 'sin-compartir') {
    descargar(archivo);
    window.open(whatsapp, '_blank', 'noopener');
  }
  return r !== 'otra-vez';
}
