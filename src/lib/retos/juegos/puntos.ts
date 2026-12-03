/**
 * Minijuego «Une los puntos».
 *
 * Un dibujo navideño (estrella, campana, regalo, bastón, árbol o corazón) espera a lápiz azul
 * como puntos numerados. Se tocan en orden, del 1 al último (puntero, o flechas y Enter/Espacio):
 * cada acierto entinta el punto y tira una pincelada desde el anterior; un punto equivocado
 * tiembla y se avisa cuál toca. Al unir el último se cierra el contorno y el dibujo se imprime
 * con su plancha de color, que cae fuera de registro y asienta.
 * - El cronómetro de la página arranca con el primer toque sobre un punto.
 * - Los aciertos no bloquean la entrada: se puede seguir tocando mientras corre la pincelada.
 * Todo se temporiza con el dt acumulado del bucle: no hay setTimeout ni lecturas del reloj.
 */
import type { ContextoReto, FuenteAzar, ResultadoReto, RetoMontado, TemaLienzo } from '../../tipos';
import { elegir, entero } from '../../azar';
import {
  acotar,
  bucle,
  escucharPuntero,
  escucharTeclado,
  fuente,
  mezclar,
  movimientoReducido,
  prepararSuperficie,
  salidaExpo,
} from '../lienzo';
import { colorLapiz, estallido, pincelada, pintarPapel, rotulo, tramaPuntos } from '../tinta';
import { sonar } from '../../../scripts/sonido';

/** Lo que la página muestra en la antesala del reto. */
export const FICHA: { nombre: string; segundos: number; regla: string } = {
  nombre: 'Une los puntos',
  // Ajustado al dibujo más largo (14 puntos): una persona adulta normal gana ~95 % con ×0,8
  // (~83 % si tarda un 20 % más en encontrar cada número).
  segundos: 22,
  regla: 'Toca los puntos en orden, del 1 al último, y descubre el dibujo.',
};

// ───────────────────────── Ritmo (segundos) ─────────────────────────

/** Pincelada de un punto al siguiente. */
export const TRAZO = 0.12;
/** Asiento de la plancha del dibujo: de fuera de registro al desajuste de la casa. */
const SELLO = 0.42;
/** Desplazamiento inicial (px) de la plancha al imprimirse. */
const REGISTRO_SELLO = 9;
/** Temblor de un punto equivocado. */
const TEMBLOR = 0.32;
/** Desde el último toque: dos pinceladas, el sello y un respiro para mirar el dibujo. */
const ESPERA_VICTORIA = 1.25;
const ESPERA_TIEMPO = 0.9;

/** Lápiz apretado de DESIGN.md (`lapiz`, 3.2:1 sobre papel): el tema solo trae el azul de boceto. */
const LAPIZ_APRETADO = '#4a7cc0';
const TAU = Math.PI * 2;

// ───────────────────────── Dibujos ─────────────────────────

type Punto = readonly [number, number];

/** Contornos cerrados en una caja de 0 a 1 (y hacia abajo), en sentido horario. */
export const FORMAS = {
  estrella: [
    [0.5, 0.05], [0.62, 0.37], [0.96, 0.38], [0.69, 0.59], [0.78, 0.92],
    [0.5, 0.73], [0.22, 0.92], [0.31, 0.59], [0.04, 0.38], [0.38, 0.37],
  ],
  campana: [
    [0.5, 0.06], [0.65, 0.14], [0.71, 0.32], [0.74, 0.52], [0.83, 0.7], [0.94, 0.82], [0.62, 0.84],
    [0.5, 0.95], [0.38, 0.84], [0.06, 0.82], [0.17, 0.7], [0.26, 0.52], [0.29, 0.32], [0.35, 0.14],
  ],
  // Caja con lazo: el contorno sube por cada lazada y baja al nudo.
  regalo: [
    [0.12, 0.94], [0.12, 0.66], [0.12, 0.42], [0.34, 0.42], [0.2, 0.2], [0.36, 0.12], [0.5, 0.36],
    [0.64, 0.12], [0.8, 0.2], [0.66, 0.42], [0.88, 0.42], [0.88, 0.66], [0.88, 0.94], [0.5, 0.94],
  ],
  // Bastón de caramelo: sube por fuera del palo, da la vuelta al gancho y vuelve por dentro.
  baston: [
    [0.68, 0.94], [0.68, 0.72], [0.68, 0.5], [0.68, 0.3], [0.58, 0.09], [0.33, 0.03], [0.15, 0.18],
    [0.12, 0.42], [0.28, 0.42], [0.34, 0.2], [0.5, 0.24], [0.52, 0.42], [0.52, 0.68], [0.52, 0.94],
  ],
  arbol: [
    [0.5, 0.03], [0.76, 0.36], [0.62, 0.37], [0.88, 0.74], [0.59, 0.74], [0.59, 0.95],
    [0.41, 0.95], [0.41, 0.74], [0.12, 0.74], [0.38, 0.37], [0.24, 0.36],
  ],
  corazon: [
    [0.5, 0.26], [0.63, 0.11], [0.82, 0.08], [0.96, 0.24], [0.92, 0.46], [0.76, 0.66],
    [0.5, 0.92], [0.24, 0.66], [0.08, 0.46], [0.04, 0.24], [0.18, 0.08], [0.37, 0.11],
  ],
} satisfies Record<string, readonly Punto[]>;
export type Forma = keyof typeof FORMAS;
const LISTA_FORMAS = Object.keys(FORMAS) as Forma[];

// ───────────────────────── Lógica pura ─────────────────────────

export interface Partida {
  forma: Forma;
  /** Puntos del dibujo en el orden del juego: el primero es el «1». */
  puntos: Punto[];
}

/**
 * Sorteo completo de una partida: dibujo, punto de arranque y sentido (así el «1» no está
 * siempre en el mismo sitio). Consume el azar siempre en el mismo orden.
 */
export function prepararPartida(azar: FuenteAzar): Partida {
  const forma = elegir(azar, LISTA_FORMAS);
  const base: readonly Punto[] = FORMAS[forma];
  const n = base.length;
  const inicio = entero(azar, 0, n - 1);
  const sentido = azar() < 0.5 ? 1 : -1;
  const puntos = base.map((_, k) => base[(((inicio + sentido * k) % n) + n) % n] as Punto);
  return { forma, puntos };
}

export type Veredicto = 'acierto' | 'completa' | 'fallo';

/** Juzga el toque del punto `i` cuando ya hay `conectados` puntos unidos de `total`. */
export function comprobarToque(conectados: number, i: number, total: number): Veredicto {
  if (!Number.isInteger(i) || i !== conectados || conectados >= total) return 'fallo';
  return i === total - 1 ? 'completa' : 'acierto';
}

/** Flechas: el resaltado recorre los puntos en orden numérico, dando la vuelta al final. */
export function moverFoco(indice: number, tecla: string, total: number): number {
  const n = Math.max(1, Math.floor(total));
  const i = acotar(Math.floor(indice) || 0, 0, n - 1);
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return (i + 1) % n;
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return (i - 1 + n) % n;
  return i;
}

// ───────────────────────── Composición ─────────────────────────

export interface Pt {
  x: number;
  y: number;
}

export interface Composicion {
  ancho: number;
  alto: number;
  /** Lado menor del lienzo: mide todo lo demás. */
  lado: number;
  /** Puntos del dibujo en px CSS, en orden de juego. */
  puntos: Pt[];
  /** Centro del número de cada punto, por fuera del contorno cuando se puede. */
  numeros: Pt[];
  /** Mina de lápiz (y punto entintado algo mayor). */
  radioPunto: number;
  /** Anillo de lápiz alrededor de cada punto. */
  radioAnillo: number;
  /** Radio de toque alrededor del punto y de su número (gana el más cercano). */
  radioToque: number;
  tamNumero: number;
  grosor: number;
}

/** Radio aproximado del número (como círculo) para separarlo de líneas, puntos y otros números. */
const radioNumero = (num: number, tam: number): number => tam * (num >= 10 ? 0.55 : 0.38);

function distSegmento(c: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? acotar(((c.x - a.x) * dx + (c.y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(c.x - a.x - t * dx, c.y - a.y - t * dy);
}

/** ¿(x, y) cae dentro del contorno cerrado? (par-impar) */
function dentroDe(pol: readonly Pt[], x: number, y: number): boolean {
  let dentro = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const a = pol[i] as Pt;
    const b = pol[j] as Pt;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/**
 * Sitio de cada número: de 16 direcciones alrededor del punto, la de más holgura respecto a las
 * líneas del dibujo, los otros puntos, los números ya puestos y el borde. Por fuera del contorno
 * siempre que quepa sin tocar nada.
 */
function colocarNumeros(puntos: readonly Pt[], tam: number, anillo: number, ancho: number, alto: number): Pt[] {
  const n = puntos.length;
  const numeros: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = puntos[i] as Pt;
    const r = radioNumero(i + 1, tam);
    // Hueco para el anillo de foco (anillo + 5) sin que pise el número.
    const d = anillo + 6 + r;
    let mejor: Pt = { x: p.x, y: p.y - d };
    let clave = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU - Math.PI / 2;
      const c = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
      let holgura = Math.min(c.x - r, ancho - r - c.x, c.y - r, alto - r - c.y);
      for (let j = 0; j < n; j++) {
        const q = puntos[j] as Pt;
        holgura = Math.min(holgura, distSegmento(c, q, puntos[(j + 1) % n] as Pt) - r);
        if (j !== i) holgura = Math.min(holgura, Math.hypot(c.x - q.x, c.y - q.y) - r - anillo);
      }
      for (let j = 0; j < i; j++) {
        const o = numeros[j] as Pt;
        holgura = Math.min(holgura, Math.hypot(c.x - o.x, c.y - o.y) - r - radioNumero(j + 1, tam));
      }
      const v = holgura + (holgura >= 0 && !dentroDe(puntos, c.x, c.y) ? 1e4 : 0);
      if (v > clave) {
        clave = v;
        mejor = c;
      }
    }
    numeros.push(mejor);
  }
  return numeros;
}

/**
 * Encaja el dibujo (sin deformarlo) en el lienzo, con margen para los números. En vertical (3:4)
 * los dibujos altos aprovechan el alto. Con el margen acotado, la escala nunca baja de ~0.8 del
 * lado menor: la distancia mínima entre puntos (≥ 0.12 de la caja) queda por encima del 9 %.
 */
export function componer(anchoCss: number, altoCss: number, unidad: readonly Punto[]): Composicion {
  const ancho = Number.isFinite(anchoCss) && anchoCss > 0 ? anchoCss : 320;
  const alto = Number.isFinite(altoCss) && altoCss > 0 ? altoCss : 400;
  const lado = Math.min(ancho, alto);
  const m = acotar(lado * 0.09, 26, 46);
  const us = unidad.map((p) => p[0]);
  const vs = unidad.map((p) => p[1]);
  const u0 = Math.min(...us);
  const v0 = Math.min(...vs);
  const bw = Math.max(1e-3, Math.max(...us) - u0);
  const bh = Math.max(1e-3, Math.max(...vs) - v0);
  const escala = Math.max(1, Math.min((ancho - 2 * m) / bw, (alto - 2 * m) / bh));
  const ox = (ancho - bw * escala) / 2 - u0 * escala;
  const oy = (alto - bh * escala) / 2 - v0 * escala;
  const puntos = unidad.map(([u, v]) => ({ x: ox + u * escala, y: oy + v * escala }));
  const radioPunto = acotar(lado * 0.011, 3.5, 5.5);
  const radioAnillo = radioPunto * 1.9;
  const tamNumero = acotar(lado * 0.05, 15, 22);
  return {
    ancho,
    alto,
    lado,
    puntos,
    numeros: colocarNumeros(puntos, tamNumero, radioAnillo, ancho, alto),
    radioPunto,
    radioAnillo,
    radioToque: acotar(lado * 0.07, 22, 36),
    tamNumero,
    grosor: acotar(lado * 0.011, 3, 5),
  };
}

/** Punto bajo (x, y): el más cercano, contando su número, dentro del radio de toque; o -1. */
export function puntoEn(comp: Composicion, x: number, y: number): number {
  let mejor = -1;
  let dm = comp.radioToque;
  for (let i = 0; i < comp.puntos.length; i++) {
    const p = comp.puntos[i] as Pt;
    const q = comp.numeros[i] ?? p;
    const d = Math.min(Math.hypot(x - p.x, y - p.y), Math.hypot(x - q.x, y - q.y));
    if (d <= dm) {
      dm = d;
      mejor = i;
    }
  }
  return mejor;
}

// ───────────────────────── Dibujo ─────────────────────────

type Fase = 'jugando' | 'victoria' | 'tiempo';

/** Plancha del dibujo: plano de proceso y, en las sobreimpresiones (naranja, verde), su trama. */
function plancha(ctx: CanvasRenderingContext2D, tema: TemaLienzo, forma: Forma): { fondo: string; trama: string | CanvasPattern | null } {
  const p = tema.paleta;
  const cian = p[0] ?? '#1ba3dc';
  const amarillo = p[1] ?? '#f5d223';
  const rojo = p[2] ?? tema.acento;
  switch (forma) {
    case 'estrella':
      return { fondo: amarillo, trama: null };
    case 'campana':
      return { fondo: amarillo, trama: tramaPuntos(ctx, rojo, 6, 0.62) };
    case 'regalo':
      return { fondo: cian, trama: null };
    case 'arbol':
      return { fondo: amarillo, trama: tramaPuntos(ctx, cian, 6, 0.62) };
    default:
      return { fondo: rojo, trama: null };
  }
}

/** Estallido «¡TIEMPO!» en el centro, dimensionado para que quepa el texto. */
function pintarTiempo(ctx: CanvasRenderingContext2D, tema: TemaLienzo, comp: Composicion, edad: number, reducido: boolean): void {
  const s = comp.lado;
  const cx = comp.ancho / 2;
  const cy = comp.alto / 2;
  const texto = '¡TIEMPO!';
  let tam = acotar(s * 0.11, 22, 50);
  ctx.save();
  ctx.font = fuente(400, tam, tema.fuenteTitulo);
  const tw = ctx.measureText(texto).width;
  ctx.restore();
  // El texto cabe en el óvalo interior del estallido (≈ 0.6 del radio).
  let radio = Math.max(s * 0.2, tw / 1.7 / 0.6);
  const tope = s * 0.46;
  if (radio > tope) {
    tam *= tope / radio;
    radio = tope;
  }
  const aspecto = acotar((tam * 0.8 * 0.95) / 0.6 / radio, 0.55, 1);
  const k = reducido ? 1 : 0.55 + 0.45 * salidaExpo(acotar(edad / 0.18, 0, 1));
  estallido(ctx, tema, cx, cy, radio * k, {
    puntas: 16,
    relleno: tema.superficie,
    trama: tramaPuntos(ctx, tema.paleta[0] ?? '#1ba3dc', 6, 0.5),
    aspecto,
    giro: -0.03,
    semilla: 53,
    registro: { dx: 3, dy: 3 },
  });
  rotulo(ctx, tema, texto, cx, cy, tam * k, { giro: -0.05, semilla: 3 });
}

// ───────────────────────── Montaje ─────────────────────────

export function montarPuntos(contexto: ContextoReto): RetoMontado {
  const { lienzo, tema, cronometro } = contexto;
  const partida = prepararPartida(contexto.azar);
  const n = partida.puntos.length;
  const reducido = movimientoReducido();
  /** Con movimiento reducido las pinceladas salen enteras de golpe. */
  const trazo = reducido ? 0 : TRAZO;

  let fase: Fase = 'jugando';
  /** Segundos desde el montaje. */
  let reloj = 0;
  /** Segundos desde que terminó la partida. */
  let edadFinal = 0;
  /** Puntos ya unidos: el siguiente que toca es el de índice `conectados`. */
  let conectados = 0;
  /** Instante en que se unió cada punto (arranca su pincelada). */
  const unido = Array.from({ length: n }, () => Number.POSITIVE_INFINITY);
  /** Último punto equivocado, para su temblor. */
  let error: { i: number; desde: number } | null = null;
  /** Hay un aviso en la instrucción que conviene borrar con el siguiente acierto. */
  let avisando = false;
  let selloSonado = false;
  let bajoPuntero = -1;
  let tipoPuntero = 'mouse';
  let foco = 0;
  let focoVisible = false;
  let cursor = '';
  let cronoEnMarcha = false;
  let terminado = false;
  let destruido = false;
  let listo = false;
  let comp = componer(320, 400, partida.puntos);

  const superficie = prepararSuperficie(lienzo, (s) => {
    comp = componer(s.ancho, s.alto, partida.puntos);
    if (listo && !destruido) pintar();
  });

  /** Avance (0–1) de una pincelada que empezó en `desde`. */
  const avance = (desde: number): number => (trazo > 0 ? salidaExpo(acotar((reloj - desde) / trazo, 0, 1)) : 1);

  function pintar(): void {
    const ctx = superficie.ctx;
    const P = comp.puntos;
    pintarPapel(ctx, tema, comp.ancho, comp.alto);

    // La plancha entra cuando ya está cerrado el contorno: tras la última pincelada y la de cierre.
    const sello = fase === 'victoria' ? acotar((edadFinal - 2 * trazo) / SELLO, 0, 1) : 0;
    if (sello > 0) {
      const pl = plancha(ctx, tema, partida.forma);
      const silueta = new Path2D();
      P.forEach((p, i) => (i === 0 ? silueta.moveTo(p.x, p.y) : silueta.lineTo(p.x, p.y)));
      silueta.closePath();
      const reg = reducido ? 2 : mezclar(REGISTRO_SELLO, 2, salidaExpo(sello));
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      if (reducido) ctx.globalAlpha = sello; // sin movimiento, la plancha solo funde
      ctx.translate(reg, reg);
      ctx.fillStyle = pl.fondo;
      ctx.fill(silueta);
      if (pl.trama) {
        // la trama es otra plancha: su propio desajuste
        ctx.translate(-reg * 1.5, 0);
        ctx.fillStyle = pl.trama;
        ctx.fill(silueta);
      }
      ctx.restore();
    }

    for (let i = 1; i < conectados; i++) {
      const a = P[i - 1] as Pt;
      const b = P[i] as Pt;
      pincelada(ctx, tema, a.x, a.y, b.x, b.y, { grosor: comp.grosor, semilla: 31 + i, progreso: avance(unido[i] ?? 0) });
    }
    if (fase === 'victoria') {
      const a = P[n - 1] as Pt;
      const b = P[0] as Pt;
      pincelada(ctx, tema, a.x, a.y, b.x, b.y, { grosor: comp.grosor, semilla: 31 + n, progreso: avance(reloj - edadFinal + trazo) });
    }

    const lapiz = colorLapiz(tema);
    const temblor = error && reloj - error.desde < TEMBLOR ? error : null;
    const edadTemblor = temblor ? reloj - temblor.desde : 0;
    // Al imprimirse el dibujo los números se retiran: queda el dibujo limpio.
    const alfaNumeros = 1 - sello;
    ctx.save();
    ctx.font = fuente(400, comp.tamNumero, tema.fuenteTexto);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const p = P[i] as Pt;
      const q = comp.numeros[i] ?? p;
      const entintado = i < conectados;
      const mal = temblor?.i === i;
      const dx = mal && !reducido ? Math.sin(edadTemblor * TAU * 7) * acotar(comp.lado * 0.012, 3, 6) * (1 - edadTemblor / TEMBLOR) : 0;
      if (entintado) {
        // Ya impreso: tinta maciza, sin lápiz.
        ctx.fillStyle = tema.tinta;
        ctx.beginPath();
        ctx.arc(p.x, p.y, comp.radioPunto * 1.15, 0, TAU);
        ctx.fill();
      } else {
        const pasa = fase === 'jugando' && bajoPuntero === i;
        ctx.strokeStyle = mal ? tema.error : pasa ? LAPIZ_APRETADO : lapiz;
        ctx.lineWidth = pasa ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(p.x + dx, p.y, comp.radioAnillo, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = mal ? tema.error : LAPIZ_APRETADO;
        ctx.beginPath();
        ctx.arc(p.x + dx, p.y, comp.radioPunto * 0.75, 0, TAU);
        ctx.fill();
      }
      if (alfaNumeros > 0) {
        const texto = String(i + 1);
        ctx.globalAlpha = alfaNumeros;
        // Halo de papel: el número se lee aunque una línea pase cerca.
        ctx.strokeStyle = tema.fondo;
        ctx.lineWidth = 4;
        ctx.strokeText(texto, q.x + dx, q.y);
        ctx.fillStyle = entintado ? tema.tinta : mal ? tema.error : LAPIZ_APRETADO;
        ctx.fillText(texto, q.x + dx, q.y);
        ctx.globalAlpha = 1;
      }
    }
    if (fase === 'jugando' && focoVisible) {
      const p = P[foco] as Pt;
      ctx.strokeStyle = tema.tinta;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, comp.radioAnillo + 3.5, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    if (fase === 'tiempo') pintarTiempo(ctx, tema, comp, edadFinal, reducido);
  }

  function actualizarCursor(): void {
    const c = fase === 'jugando' && bajoPuntero >= conectados ? 'pointer' : 'default';
    if (c !== cursor) {
      cursor = c;
      lienzo.style.cursor = c;
    }
  }

  function pararCronometro(): void {
    if (!cronoEnMarcha) return;
    cronoEnMarcha = false;
    cronometro.detener();
  }

  function cambiarFase(nueva: Fase): void {
    fase = nueva;
    edadFinal = 0;
    actualizarCursor();
  }

  function tocar(i: number): void {
    if (destruido || fase !== 'jugando' || i < 0 || i >= n) return;
    foco = i;
    // Mientras se juega, el cronómetro solo está parado antes del primer toque.
    if (!cronoEnMarcha) {
      cronoEnMarcha = true;
      cronometro.iniciar(FICHA.segundos, () => {
        cronoEnMarcha = false;
        if (destruido || terminado || fase !== 'jugando') return;
        cambiarFase('tiempo');
      });
    }
    // Un punto ya entintado no es un fallo: es un toque de más.
    if (i < conectados) return;
    const veredicto = comprobarToque(conectados, i, n);
    if (veredicto === 'fallo') {
      error = { i, desde: reloj };
      avisando = true;
      contexto.anunciar(`Ese no: busca el ${conectados + 1}`);
      return;
    }
    unido[i] = reloj;
    conectados++;
    sonar('clavija');
    if (veredicto === 'completa') {
      pararCronometro();
      cambiarFase('victoria');
      contexto.anunciar('¡Dibujo completo!');
      return;
    }
    if (avisando) {
      avisando = false;
      contexto.anunciar('');
    }
    actualizarCursor();
  }

  function terminar(resultado: ResultadoReto): void {
    if (terminado || destruido) return;
    terminado = true;
    // El último cuadro queda pintado; no hace falta seguir animando.
    animacion.detener();
    contexto.alTerminar(resultado);
  }

  function avanzar(dt: number): void {
    reloj += dt;
    if (fase !== 'jugando') edadFinal += dt;
    if (fase === 'victoria' && !selloSonado && edadFinal >= 2 * trazo) {
      selloSonado = true;
      sonar('sello');
    }
    if (fase === 'victoria' && edadFinal >= ESPERA_VICTORIA) terminar({ superado: true });
    else if (fase === 'tiempo' && edadFinal >= ESPERA_TIEMPO) terminar({ superado: false, motivo: 'tiempo' });
  }

  // Escuchas propias (tipo de puntero, salida del lienzo, foco); se registran antes que las de
  // escucharPuntero para conocer el tipo de puntero al procesar cada evento.
  const extras = new AbortController();
  const senal = { signal: extras.signal };
  const anotarTipo = (e: PointerEvent): void => {
    tipoPuntero = e.pointerType || 'mouse';
  };
  lienzo.addEventListener('pointerdown', anotarTipo, senal);
  lienzo.addEventListener('pointermove', anotarTipo, senal);
  lienzo.addEventListener('pointerleave', () => {
    bajoPuntero = -1;
    actualizarCursor();
  }, senal);
  lienzo.addEventListener('blur', () => {
    focoVisible = false;
  }, senal);

  // Se une al pulsar (no al soltar): en un juego contra reloj el toque tiene que responder ya.
  const puntero = escucharPuntero(lienzo, {
    abajo(p) {
      if (destruido) return;
      focoVisible = false;
      tocar(puntoEn(comp, p.x, p.y));
    },
    mover(p) {
      if (destruido) return;
      bajoPuntero = tipoPuntero === 'mouse' ? puntoEn(comp, p.x, p.y) : -1;
      actualizarCursor();
    },
    cancelar() {
      bajoPuntero = -1;
      actualizarCursor();
    },
  });

  const teclado = escucharTeclado(lienzo, (e) => {
    if (destruido || e.altKey || e.ctrlKey || e.metaKey) return false;
    const tecla = e.key;
    const flecha = tecla === 'ArrowLeft' || tecla === 'ArrowRight' || tecla === 'ArrowUp' || tecla === 'ArrowDown';
    const accion = tecla === 'Enter' || tecla === ' ' || tecla === 'Spacebar';
    if (!flecha && !accion) return false;
    // Fuera de la partida la tecla se consume (sin desplazar la página) pero no hace nada.
    if (fase !== 'jugando') return true;
    if (flecha) {
      if (focoVisible) foco = moverFoco(foco, tecla, n);
      focoVisible = true;
      return true;
    }
    if (e.repeat) return true;
    if (!focoVisible) {
      focoVisible = true; // el primer Enter solo enseña dónde está el resaltado
    } else {
      tocar(foco);
    }
    return true;
  });

  avisando = true;
  contexto.anunciar('Empieza por el 1');
  actualizarCursor();
  listo = true;
  pintar(); // precalienta papel y tramas antes del primer cuadro

  const animacion = bucle((dt) => {
    if (destruido) return;
    avanzar(dt);
    if (destruido) return; // alTerminar pudo desmontarnos
    pintar();
  });

  return {
    destruir() {
      if (destruido) return;
      destruido = true;
      animacion.detener();
      puntero.liberar();
      teclado.liberar();
      extras.abort();
      superficie.liberar();
      pararCronometro();
      lienzo.style.cursor = '';
    },
  };
}
