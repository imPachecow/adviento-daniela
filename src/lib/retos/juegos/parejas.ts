/**
 * Minijuego «Parejas».
 *
 * Doce viñetas boca abajo (papel con trama Ben-Day cian) esconden seis figuras, dos veces cada
 * una. Se destapan de dos en dos (puntero, o flechas y Enter/Espacio): si coinciden, la pareja
 * se imprime a color y se queda boca arriba; si no, se ven un momento y vuelven a taparse.
 * - El cronómetro de la página arranca con la primera carta destapada.
 * - Mientras hay dos cartas distintas a la vista, la entrada queda bloqueada.
 * Todo se temporiza con el dt acumulado del bucle: no hay setTimeout ni lecturas del reloj.
 */
import type { ContextoReto, FuenteAzar, ResultadoReto, RetoMontado, TemaLienzo } from '../../tipos';
import { barajar } from '../../azar';
import type { Rect } from '../lienzo';
import {
  acotar,
  bucle,
  dentro,
  entradaSalida,
  escucharPuntero,
  escucharTeclado,
  fuente,
  mezclar,
  movimientoReducido,
  prepararSuperficie,
  salidaExpo,
} from '../lienzo';
import type { Figura } from '../tinta';
import {
  FIGURAS,
  cartela,
  estallido,
  figura,
  lineasCineticas,
  pintarPapel,
  rotulo,
  tramaPuntos,
  vineta,
} from '../tinta';
import { sonar } from '../../../scripts/sonido';

/** Lo que la página muestra en la antesala del reto. */
export const FICHA: { nombre: string; segundos: number; regla: string } = {
  nombre: 'Parejas',
  segundos: 35,
  regla: 'Destapa las cartas de dos en dos y encuentra las 6 parejas.',
};

// ───────────────────────── Ritmo (segundos) ─────────────────────────

export const NUM_PAREJAS = 6;
export const NUM_CARTAS = NUM_PAREJAS * 2;
/** Volteo completo: la carta se estrecha hasta el canto y se abre por la otra cara. */
export const GIRO = 0.22;
/** Lo que se ven dos cartas distintas, contado desde que la segunda queda boca arriba. */
export const MOSTRAR_FALLO = 0.65;
/** Asiento de las planchas de una pareja: de fuera de registro al desajuste de la casa. */
const SELLO = 0.42;
/** Desplazamiento inicial (px) de las planchas al imprimirse una pareja. */
const REGISTRO_SELLO = 9;
const ESPERA_VICTORIA = 1.1;
const ESPERA_TIEMPO = 0.9;

// ───────────────────────── Lógica pura ─────────────────────────

export interface Partida {
  /** Figura de cada pareja. */
  figuras: Figura[];
  /** Pareja (0 … NUM_PAREJAS-1) de cada carta, en orden de lectura. */
  cartas: number[];
}

/** Sorteo completo de una partida. Consume el azar siempre en el mismo orden. */
export function prepararPartida(azar: FuenteAzar): Partida {
  const figuras = barajar(azar, FIGURAS).slice(0, NUM_PAREJAS);
  const pares: number[] = [];
  for (let p = 0; p < NUM_PAREJAS; p++) pares.push(p, p);
  return { figuras, cartas: barajar(azar, pares) };
}

/** ¿Las cartas `a` y `b` (distintas) esconden la misma figura? */
export function sonPareja(cartas: readonly number[], a: number, b: number): boolean {
  return a !== b && cartas[a] !== undefined && cartas[a] === cartas[b];
}

/** Mueve el resaltado por la rejilla de `columnas` con las flechas (sin dar la vuelta). */
export function moverFoco(indice: number, tecla: string, columnas: number, total = NUM_CARTAS): number {
  const i = acotar(Math.floor(indice) || 0, 0, total - 1);
  const col = i % columnas;
  switch (tecla) {
    case 'ArrowLeft':
      return col > 0 ? i - 1 : i;
    case 'ArrowRight':
      return col < columnas - 1 && i + 1 < total ? i + 1 : i;
    case 'ArrowUp':
      return i - columnas >= 0 ? i - columnas : i;
    case 'ArrowDown':
      return i + columnas < total ? i + columnas : i;
    default:
      return i;
  }
}

// ───────────────────────── Composición ─────────────────────────

export interface Composicion {
  ancho: number;
  alto: number;
  /** 4 en lienzo apaisado (4:3), 3 en lienzo vertical (3:4). */
  columnas: number;
  /** Rectángulo que ocupa la rejilla entera. */
  rejilla: Rect;
  /** Las doce cartas, en orden de lectura. */
  cartas: Rect[];
  /** Áreas de toque: la celda entera de cada carta (calles incluidas). */
  zonas: Rect[];
  /** Desplazamiento de la sombra impresa de las cartas alzadas. */
  sombra: number;
  /** Separación del marco de foco respecto a la carta. */
  foco: number;
}

/** Rejilla 4 × 3 si el lienzo es apaisado y 3 × 4 si es vertical: celdas cuadradas y centradas. */
export function componer(anchoCss: number, altoCss: number): Composicion {
  const ancho = Number.isFinite(anchoCss) && anchoCss > 0 ? anchoCss : 320;
  const alto = Number.isFinite(altoCss) && altoCss > 0 ? altoCss : 400;
  const columnas = ancho >= alto ? 4 : 3;
  const filas = NUM_CARTAS / columnas;
  const m = acotar(Math.min(ancho, alto) * 0.03, 8, 16);
  const celda = Math.max(24, Math.min((ancho - 2 * m) / columnas, (alto - 2 * m) / filas));
  const rejilla: Rect = {
    x: (ancho - celda * columnas) / 2,
    y: (alto - celda * filas) / 2,
    w: celda * columnas,
    h: celda * filas,
  };
  // La calle deja sitio a las esquinas que se pasan (~4 px), a la sombra y al marco de foco.
  const calle = acotar(celda * 0.12, 10, 20);
  const lado = celda - calle;
  const cartas: Rect[] = [];
  const zonas: Rect[] = [];
  for (let i = 0; i < NUM_CARTAS; i++) {
    const zona = { x: rejilla.x + (i % columnas) * celda, y: rejilla.y + Math.floor(i / columnas) * celda, w: celda, h: celda };
    zonas.push(zona);
    cartas.push({ x: zona.x + calle / 2, y: zona.y + calle / 2, w: lado, h: lado });
  }
  return {
    ancho,
    alto,
    columnas,
    rejilla,
    cartas,
    zonas,
    sombra: acotar(lado * 0.035, 3, 6),
    foco: acotar(calle * 0.4, 4, 8),
  };
}

/** Carta bajo el punto (x, y), o -1. */
export function cartaEn(comp: Composicion, x: number, y: number): number {
  for (let i = 0; i < comp.zonas.length; i++) if (dentro(comp.zonas[i] as Rect, x, y)) return i;
  return -1;
}

// ───────────────────────── Dibujo ─────────────────────────

type Fase = 'jugando' | 'victoria' | 'tiempo';

interface Plancha {
  fondo: string;
  trama: string | CanvasPattern | null;
  /** Color de la figura (plano, fuera de registro). */
  figura: string;
}

/** Impresión de cada pareja: tres planchas planas y tres sobreimpresiones (naranja, verde, azul noche). */
function plancha(ctx: CanvasRenderingContext2D, tema: TemaLienzo, par: number): Plancha {
  const p = tema.paleta;
  const cian = p[0] ?? '#1ba3dc';
  const amarillo = p[1] ?? '#f5d223';
  const rojo = p[2] ?? tema.acento;
  switch (par) {
    case 0:
      return { fondo: cian, trama: null, figura: amarillo };
    case 1:
      return { fondo: amarillo, trama: null, figura: rojo };
    case 2:
      return { fondo: rojo, trama: null, figura: amarillo };
    case 3:
      return { fondo: amarillo, trama: tramaPuntos(ctx, rojo, 6, 0.62), figura: cian };
    case 4:
      return { fondo: amarillo, trama: tramaPuntos(ctx, cian, 6, 0.62), figura: rojo };
    default:
      return { fondo: cian, trama: tramaPuntos(ctx, tema.tinta, 6, 0.42), figura: amarillo };
  }
}

interface VistaCarta {
  /** Escala horizontal del volteo (1 de frente, 0 de canto). */
  escala: number;
  /** Cara que se ve ahora mismo (true: la figura). */
  cara: boolean;
  /** Pareja ya impresa a color. */
  impresa: boolean;
  /** Segundos desde que empezó a imprimirse. */
  edadSello: number;
  /** Aún no está impresa: lleva sombra de pieza levantada. */
  alzada: boolean;
  hover: boolean;
  pulsada: boolean;
}

/** Rectángulo de una carta ya desplazado por su estado (alzada, hundida) y su sombra. */
function rectVisible(comp: Composicion, i: number, v: VistaCarta): { r: Rect; sombra: { dx: number; dy: number } | null } {
  const r0 = comp.cartas[i] as Rect;
  if (!v.alzada) return { r: r0, sombra: null };
  const sb = comp.sombra;
  let d = 0;
  let s = sb;
  if (v.pulsada) {
    d = sb * 0.75;
    s = sb * 0.25;
  } else if (v.hover) {
    d = -1.5;
    s = sb + 1.5;
  }
  return { r: { x: r0.x + d, y: r0.y + d, w: r0.w, h: r0.h }, sombra: { dx: s, dy: s } };
}

function pintarCarta(
  ctx: CanvasRenderingContext2D,
  tema: TemaLienzo,
  comp: Composicion,
  partida: Partida,
  i: number,
  v: VistaCarta,
): void {
  if (v.escala < 0.02) return; // de canto no se ve
  const { r, sombra } = rectVisible(comp, i, v);
  const semilla = 11 + i * 3;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  // Golpe de imprenta: la pareja entra algo grande y se asienta.
  const golpe = v.impresa ? 1 + 0.05 * (1 - salidaExpo(acotar(v.edadSello / 0.22, 0, 1))) : 1;
  ctx.save();
  // El volteo estrecha la carta entera sobre su eje vertical: trazo y trama incluidos, como el papel.
  ctx.translate(cx, cy);
  ctx.scale(v.escala * golpe, golpe);
  ctx.translate(-cx, -cy);
  if (!v.cara) {
    vineta(ctx, tema, r, { trama: tramaPuntos(ctx, tema.paleta[0] ?? '#1ba3dc', 6, 0.5), semilla, sombra });
  } else {
    const par = partida.cartas[i] ?? 0;
    const pl = plancha(ctx, tema, par);
    if (v.impresa) {
      const reg = mezclar(REGISTRO_SELLO, 2, salidaExpo(acotar(v.edadSello / SELLO, 0, 1)));
      vineta(ctx, tema, r, { relleno: pl.fondo, trama: pl.trama, registro: { dx: reg, dy: reg }, semilla, sombra });
    } else {
      vineta(ctx, tema, r, { semilla, sombra });
    }
    // Misma semilla para las dos cartas de la pareja: el mismo dibujo, trazo a trazo.
    figura(ctx, tema, partida.figuras[par] ?? 'estrella', cx, cy, r.w * 0.62, { color: pl.figura, semilla: 2 + par });
  }
  ctx.restore();
}

/** Estallido con onomatopeya en el centro de la rejilla, dimensionado para que quepa el texto. */
function pintarOnomatopeya(
  ctx: CanvasRenderingContext2D,
  tema: TemaLienzo,
  comp: Composicion,
  fase: 'victoria' | 'tiempo',
  edad: number,
  reducido: boolean,
): void {
  const R = comp.rejilla;
  const s = Math.min(R.w, R.h);
  const cx = R.x + R.w / 2;
  const cy = R.y + R.h / 2;
  const cian = tema.paleta[0] ?? '#1ba3dc';
  const amarillo = tema.paleta[1] ?? '#f5d223';
  const texto = fase === 'victoria' ? '¡BIEN!' : '¡TIEMPO!';

  let tam = acotar(s * 0.11, 22, 50);
  ctx.save();
  ctx.font = fuente(400, tam, tema.fuenteTitulo);
  const tw = ctx.measureText(texto).width;
  ctx.restore();
  // El texto cabe en el óvalo interior del estallido (≈ 0.6 del radio).
  let radio = Math.max(s * 0.17, tw / 1.7 / 0.6);
  const tope = s * 0.44;
  if (radio > tope) {
    tam *= tope / radio;
    radio = tope;
  }
  const aspecto = acotar((tam * 0.8 * 0.95) / 0.6 / radio, 0.55, 1);
  const k = reducido ? 1 : 0.55 + 0.45 * salidaExpo(acotar(edad / 0.18, 0, 1));

  if (fase === 'victoria') {
    if (!reducido) lineasCineticas(ctx, tema, cx, cy, radio * k * 1.02, radio * k * 1.3, 26, 7);
    estallido(ctx, tema, cx, cy, radio * k, { puntas: 14, relleno: amarillo, aspecto, giro: -0.05, semilla: 51, registro: { dx: 3, dy: 3 } });
    rotulo(ctx, tema, texto, cx, cy, tam * k, { giro: -0.06, semilla: 1 });
  } else {
    estallido(ctx, tema, cx, cy, radio * k, {
      puntas: 16,
      relleno: tema.superficie,
      trama: tramaPuntos(ctx, cian, 6, 0.5),
      aspecto,
      giro: -0.03,
      semilla: 53,
      registro: { dx: 3, dy: 3 },
    });
    rotulo(ctx, tema, texto, cx, cy, tam * k, { giro: -0.05, semilla: 3 });
  }
}

// ───────────────────────── Montaje ─────────────────────────

export function montarParejas(contexto: ContextoReto): RetoMontado {
  const { lienzo, tema, cronometro } = contexto;
  const partida = prepararPartida(contexto.azar);
  const reducido = movimientoReducido();
  /** Con movimiento reducido el volteo es instantáneo. */
  const giro = reducido ? 0 : GIRO;

  let fase: Fase = 'jugando';
  /** Segundos desde el montaje. */
  let reloj = 0;
  /** Segundos desde que terminó la partida. */
  let edadFinal = 0;
  /** Boca arriba (destapada o emparejada); el dibujo la alcanza con el volteo. */
  const arriba = Array.from({ length: NUM_CARTAS }, () => false);
  const emparejada = Array.from({ length: NUM_CARTAS }, () => false);
  /** Instante en que empezó el último volteo de cada carta. */
  const volteo = Array.from({ length: NUM_CARTAS }, () => Number.NEGATIVE_INFINITY);
  /** Instante en que la pareja empieza a imprimirse (cuando la segunda ya está de frente). */
  const sello = Array.from({ length: NUM_CARTAS }, () => Number.POSITIVE_INFINITY);
  /** Carta destapada que espera compañera, o -1. */
  let abierta = -1;
  /** Dos cartas distintas a la vista: se tapan al llegar a `hasta`. Bloquea la entrada. */
  let fallo: { a: number; b: number; hasta: number } | null = null;
  let parejas = 0;
  /** Carta bajo el puntero (aunque no se pueda destapar). */
  let bajoPuntero = -1;
  let pulsada = -1;
  let punteroPulsado: number | null = null;
  let tipoPuntero = 'mouse';
  let foco = 0;
  let focoVisible = false;
  let cursor = '';
  let cronoEnMarcha = false;
  let terminado = false;
  let destruido = false;
  let listo = false;
  let comp = componer(320, 400);

  const superficie = prepararSuperficie(lienzo, (s) => {
    comp = componer(s.ancho, s.alto);
    if (listo && !destruido) pintar();
  });

  const volteando = (i: number): boolean => reloj < (volteo[i] ?? Number.NEGATIVE_INFINITY) + giro;

  /** ¿Se puede destapar la carta `i` ahora mismo? */
  function destapable(i: number): boolean {
    return fase === 'jugando' && fallo === null && i >= 0 && i < NUM_CARTAS && !arriba[i] && !volteando(i);
  }

  function vistaCarta(i: number): VistaCarta {
    const u = giro > 0 ? acotar((reloj - (volteo[i] ?? Number.NEGATIVE_INFINITY)) / giro, 0, 1) : 1;
    const e = entradaSalida(u);
    const destino = arriba[i] === true;
    const inicioSello = sello[i] ?? Number.POSITIVE_INFINITY;
    const impresa = emparejada[i] === true && reloj >= inicioSello;
    const activa = destapable(i);
    return {
      escala: Math.abs(1 - 2 * e),
      // Media vuelta enseña aún la cara de antes; la otra media, la nueva.
      cara: e < 0.5 ? !destino : destino,
      impresa,
      edadSello: reducido ? SELLO : reloj - inicioSello,
      alzada: !impresa,
      hover: activa && bajoPuntero === i && (pulsada < 0 || pulsada === i),
      pulsada: activa && pulsada === i && bajoPuntero === i,
    };
  }

  function pintar(): void {
    const ctx = superficie.ctx;
    pintarPapel(ctx, tema, comp.ancho, comp.alto);
    for (let i = 0; i < NUM_CARTAS; i++) pintarCarta(ctx, tema, comp, partida, i, vistaCarta(i));
    if (fase === 'jugando' && focoVisible) {
      const { r } = rectVisible(comp, foco, vistaCarta(foco));
      const f = comp.foco;
      cartela(ctx, tema, { x: r.x - f, y: r.y - f, w: r.w + 2 * f, h: r.h + 2 * f }, { relleno: null, grosor: 4.5, semilla: 77 });
    }
    if (fase !== 'jugando') {
      // La onomatopeya de victoria espera a que la última carta quede de frente.
      const edad = edadFinal - (fase === 'victoria' ? giro : 0);
      if (edad >= 0) pintarOnomatopeya(ctx, tema, comp, fase, edad, reducido);
    }
  }

  function actualizarCursor(): void {
    const c = bajoPuntero >= 0 && destapable(bajoPuntero) ? 'pointer' : 'default';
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
    pulsada = -1;
    punteroPulsado = null;
    actualizarCursor();
  }

  function voltear(i: number): void {
    arriba[i] = !arriba[i];
    volteo[i] = reloj;
    sonar('papel');
  }

  function destapar(i: number): void {
    if (destruido || !destapable(i)) return;
    foco = i;
    // Mientras se juega, el cronómetro solo está parado antes de la primera carta.
    if (!cronoEnMarcha) {
      cronoEnMarcha = true;
      cronometro.iniciar(FICHA.segundos, () => {
        cronoEnMarcha = false;
        if (destruido || terminado || fase !== 'jugando') return;
        cambiarFase('tiempo');
      });
    }
    voltear(i);
    if (abierta < 0) {
      abierta = i;
      return;
    }
    const otra = abierta;
    abierta = -1;
    if (!sonPareja(partida.cartas, otra, i)) {
      fallo = { a: otra, b: i, hasta: reloj + giro + MOSTRAR_FALLO };
      actualizarCursor();
      return;
    }
    sonar('sello');
    emparejada[otra] = true;
    emparejada[i] = true;
    sello[otra] = reloj + giro;
    sello[i] = reloj + giro;
    parejas++;
    if (parejas === NUM_PAREJAS) {
      pararCronometro();
      cambiarFase('victoria');
      contexto.anunciar('¡Todas las parejas!');
    } else {
      contexto.anunciar(`¡Pareja! Quedan ${NUM_PAREJAS - parejas}`);
      actualizarCursor();
    }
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
    if (fallo && fase === 'jugando' && reloj >= fallo.hasta) {
      voltear(fallo.a);
      voltear(fallo.b);
      fallo = null;
      actualizarCursor();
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
    if (punteroPulsado !== null) return;
    bajoPuntero = -1;
    actualizarCursor();
  }, senal);
  lienzo.addEventListener('blur', () => {
    focoVisible = false;
  }, senal);

  const puntero = escucharPuntero(lienzo, {
    abajo(p) {
      if (destruido) return;
      focoVisible = false;
      bajoPuntero = cartaEn(comp, p.x, p.y);
      // Se admite pulsar durante el bloqueo: si al soltar ya pasó, la carta se destapa.
      if (fase === 'jugando' && punteroPulsado === null && bajoPuntero >= 0) {
        pulsada = bajoPuntero;
        punteroPulsado = p.id;
      }
      actualizarCursor();
    },
    mover(p) {
      if (destruido) return;
      bajoPuntero = cartaEn(comp, p.x, p.y);
      actualizarCursor();
    },
    arriba(p) {
      if (destruido) return;
      bajoPuntero = cartaEn(comp, p.x, p.y);
      if (punteroPulsado === p.id) {
        const era = pulsada;
        pulsada = -1;
        punteroPulsado = null;
        if (era >= 0 && era === bajoPuntero) destapar(era);
      }
      if (tipoPuntero !== 'mouse') bajoPuntero = -1;
      actualizarCursor();
    },
    cancelar() {
      pulsada = -1;
      punteroPulsado = null;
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
      if (focoVisible) foco = moverFoco(foco, tecla, comp.columnas);
      focoVisible = true;
      return true;
    }
    if (e.repeat) return true;
    if (!focoVisible) {
      focoVisible = true; // el primer Enter solo enseña dónde está el resaltado
    } else {
      destapar(foco);
    }
    return true;
  });

  contexto.anunciar('Destapa dos cartas');
  actualizarCursor();
  listo = true;
  pintar(); // precalienta tramas y papel antes del primer cuadro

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
