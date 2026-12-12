/**
 * Ruleta del reto: rueda SVG de un gajo por tipo de reto; el sorteo va aparte y la rueda solo lo muestra.
 */
import type { TipoReto } from '../lib/retos/sorteo';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const SVG = 'http://www.w3.org/2000/svg';
const RADIO = 100;
const DURACION_MS = 3800;
const ORDEN: readonly TipoReto[] = ['matematicas', 'cultura', 'memoria', 'criptico', 'deslizante', 'parejas', 'puntos'];
/** Grados de cada gajo: la rueda se reparte entre todos los tipos de reto. */
const GAJO = 360 / ORDEN.length;

const ROTULOS: Record<TipoReto, string> = {
  matematicas: 'Cuentas',
  cultura: 'Cultura',
  memoria: 'Memoria',
  criptico: 'Críptico',
  deslizante: 'La tira',
  parejas: 'Parejas',
  puntos: 'Puntos',
};

const ROTULOS_SELLO: Record<TipoReto, string> = {
  matematicas: 'Matemáticas',
  cultura: 'Cultura general',
  memoria: 'Memoria de viñetas',
  criptico: 'Críptico del día',
  deslizante: 'La tira desordenada',
  parejas: 'Parejas',
  puntos: 'Une los puntos',
};

/** Trama de tinta a 45° sobre amarillo: las seis planchas y sobreimpresiones ya están usadas. */
const TRAMA_PUNTOS = 'ruleta-trama-puntos';

const PLANCHA: Record<TipoReto, string> = {
  matematicas: 'var(--amarillo)',
  cultura: 'var(--naranja)',
  memoria: 'var(--cian)',
  criptico: 'var(--rojo)',
  deslizante: 'var(--verde)',
  parejas: 'var(--azul-noche)',
  puntos: `url(#${TRAMA_PUNTOS})`,
};

export interface OpcionesGiro {
  duracionMs?: number;
  vueltas?: number;
}

export interface Ruleta {
  preparar(): void;
  girarHasta(tipo: TipoReto, instantaneo: boolean, opciones?: OpcionesGiro): Promise<void>;
  rotuloDe(tipo: TipoReto): string;
  rotuloSelloDe(tipo: TipoReto): string;
  planchaDe(tipo: TipoReto): string;
  girando(): boolean;
  acelerarGiro(): void;
  detener(): void;
}

function indiceDe(tipo: TipoReto): number {
  return ORDEN.indexOf(tipo);
}

function destinoAngulo(actual: number, indice: number, azar: number, vueltas = 4): number {
  const centro = indice * GAJO + GAJO / 2;
  // Cae en cualquier punto del gajo salvo cerca de sus fronteras (9° de margen a cada lado).
  const desvio = (azar - 0.5) * (GAJO - 18);
  const objetivo = centro + desvio;
  let falta = (360 - ((actual + objetivo) % 360)) % 360;
  if (falta < 0) falta += 360;
  return actual + vueltas * 360 + falta;
}

function ease(t: number): number {
  return 1 - (1 - t) ** 3.4;
}

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function sector(inicio: number, fin: number): string {
  const a0 = ((inicio - 90) * Math.PI) / 180;
  const a1 = ((fin - 90) * Math.PI) / 180;
  const x0 = RADIO * Math.cos(a0);
  const y0 = RADIO * Math.sin(a0);
  const x1 = RADIO * Math.cos(a1);
  const y1 = RADIO * Math.sin(a1);
  const gran = fin - inicio > 180 ? 1 : 0;
  return `M 0 0 L ${x0} ${y0} A ${RADIO} ${RADIO} 0 ${gran} 1 ${x1} ${y1} Z`;
}

function simboloMatematicas(g: SVGGElement): void {
  const t = el('text', {
    x: '0',
    y: '8',
    'text-anchor': 'middle',
    'font-family': 'var(--f-rotulo)',
    'font-size': '32',
    fill: 'var(--tinta)',
  });
  t.textContent = '+';
  g.appendChild(t);
}

function simboloCultura(g: SVGGElement): void {
  const t = el('text', {
    x: '0',
    y: '10',
    'text-anchor': 'middle',
    'font-family': 'var(--f-rotulo)',
    'font-size': '36',
    fill: 'var(--tinta)',
  });
  t.textContent = '?';
  g.appendChild(t);
}

function simboloMemoria(g: SVGGElement): void {
  const s = 11;
  const o = s + 1; // la rejilla de 2×2 queda centrada en el origen
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const q = el('rect', {
        x: String(-o + c * (s + 2)),
        y: String(-o + r * (s + 2)),
        width: String(s),
        height: String(s),
        fill: r === 0 && c === 0 ? 'var(--tinta)' : 'none',
        stroke: 'var(--tinta)',
        'stroke-width': '2',
      });
      g.appendChild(q);
    }
  }
}

function simboloCriptico(g: SVGGElement): void {
  // Tres casillas de crucigrama (la del medio, con su letra) y la enumeración debajo.
  for (const x of [-14, -4.5, 5]) {
    g.appendChild(el('rect', { x: String(x), y: '-12', width: '9', height: '10', fill: x === -4.5 ? 'var(--amarillo)' : 'var(--papel-claro)', stroke: 'var(--tinta)', 'stroke-width': '1.6' }));
  }
  const letra = el('text', { x: '0', y: '-3.5', 'text-anchor': 'middle', 'font-family': 'var(--f-rotulo)', 'font-size': '8', fill: 'var(--tinta)' });
  letra.textContent = 'A';
  g.appendChild(letra);
  const enumeracion = el('text', { x: '0', y: '10', 'text-anchor': 'middle', 'font-family': 'var(--f-versal)', 'font-size': '10', fill: 'var(--tinta)' });
  enumeracion.textContent = '(3)';
  g.appendChild(enumeracion);
}

function simboloDeslizante(g: SVGGElement): void {
  // Tres viñetitas de una tira; la del medio, fuera de su sitio.
  const w = 9;
  const h = 13;
  const gap = 2;
  for (let i = 0; i < 3; i++) {
    const dy = i === 1 ? -5 : 0;
    const r = el('rect', {
      x: String(-w * 1.5 - gap + i * (w + gap)),
      y: String(-h / 2 + dy),
      width: String(w),
      height: String(h),
      fill: i === 1 ? 'var(--amarillo)' : 'var(--papel-claro)',
      stroke: 'var(--tinta)',
      'stroke-width': '2',
    });
    g.appendChild(r);
  }
}

function simboloParejas(g: SVGGElement): void {
  // Dos cartas iguales, una al lado de la otra, cada una con su estrellita.
  for (const x of [-11, 2]) {
    g.appendChild(
      el('rect', { x: String(x), y: '-8', width: '9', height: '13', fill: 'var(--papel-claro)', stroke: 'var(--tinta)', 'stroke-width': '2' }),
    );
    g.appendChild(
      el('polygon', {
        points: [0, -4.5, 1.2, -1.4, 4.4, -1.2, 1.9, 0.8, 2.8, 4, 0, 2.2, -2.8, 4, -1.9, 0.8, -4.4, -1.2, -1.2, -1.4]
          .map((v, i) => (i % 2 === 0 ? v + x + 4.5 : v - 1.5))
          .join(' '),
        fill: 'var(--amarillo)',
        stroke: 'var(--tinta)',
        'stroke-width': '1',
      }),
    );
  }
}

const SIMBOLO: Record<TipoReto, (g: SVGGElement) => void> = {
  matematicas: simboloMatematicas,
  cultura: simboloCultura,
  memoria: simboloMemoria,
  criptico: simboloCriptico,
  deslizante: simboloDeslizante,
  parejas: simboloParejas,
  puntos: simboloPuntos,
};

function simboloPuntos(g: SVGGElement): void {
  // Cuatro puntos numerados unidos por una línea de tinta; el último, ya en amarillo.
  const puntos: Array<[number, number]> = [[-12, 6], [-4, -8], [5, 2], [12, -9]];
  g.appendChild(
    el('polyline', { points: puntos.map(([x, y]) => `${x},${y}`).join(' '), fill: 'none', stroke: 'var(--tinta)', 'stroke-width': '2' }),
  );
  puntos.forEach(([x, y], i) => {
    const ultimo = i === puntos.length - 1;
    g.appendChild(
      el('circle', { cx: String(x), cy: String(y), r: '3.2', fill: ultimo ? 'var(--amarillo)' : 'var(--papel-claro)', stroke: 'var(--tinta)', 'stroke-width': '1.5' }),
    );
  });
}

/** La trama del gajo «puntos»: un <pattern> propio de la rueda. */
function definirTramaPuntos(svg: SVGSVGElement): void {
  const defs = el('defs');
  const patron = el('pattern', { id: TRAMA_PUNTOS, width: '6', height: '6', patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  patron.appendChild(el('rect', { width: '6', height: '6', fill: 'var(--amarillo)' }));
  patron.appendChild(el('circle', { cx: '3', cy: '3', r: '1.1', fill: 'var(--tinta)' }));
  defs.appendChild(patron);
  svg.appendChild(defs);
}

export function crearRuleta(raiz: HTMLElement): Ruleta {
  const svg = el('svg', {
    viewBox: '-112 -128 224 240',
    class: 'ruleta__svg',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  definirTramaPuntos(svg);

  const agujaG = el('g', { class: 'ruleta__aguja' });
  const yBase = -108;
  const sombra = el('polygon', {
    points: '-10,-118 10,-118 0,-98',
    fill: 'var(--rojo)',
    transform: 'translate(3 2)',
  });
  const aguja = el('polygon', { points: '-10,-118 10,-118 0,-98', fill: 'var(--tinta)' });
  agujaG.appendChild(sombra);
  agujaG.appendChild(aguja);

  const marco = el('circle', {
    cx: '0',
    cy: '0',
    r: String(RADIO + 6),
    fill: 'none',
    stroke: 'var(--tinta)',
    'stroke-width': '6',
    filter: 'url(#pulso-2)',
  });

  const cubo = el('circle', {
    cx: '0',
    cy: '0',
    r: '18',
    fill: 'var(--papel-claro)',
    stroke: 'var(--tinta)',
    'stroke-width': '3',
  });

  const grupoGira = el('g', { class: 'ruleta__gira' });

  ORDEN.forEach((tipo, i) => {
    const ini = i * GAJO;
    const fin = ini + GAJO;
    const gajo = el('g', { class: 'ruleta__gajo', 'data-tipo': tipo });
    const planchaG = el('g', { class: 'ruleta__gajo-plancha' });
    planchaG.appendChild(el('path', { class: 'ruleta__gajo-color', d: sector(ini, fin), fill: PLANCHA[tipo] }));
    gajo.appendChild(planchaG);
    gajo.appendChild(
      el('path', {
        class: 'ruleta__gajo-tinta',
        d: sector(ini, fin),
        fill: 'none',
        stroke: 'var(--tinta)',
        'stroke-width': '3',
      }),
    );

    const centro = ini + GAJO / 2;
    const rotuloG = el('g', { transform: `rotate(${centro})` });
    const rotulo = el('text', {
      x: '0',
      y: '-70',
      'text-anchor': 'middle',
      class: 'ruleta__rotulo',
      'font-family': 'var(--f-versal)',
      'font-size': '12',
      fill: 'var(--tinta)',
      'letter-spacing': '0.08em',
    });
    rotulo.textContent = ROTULOS[tipo].toUpperCase();
    rotuloG.appendChild(rotulo);
    gajo.appendChild(rotuloG);

    const simG = el('g', { transform: `rotate(${centro}) translate(0 -42)` });
    SIMBOLO[tipo](simG);
    gajo.appendChild(simG);

    grupoGira.appendChild(gajo);
  });

  for (let b = 0; b < 5; b++) {
    const ang = b * GAJO;
    const rad = ((ang - 90) * Math.PI) / 180;
    const cx = (RADIO - 4) * Math.cos(rad);
    const cy = (RADIO - 4) * Math.sin(rad);
    grupoGira.appendChild(
      el('circle', {
        cx: String(cx),
        cy: String(cy),
        r: '5',
        fill: 'var(--papel-claro)',
        stroke: 'var(--tinta)',
        'stroke-width': '2',
      }),
    );
  }

  svg.appendChild(grupoGira);
  svg.appendChild(marco);
  svg.appendChild(cubo);
  svg.appendChild(agujaG);
  raiz.replaceChildren(svg);

  let angulo = 0;
  let marcoAnim = 0;
  let resolver: (() => void) | null = null;
  let ultimaClavija = -1;
  let inclinacion = 0;
  let inclinacionFin = 0;
  let giroActivo = false;
  let giroT0 = 0;
  let giroA0 = 0;
  let giroA1 = 0;
  let giroDuracion = DURACION_MS;

  function aplicarAngulo(a: number): void {
    angulo = a;
    grupoGira.setAttribute('transform', `rotate(${a})`);
  }

  function quitarResaltado(): void {
    grupoGira.classList.remove('ruleta__gira--resuelta');
    ORDEN.forEach((tipo) => {
      grupoGira.querySelector(`[data-tipo="${tipo}"]`)?.classList.remove('ruleta__gajo--elegido');
    });
  }

  /** El gajo elegido queda impreso; los demás se apagan contra el papel (ver reto.css). */
  function resaltar(indice: number): void {
    sonar('sello');
    quitarResaltado();
    const tipo = ORDEN[indice];
    const gajo = grupoGira.querySelector(`[data-tipo="${tipo}"]`);
    if (gajo) {
      gajo.classList.add('ruleta__gajo--elegido');
      grupoGira.appendChild(gajo);
    }
    grupoGira.classList.add('ruleta__gira--resuelta');
    if (gajo && !movimientoReducido()) {
      gajo.classList.add('ruleta__gajo--cae');
      gajo.addEventListener(
        'animationend',
        () => gajo.classList.remove('ruleta__gajo--cae'),
        { once: true },
      );
    }
  }

  // En reposo la aguja señala el centro de un gajo, nunca una frontera.
  aplicarAngulo(-GAJO / 2);

  function resolverSiHay(): void {
    const r = resolver;
    resolver = null;
    cancelAnimationFrame(marcoAnim);
    marcoAnim = 0;
    r?.();
  }

  function acelerarGiro(): void {
    if (!giroActivo || !resolver) return;
    const now = performance.now();
    const t = Math.min(1, (now - giroT0) / giroDuracion);
    giroA0 = giroA0 + (giroA1 - giroA0) * ease(t);
    giroT0 = now;
    giroDuracion = 400;
  }

  return {
    rotuloDe(tipo: TipoReto): string {
      return ROTULOS[tipo];
    },

    rotuloSelloDe(tipo: TipoReto): string {
      return ROTULOS_SELLO[tipo];
    },

    planchaDe(tipo: TipoReto): string {
      return PLANCHA[tipo];
    },

    girando(): boolean {
      return giroActivo;
    },

    acelerarGiro,

    preparar(): void {
      quitarResaltado();
    },

    detener(): void {
      giroActivo = false;
      resolverSiHay();
    },

    girarHasta(tipo: TipoReto, instantaneo: boolean, opciones: OpcionesGiro = {}): Promise<void> {
      this.detener();
      const indice = indiceDe(tipo);
      const reducido = instantaneo || movimientoReducido();
      const vueltas = opciones.vueltas ?? 4;
      const duracionMs = opciones.duracionMs ?? DURACION_MS;

      if (reducido) {
        const fin = destinoAngulo(angulo, indice, 0.5, vueltas);
        aplicarAngulo(fin);
        resaltar(indice);
        inclinacion = 0;
        agujaG.setAttribute('transform', `rotate(${inclinacion} 0 ${yBase})`);
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        resolver = resolve;
        giroActivo = true;
        giroT0 = performance.now();
        giroA0 = angulo;
        giroA1 = destinoAngulo(angulo, indice, Math.random(), vueltas);
        giroDuracion = duracionMs;
        ultimaClavija = Math.floor((giroA0 % 360) / GAJO);

        const bucle = (now: number): void => {
          if (!resolver) return;
          const t = Math.min(1, (now - giroT0) / giroDuracion);
          const a = giroA0 + (giroA1 - giroA0) * ease(t);
          aplicarAngulo(a);

          const clavija = Math.floor((a % 360) / GAJO);
          if (clavija !== ultimaClavija) {
            ultimaClavija = clavija;
            inclinacionFin = now + 130;
            inclinacion = -13;
            sonar('clavija');
          }
          if (inclinacion !== 0) {
            const f = Math.max(0, 1 - (inclinacionFin - now) / 130);
            inclinacion = -13 * (1 - f);
            agujaG.setAttribute('transform', `rotate(${inclinacion} 0 ${yBase})`);
          }

          if (t >= 1) {
            aplicarAngulo(giroA1);
            resaltar(indice);
            inclinacion = 0;
            agujaG.setAttribute('transform', '');
            giroActivo = false;
            resolverSiHay();
            return;
          }
          marcoAnim = requestAnimationFrame(bucle);
        };
        marcoAnim = requestAnimationFrame(bucle);
      });
    },
  };
}