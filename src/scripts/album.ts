/**
 * Álbum de estampillas: cada día abierto deja una estampilla con su dibujo.
 */
import { leerProgreso } from '../lib/progreso';
import { HITOS, type IdHito } from '../data/secretos';
import {
  CATALOGO_INSIGNIAS,
  calcularRacha,
  insigniasConseguidas,
  insigniasNuevas,
  leerLogros,
  marcarInsigniasEstampadas,
  type IdInsignia,
} from '../lib/logros';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const TOTAL = 24;
const DURACION = 220;
const ESCALON = 30;
const INSIGNIA_MS = 420;
const LLAMAS_MAX = 7;
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Tinta y glifo del sello de cada secreto en el álbum. */
const SELLO_SECRETO: Record<IdHito, { plancha: 'cian' | 'amarillo' | 'rojo'; glifo: string; giro: number }> = {
  evolucion: { plancha: 'rojo', glifo: '+7', giro: -5 },
  deseo: { plancha: 'amarillo', glifo: '11:11', giro: 4 },
  abrazo: { plancha: 'rojo', glifo: 'corazon', giro: -3 },
  medianoche: { plancha: 'cian', glifo: 'luna', giro: 6 },
  estrella: { plancha: 'amarillo', glifo: 'estrella', giro: -6 },
  'siete-meses': { plancha: 'cian', glifo: '29·XII', giro: 3 },
  'bola-nieve': { plancha: 'cian', glifo: 'copo', giro: -4 },
  guirnalda: { plancha: 'amarillo', glifo: '20', giro: 5 },
  muerdago: { plancha: 'rojo', glifo: '10·2', giro: -6 },
  trineo: { plancha: 'rojo', glifo: '12:27', giro: 3 },
  'caja-musica': { plancha: 'cian', glifo: 'nota', giro: -3 },
  esfera: { plancha: 'rojo', glifo: 'esfera', giro: 6 },
  media: { plancha: 'amarillo', glifo: 'media', giro: -5 },
  chocolate: { plancha: 'amarillo', glifo: 'taza', giro: 4 },
};

/** Glifos dibujados de los secretos (en un cuadro de ±12 alrededor del centro del sello). */
const GLIFOS_TRAZADOS: Record<string, string> = {
  copo: 'M0,-11V11M-9.5,-5.5 9.5,5.5M-9.5,5.5 9.5,-5.5M-3,-9 0,-6 3,-9M-3,9 0,6 3,9M-9,-2 -5,-3 -7,-7M9,2 5,3 7,7M9,-2 5,-3 7,-7M-9,2 -5,3 -7,7',
  nota: 'M-4,7 A4,3.2 0 1 1 -4.01,7ZM0,7V-10L9,-7V-3L0,-6',
  esfera: 'M0,-6 A8.5,8.5 0 1 1 -0.01,-6ZM-2.5,-6V-9H2.5V-6M0,-9V-11M-8,2Q0,5 8,2',
  media: 'M-6,-11H4V1L9,5Q11,10 5,10L-2,7Q-6,5 -6,1ZM-6,-7H4',
  taza: 'M-9,-3H6V6Q6,10 2,10H-5Q-9,10 -9,6ZM6,-1Q11,-1 11,3Q11,6 6,6M-5,-11Q-3,-8 -5,-6M0,-11Q2,-8 0,-6',
};

const PLANCHA_INSIGNIA: Record<IdInsignia, 'cian' | 'amarillo' | 'rojo'> = {
  primera: 'amarillo',
  racha3: 'rojo',
  racha7: 'cian',
  adelantada: 'rojo',
  serie5: 'amarillo',
  coleccionista: 'cian',
  album: 'rojo',
};

/** Desfase de registro por insignia (~2 px en viewBox 80). */
const FUERA_INSIGNIA: Record<IdInsignia, { x: number; y: number }> = {
  primera: { x: 2, y: -2 },
  racha3: { x: -2, y: 2 },
  racha7: { x: 2, y: 2 },
  adelantada: { x: -2, y: -2 },
  serie5: { x: 2, y: -2 },
  coleccionista: { x: -2, y: 2 },
  album: { x: 2, y: 2 },
};

const GIRO_INSIGNIA: Record<IdInsignia, number> = {
  primera: -6,
  racha3: 4,
  racha7: -4,
  adelantada: 5,
  serie5: -3,
  coleccionista: 6,
  album: -5,
};

/** Texto corto en el anillo del sello (versalitas). */
const ROTULO_INSIGNIA: Record<IdInsignia, string> = {
  primera: 'primera carta',
  racha3: '3 días seguidos',
  racha7: 'una semana',
  adelantada: 'adelantada',
  serie5: 'serie de 5',
  coleccionista: 'coleccionista',
  album: 'álbum completo',
};

function elSvg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function iconoInsignia(id: IdInsignia): SVGGElement {
  const g = elSvg('g', { class: 'album__insignia-icono' });
  g.setAttribute('transform', 'translate(40 40) scale(0.82)');
  switch (id) {
    case 'primera': {
      const cuerpo = elSvg('path', {
        d: 'M-9,5 V-2 H9 V5',
        class: 'album__insignia-trazo album__insignia-vacio',
      });
      const solapa = elSvg('path', {
        d: 'M-9,-2 L0,-6.5 L9,-2',
        class: 'album__insignia-trazo album__insignia-vacio',
      });
      const solapaRell = elSvg('path', {
        d: 'M-9,-2 L0,-6.5 L9,-2 L0,-1 Z',
        class: 'album__insignia-trazo album__insignia-relleno-fino',
      });
      g.append(cuerpo, solapaRell, solapa);
      break;
    }
    case 'racha3': {
      for (const x of [-9, 0, 9]) {
        const llama = elSvg('path', {
          d: `M${x},8 C${x - 3},2 ${x - 4},-2 ${x},-9 C${x + 4},-2 ${x + 3},2 ${x},8 Z`,
          class: 'album__insignia-trazo',
        });
        g.appendChild(llama);
      }
      break;
    }
    case 'racha7': {
      const marco = elSvg('rect', { x: '-14', y: '-10', width: '28', height: '20', class: 'album__insignia-trazo' });
      g.appendChild(marco);
      for (let i = 0; i < 7; i++) {
        const celda = elSvg('rect', {
          x: String(-12 + i * 4),
          y: '-6',
          width: '3',
          height: '5',
          class: 'album__insignia-trazo album__insignia-relleno',
        });
        g.appendChild(celda);
      }
      break;
    }
    case 'adelantada': {
      const disco = elSvg('circle', { r: '9', class: 'album__insignia-trazo album__insignia-vacio' });
      const manecilla = elSvg('path', { d: 'M0,0 L0,-5 M0,0 L5,2', class: 'album__insignia-trazo' });
      const flecha = elSvg('path', { d: 'M6,-8 L10,-4 L7,-4 L7,0', class: 'album__insignia-trazo' });
      g.append(disco, manecilla, flecha);
      break;
    }
    case 'serie5': {
      for (let i = 0; i < 5; i++) {
        const estrella = elSvg('path', {
          d: 'M0,-3 L0.9,0.2 L4,0.6 L1.6,2.3 L2.4,5.5 L0,4 L-2.4,5.5 L-1.6,2.3 L-4,0.6 L-0.9,0.2 Z',
          class: 'album__insignia-trazo album__insignia-relleno',
          transform: `translate(${-16 + i * 8} 0) scale(0.85)`,
        });
        g.appendChild(estrella);
      }
      break;
    }
    case 'coleccionista': {
      const cuerpo = elSvg('path', {
        d: 'M-11,8 L-11,-2 Q-11,-8 -6,-8 L6,-8 Q11,-8 11,-2 L11,8 Z',
        class: 'album__insignia-trazo album__insignia-relleno',
      });
      const dientes = elSvg('path', {
        d: 'M-11,-2 L-8,-6 L-5,-2 L-2,-6 L1,-2 L4,-6 L7,-2 L11,-2',
        class: 'album__insignia-trazo album__insignia-vacio',
      });
      g.append(cuerpo, dientes);
      break;
    }
    case 'album': {
      const izq = elSvg('path', { d: 'M-2,8 L-12,6 L-12,-8 L-2,-6 Z', class: 'album__insignia-trazo album__insignia-relleno' });
      const der = elSvg('path', { d: 'M2,8 L12,6 L12,-8 L2,-6 Z', class: 'album__insignia-trazo album__insignia-relleno' });
      const lomo = elSvg('line', { x1: '0', y1: '-6', x2: '0', y2: '8', class: 'album__insignia-trazo' });
      g.append(izq, der, lomo);
      break;
    }
    default:
      break;
  }
  return g;
}

function selloInsignia(id: IdInsignia, conseguida: boolean): SVGSVGElement {
  const svg = elSvg('svg', {
    class: `album__insignia-svg${conseguida ? '' : ' album__insignia-svg--boceto'}`,
    viewBox: '0 0 80 80',
    role: 'img',
    'aria-hidden': 'true',
  });
  const defs = elSvg('defs');
  const pathId = `album-insignia-aro-${id}`;
  const aro = elSvg('path', {
    id: pathId,
    d: 'M 40,8 A 32,32 0 1,1 39.95,8',
    fill: 'none',
  });
  defs.appendChild(aro);
  svg.appendChild(defs);

  if (conseguida) {
    const { x, y } = FUERA_INSIGNIA[id];
    const plancha = PLANCHA_INSIGNIA[id];
    const tinta = elSvg('circle', {
      cx: String(40 + x),
      cy: String(40 + y),
      r: '19',
      class: `album__insignia-tinta album__insignia-tinta--${plancha}`,
    });
    svg.appendChild(tinta);
  }

  const fuera = elSvg('circle', { cx: '40', cy: '40', r: '31', class: 'album__insignia-aro album__insignia-aro--fuera' });
  const dentro = elSvg('circle', { cx: '40', cy: '40', r: '27', class: 'album__insignia-aro album__insignia-aro--dentro' });
  svg.append(fuera, dentro);

  const texto = elSvg('text', { class: 'album__insignia-arotext' });
  const textPath = elSvg('textPath', {
    href: `#${pathId}`,
    'startOffset': '50%',
    'text-anchor': 'middle',
  });
  textPath.textContent = ROTULO_INSIGNIA[id];
  texto.appendChild(textPath);
  svg.appendChild(texto);

  svg.appendChild(iconoInsignia(id));
  return svg;
}

function selloSecreto(id: IdHito, conseguido: boolean, nombre: string): SVGSVGElement {
  const { plancha, glifo } = SELLO_SECRETO[id];
  const svg = elSvg('svg', {
    class: `album__insignia-svg${conseguido ? '' : ' album__insignia-svg--boceto'}`,
    viewBox: '0 0 80 80',
    'aria-hidden': 'true',
  });
  const defs = elSvg('defs');
  const pathId = `album-secreto-aro-${id}`;
  defs.appendChild(elSvg('path', { id: pathId, d: 'M 40,8 A 32,32 0 1,1 39.95,8', fill: 'none' }));
  svg.appendChild(defs);
  if (conseguido) {
    svg.appendChild(elSvg('circle', { cx: '42', cy: '41', r: '19', class: `album__insignia-tinta album__insignia-tinta--${plancha}` }));
  }
  svg.append(
    elSvg('circle', { cx: '40', cy: '40', r: '31', class: 'album__insignia-aro album__insignia-aro--fuera' }),
    elSvg('circle', { cx: '40', cy: '40', r: '27', class: 'album__insignia-aro album__insignia-aro--dentro' }),
  );
  const aro = elSvg('text', { class: 'album__insignia-arotext' });
  const camino = elSvg('textPath', { href: `#${pathId}`, startOffset: '50%', 'text-anchor': 'middle' });
  camino.textContent = conseguido ? nombre.toLowerCase() : 'secreto';
  aro.appendChild(camino);
  svg.appendChild(aro);

  const centro = elSvg('g', { class: 'album__secreto-glifo', transform: 'translate(40 40)' });
  if (!conseguido) {
    const t = elSvg('text', { 'text-anchor': 'middle', y: '8' });
    t.textContent = '?';
    centro.appendChild(t);
  } else if (glifo === 'corazon') {
    centro.appendChild(
      elSvg('path', { d: 'M0,9 C-13,0 -10.5,-10.5 0,-4.2 C10.5,-10.5 13,0 0,9 Z', class: 'album__insignia-trazo album__insignia-relleno' }),
    );
  } else if (glifo === 'luna') {
    centro.appendChild(elSvg('path', { d: 'M3,-11 A11,11 0 1 0 9,7 A9,9 0 1 1 3,-11 Z', class: 'album__insignia-trazo album__insignia-relleno' }));
  } else if (glifo === 'estrella') {
    centro.appendChild(
      elSvg('path', {
        d: 'M0,-11 L3.2,-3.4 L11,-3 L5,2.2 L6.8,10 L0,5.8 L-6.8,10 L-5,2.2 L-11,-3 L-3.2,-3.4 Z',
        class: 'album__insignia-trazo album__insignia-relleno',
      }),
    );
  } else if (GLIFOS_TRAZADOS[glifo]) {
    centro.appendChild(elSvg('path', { d: GLIFOS_TRAZADOS[glifo], class: 'album__insignia-trazo album__insignia-glifo-linea' }));
  } else {
    const t = elSvg('text', { 'text-anchor': 'middle', y: glifo.length > 2 ? '5' : '7' });
    if (glifo.length > 2) t.setAttribute('class', 'album__secreto-glifo--chico');
    t.textContent = glifo;
    centro.appendChild(t);
  }
  svg.appendChild(centro);
  return svg;
}

function rotacion(dia: number): number {
  return ((dia * 5 + 1) % 5) - 2;
}

function clonarLamina(vineta: HTMLElement): HTMLElement | null {
  const lamina = vineta.querySelector('.vineta__lamina');
  if (!lamina) return null;
  const copia = lamina.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
  copia
    .querySelectorAll('.vineta__lapiz, .vineta__boceto, .vineta__vistazo, .vineta__rayos, .vineta__estallido, .vineta__bocadillo')
    .forEach((n) => n.remove());
  for (const svg of copia.querySelectorAll('.garabato svg')) {
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }
  return copia;
}

function diasAbiertos(): Set<number> {
  const dias = new Set(leerProgreso().abiertos);
  if (import.meta.env.DEV) {
    for (const parte of new URLSearchParams(location.search).get('leidas')?.split(',') ?? []) {
      const [a, b] = parte.split('-').map((x) => Number(x.trim()));
      if (!Number.isInteger(a)) continue;
      const fin = Number.isInteger(b) ? b! : a!;
      for (let n = Math.max(1, a!); n <= Math.min(TOTAL, fin); n++) dias.add(n);
    }
  }
  return dias;
}

export function iniciarAlbum(): void {
  const dialogo = document.querySelector<HTMLDialogElement>('[data-album]');
  if (!dialogo) return;

  const rejilla = dialogo.querySelector<HTMLElement>('[data-album-rejilla]');
  const cuenta = dialogo.querySelector<HTMLElement>('[data-album-cuenta]');
  const completo = dialogo.querySelector<HTMLElement>('[data-album-completo]');
  const cerrar = dialogo.querySelector<HTMLButtonElement>('[data-album-cerrar]');
  const titulo = dialogo.querySelector<HTMLElement>('#album-titulo');
  const rachaBloque = dialogo.querySelector<HTMLElement>('[data-album-racha]');
  const rachaDias = dialogo.querySelector<HTMLElement>('[data-album-racha-dias]');
  const rachaLlamas = dialogo.querySelector<HTMLElement>('[data-album-racha-llamas]');
  const listaInsignias = dialogo.querySelector<HTMLElement>('[data-album-insignias]');
  const cartelaInsignia = dialogo.querySelector<HTMLElement>('[data-album-insignia-cartela]');
  const cartelaNombre = dialogo.querySelector<HTMLElement>('[data-album-insignia-cartela-nombre]');
  const cartelaComo = dialogo.querySelector<HTMLElement>('[data-album-insignia-cartela-como]');
  if (!rejilla || !cuenta || !completo || !cerrar || !titulo || !rachaBloque || !rachaDias || !rachaLlamas || !listaInsignias || !cartelaInsignia || !cartelaNombre || !cartelaComo) return;

  const dlg = dialogo;
  const grid = rejilla;
  const cuentaEl = cuenta;
  const completoEl = completo;
  const tituloEl = titulo;
  const rachaEl = rachaBloque;
  const rachaDiasEl = rachaDias;
  const rachaLlamasEl = rachaLlamas;
  const insigniasListaEl = listaInsignias;
  const insigniaCartelaEl = cartelaInsignia;
  const insigniaCartelaNombreEl = cartelaNombre;
  const insigniaCartelaComoEl = cartelaComo;
  const secretosEl = dialogo.querySelector<HTMLElement>('[data-album-secretos]');
  const secretosCuentaEl = dialogo.querySelector<HTMLElement>('[data-album-secretos-cuenta]');
  const secretosListaEl = dialogo.querySelector<HTMLElement>('[data-album-secretos-lista]');
  const secretoCartelaEl = dialogo.querySelector<HTMLElement>('[data-album-secreto-cartela]');
  const secretoNombreEl = dialogo.querySelector<HTMLElement>('[data-album-secreto-nombre]');
  const secretoTextoEl = dialogo.querySelector<HTMLElement>('[data-album-secreto-texto]');
  const secretoAbrirEl = dialogo.querySelector<HTMLButtonElement>('[data-album-secreto-abrir]');
  let secretoActivo: IdHito | null = null;

  let botonAbrir: HTMLButtonElement | null = null;
  let origen: HTMLElement | null = null;
  let cerrarSinFoco = false;
  let insigniaActiva: IdInsignia | null = null;

  document.querySelectorAll<HTMLButtonElement>('[data-album-abrir]').forEach((b) => {
    botonAbrir = b;
  });

  document.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-album-abrir]');
    if (!btn) return;
    botonAbrir = btn;
    abrir(btn);
  });

  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    cerrarAlbum();
  });
  cerrar.addEventListener('click', () => cerrarAlbum());

  function svgLlama(): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'album__llama');
    svg.setAttribute('viewBox', '0 0 12 18');
    svg.setAttribute('width', '12');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M6 0C4 4 1 5 1 9c0 3 2 6 5 8 3-2 5-5 5-8 0-4-3-5-5-9zm0 16c-1.5-1-2.5-2.5-2.5-4.5C3.5 10 4.5 8 6 6c1.5 2 2.5 4 2.5 5.5S7.5 15 6 16z',
    );
    path.setAttribute('fill', 'currentColor');
    svg.appendChild(path);
    return svg;
  }

  function pintarRacha(): void {
    const logros = leerLogros();
    const racha = calcularRacha(logros.fechasActivas);
    if (racha < 1) {
      rachaEl.hidden = true;
      return;
    }
    rachaEl.hidden = false;
    const texto = racha === 1 ? '1 día seguido' : `${racha} días seguidos`;
    rachaDiasEl.textContent = texto;
    rachaLlamasEl.replaceChildren();
    const n = Math.min(LLAMAS_MAX, racha);
    for (let i = 0; i < n; i++) rachaLlamasEl.appendChild(svgLlama());
  }

  function ocultarCartelaInsignia(): void {
    insigniaActiva = null;
    insigniaCartelaEl.hidden = true;
    insigniasListaEl.querySelectorAll<HTMLButtonElement>('.album__insignia').forEach((b) => {
      b.setAttribute('aria-pressed', 'false');
    });
  }

  function crearInsignia(id: IdInsignia, conseguida: boolean, info: (typeof CATALOGO_INSIGNIAS)[number]): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'album__insignia-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `album__insignia${conseguida ? '' : ' album__insignia--boceto'}`;
    btn.dataset.insigniaId = id;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${info.nombre}. Toca para saber cómo se gana.`);

    const sello = document.createElement('span');
    sello.className = 'album__insignia-sello';
    sello.style.setProperty('--giro-insignia', `${GIRO_INSIGNIA[id]}deg`);
    sello.appendChild(selloInsignia(id, conseguida));

    btn.appendChild(sello);
    btn.addEventListener('click', () => {
      if (insigniaActiva === id) {
        ocultarCartelaInsignia();
        return;
      }
      insigniaActiva = id;
      insigniasListaEl.querySelectorAll<HTMLButtonElement>('.album__insignia').forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.insigniaId === id ? 'true' : 'false');
      });
      insigniaCartelaNombreEl.textContent = info.nombre;
      insigniaCartelaComoEl.textContent = info.como;
      insigniaCartelaEl.hidden = false;
    });
    li.appendChild(btn);
    return li;
  }

  function pintarInsignias(cantidadAbiertos: number): HTMLButtonElement[] {
    insigniasListaEl.replaceChildren();
    ocultarCartelaInsignia();
    const logros = leerLogros();
    const conseguidas = insigniasConseguidas(logros, cantidadAbiertos);
    const botones: HTMLButtonElement[] = [];
    for (const info of CATALOGO_INSIGNIAS) {
      const li = crearInsignia(info.id, conseguidas.has(info.id), info);
      const btn = li.querySelector<HTMLButtonElement>('.album__insignia')!;
      botones.push(btn);
      insigniasListaEl.appendChild(li);
    }
    return botones;
  }

  function estamparInsigniasNuevas(cantidadAbiertos: number, botones: Map<IdInsignia, HTMLButtonElement>): void {
    const logros = leerLogros();
    const nuevas = insigniasNuevas(logros, cantidadAbiertos);
    if (nuevas.length === 0) return;
    const reducido = movimientoReducido();
    if (!reducido) sonar('sello');
    let i = 0;
    const paso = (): void => {
      if (i >= nuevas.length) {
        marcarInsigniasEstampadas(nuevas);
        return;
      }
      const id = nuevas[i]!;
      const btn = botones.get(id);
      const sello = btn?.querySelector<HTMLElement>('.album__insignia-sello');
      if (sello && !reducido) {
        sello.classList.add('album__insignia-sello--estampa');
        void sello.addEventListener(
          'animationend',
          () => {
            sello.classList.remove('album__insignia-sello--estampa');
          },
          { once: true },
        );
      }
      i++;
      setTimeout(paso, reducido ? 0 : INSIGNIA_MS + 40);
    };
    paso();
  }

  function ocultarCartelaSecreto(): void {
    secretoActivo = null;
    if (secretoCartelaEl) secretoCartelaEl.hidden = true;
    secretosListaEl?.querySelectorAll<HTMLButtonElement>('.album__insignia').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  /** Sección «Secretos de imprenta»: solo existe a partir del primer secreto. */
  function pintarSecretos(): void {
    if (!secretosEl || !secretosListaEl || !secretosCuentaEl || !secretoCartelaEl || !secretoNombreEl || !secretoTextoEl) return;
    const lista = secretosListaEl;
    const cartelaSecreto = secretoCartelaEl;
    const nombreSecreto = secretoNombreEl;
    const textoSecreto = secretoTextoEl;
    const hitos = new Set(leerProgreso().hitos);
    const encontrados = HITOS.filter((h) => hitos.has(h.id)).length;
    secretosEl.hidden = encontrados === 0;
    lista.replaceChildren();
    ocultarCartelaSecreto();
    if (encontrados === 0) return;
    secretosCuentaEl.textContent = `${encontrados} de ${HITOS.length} descubiertos`;
    for (const info of HITOS) {
      const conseguido = hitos.has(info.id);
      const li = document.createElement('li');
      li.className = 'album__insignia-item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `album__insignia${conseguido ? '' : ' album__insignia--boceto'}`;
      btn.dataset.secretoId = info.id;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', conseguido ? `${info.nombre}. Toca para recordarlo.` : 'Secreto sin descubrir. Toca para una pista.');
      const sello = document.createElement('span');
      sello.className = 'album__insignia-sello';
      sello.style.setProperty('--giro-insignia', `${SELLO_SECRETO[info.id].giro}deg`);
      sello.appendChild(selloSecreto(info.id, conseguido, info.nombre));
      btn.appendChild(sello);
      btn.addEventListener('click', () => {
        if (secretoActivo === info.id) {
          ocultarCartelaSecreto();
          return;
        }
        secretoActivo = info.id;
        lista.querySelectorAll<HTMLButtonElement>('.album__insignia').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.secretoId === info.id ? 'true' : 'false');
        });
        nombreSecreto.textContent = conseguido ? info.nombre : 'Sin descubrir';
        textoSecreto.textContent = conseguido ? info.premio : info.pista;
        if (secretoAbrirEl) {
          // Un regalo ya encontrado se vuelve a abrir desde aquí (lo abre plana.ts).
          secretoAbrirEl.hidden = !conseguido || info.id === 'evolucion';
          secretoAbrirEl.textContent = info.id === 'siete-meses' ? 'Abrir la cápsula' : 'Abrir el regalo';
          secretoAbrirEl.onclick = () => {
            cerrarSinFoco = true;
            cerrarAlbum();
            document.dispatchEvent(new CustomEvent('regalo-secreto', { detail: { id: info.id, desdeAlbum: true } }));
          };
        }
        cartelaSecreto.hidden = false;
      });
      li.appendChild(btn);
      lista.appendChild(li);
    }
  }

  function crearHueco(dia: number): HTMLElement {
    const celda = document.createElement('div');
    celda.className = 'album__celda album__celda--hueco';
    celda.setAttribute('aria-hidden', 'true');
    const marco = document.createElement('span');
    marco.className = 'album__hueco-marco';
    marco.setAttribute('aria-hidden', 'true');
    const num = document.createElement('span');
    num.className = 'album__numeral album__numeral--boceto';
    num.textContent = String(dia);
    celda.append(marco, num);
    return celda;
  }

  function crearEstampilla(dia: number): HTMLButtonElement {
    const giro = rotacion(dia);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'album__estampilla';
    btn.dataset.dia = String(dia);
    btn.setAttribute('aria-label', `Día ${dia}, abrir carta`);

    const cuerpo = document.createElement('span');
    cuerpo.className = 'album__estampilla-cuerpo';
    cuerpo.style.setProperty('--giro', `${giro}deg`);

    const ventana = document.createElement('span');
    ventana.className = 'album__estampilla-ventana';

    const arte = document.createElement('span');
    arte.className = 'album__estampilla-arte';
    arte.dataset.estado = 'leida';

    const vineta = document.querySelector<HTMLElement>(`button.vineta[data-dia="${dia}"]`);
    if (vineta) {
      const estilo = vineta.getAttribute('style');
      if (estilo) arte.setAttribute('style', estilo);
      if (vineta.dataset.estado) arte.dataset.estado = vineta.dataset.estado;
      const lamina = clonarLamina(vineta);
      if (lamina) arte.appendChild(lamina);
    }

    ventana.appendChild(arte);

    const num = document.createElement('span');
    num.className = 'album__numeral';
    num.textContent = String(dia);

    cuerpo.append(ventana, num);
    btn.appendChild(cuerpo);

    btn.addEventListener('click', () => {
      cerrarSinFoco = true;
      cerrarAlbum();
      document.querySelector<HTMLButtonElement>(`button.vineta[data-dia="${dia}"]`)?.click();
    });
    return btn;
  }

  function construirRejilla(reducido: boolean): HTMLButtonElement[] {
    grid.replaceChildren();
    const abiertos = diasAbiertos();
    const estampillas: HTMLButtonElement[] = [];

    for (let dia = 1; dia <= TOTAL; dia++) {
      if (abiertos.has(dia)) {
        const est = crearEstampilla(dia);
        const cuerpo = est.querySelector<HTMLElement>('.album__estampilla-cuerpo');
        if (!reducido && cuerpo) {
          cuerpo.style.opacity = '0';
          cuerpo.style.transform = 'scale(0.6) rotate(8deg)';
        }
        estampillas.push(est);
        grid.appendChild(est);
      } else {
        grid.appendChild(crearHueco(dia));
      }
    }

    const n = [...abiertos].filter((d) => d >= 1 && d <= TOTAL).length;
    cuentaEl.textContent = `${n} de ${TOTAL} estampillas`;
    completoEl.hidden = n < TOTAL;
    return estampillas;
  }

  function animarEstampillas(estampillas: HTMLButtonElement[]): void {
    if (estampillas.length === 0) return;
    sonar('sello');
    for (let i = 0; i < estampillas.length; i++) {
      const cuerpo = estampillas[i]!.querySelector<HTMLElement>('.album__estampilla-cuerpo');
      if (!cuerpo) continue;
      const giro = cuerpo.style.getPropertyValue('--giro') || '0deg';
      if (typeof cuerpo.animate !== 'function') {
        cuerpo.style.opacity = '1';
        cuerpo.style.transform = `rotate(${giro})`;
        continue;
      }
      const anim = cuerpo.animate(
        [
          { opacity: 0, transform: 'scale(0.6) rotate(8deg)' },
          { opacity: 1, transform: `scale(1) rotate(${giro})` },
        ],
        { duration: DURACION, easing: SALIDA, fill: 'forwards', delay: i * ESCALON },
      );
      void anim.finished.then(() => {
        cuerpo.style.opacity = '1';
        cuerpo.style.transform = `rotate(${giro})`;
      });
    }
  }

  function abrir(desde: HTMLElement): void {
    origen = desde;
    const reducido = movimientoReducido();
    const abiertos = diasAbiertos();
    const n = [...abiertos].filter((d) => d >= 1 && d <= TOTAL).length;
    const estampillas = construirRejilla(reducido);
    pintarRacha();
    const insigniaBtns = pintarInsignias(n);
    pintarSecretos();
    const porId = new Map(insigniaBtns.map((b) => [b.dataset.insigniaId as IdInsignia, b]));
    dlg.showModal();
    tituloEl.focus({ preventScroll: true });
    if (!reducido) animarEstampillas(estampillas);
    else if (estampillas.length > 0) sonar('sello');
    estamparInsigniasNuevas(n, porId);
  }

  dlg.addEventListener('close', () => {
    ocultarCartelaInsignia();
    ocultarCartelaSecreto();
    grid.replaceChildren();
    const btn = cerrarSinFoco ? null : (origen ?? botonAbrir);
    cerrarSinFoco = false;
    origen = null;
    if (!btn) return;
    btn.focus({ preventScroll: true });
  });

  function cerrarAlbum(): void {
    if (!dlg.open) return;
    dlg.close();
  }
}