/**
 * Cómo se desbloquea la cápsula del tiempo: la viñeta 29 (edición extraordinaria)
 * se golpea muchas veces. A partir del tercer golpe se agrieta; con el último
 * revienta en pedazos, de dentro sale la cápsula, que crece en el centro de la
 * pantalla y vuela a su sitio en la cabecera. Al final, en la viñeta 29 se dibuja
 * a lápiz lo que guarda dentro (otra cosa, no la cápsula): sigue retenida.
 *
 * plana.ts le pasa cada toque a `golpear`; si devuelve true, el toque es suyo
 * (no se muestra la cartela).
 */
import { GOLPES_CAPSULA } from '../data/secretos';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const SVG = 'http://www.w3.org/2000/svg';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
/** Si pasa este tiempo sin golpes, las grietas se cierran y hay que empezar de nuevo. */
const PAUSA_MAXIMA_MS = 4000;
/** Los primeros toques son normales (cartela); desde aquí la viñeta empieza a agrietarse. */
const PRIMER_GOLPE = 3;

/** Grietas en el espacio 0–100 de la viñeta, desde el punto de impacto (58, 46). */
const GRIETAS: readonly string[] = [
  'M55 43 61 49M61 43 55 49',
  'M58 46 64 38 69 33 76 22 80 12',
  'M58 46 50 40 44 31 37 26 30 14',
  'M58 46 67 49 75 47 86 52 97 50',
  'M58 46 52 53 45 57 35 60 22 66',
  'M58 46 61 56 58 64 63 75 60 90',
  'M64 38 70 40 74 36M45 57 44 66 38 74 36 88',
  'M58 46 70 58 76 68 88 74',
  'M58 46 47 47 38 45 26 49 10 46',
  'M76 22 84 24 92 20M37 26 30 28 22 24M86 52 90 60 96 64',
];

/** Pedazos (bordes en % de la viñeta) que, con el punto de impacto, la cubren entera. */
const PEDAZOS: readonly (readonly (readonly [number, number])[])[] = [
  [[30, 0], [80, 0]],
  [[80, 0], [100, 0], [100, 50]],
  [[100, 50], [100, 100], [60, 100]],
  [[60, 100], [20, 100]],
  [[20, 100], [0, 100], [0, 46]],
  [[0, 46], [0, 0], [30, 0]],
];
const IMPACTO: readonly [number, number] = [58, 46];

const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function animar(nodo: Element | null | undefined, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> {
  if (!nodo || typeof nodo.animate !== 'function') return Promise.resolve();
  return nodo.animate(kf, op).finished.then(
    () => undefined,
    () => undefined,
  );
}

function capsulaSvg(clase: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', `capsula-icono ${clase}`);
  s.setAttribute('viewBox', '0 0 48 30');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML =
    '<rect class="capsula-icono__cuerpo" x="3" y="6" width="42" height="18" rx="9"/>' +
    '<path class="capsula-icono__mitad" d="M24 6 H36 A9 9 0 0 1 36 24 H24 Z"/>' +
    '<path class="capsula-icono__junta" d="M24 4 V26"/>' +
    '<circle class="capsula-icono__reloj" cx="13" cy="15" r="4.5"/>' +
    '<path class="capsula-icono__agujas" d="M13 12 V15 L15.5 16.5"/>';
  return s;
}

let golpes = 0;
let ultimoGolpe = -Infinity;
let rompiendo = false;
let grietas: SVGSVGElement | null = null;

function cerrarGrietas(): void {
  const viejas = grietas;
  grietas = null;
  golpes = 0;
  if (!viejas) return;
  void animar(viejas, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).then(() => viejas.remove());
}

function asegurarGrietas(boton: HTMLElement): SVGSVGElement {
  if (grietas?.isConnected) return grietas;
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', 'vineta__grietas');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true');
  for (const d of GRIETAS) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    p.setAttribute('pathLength', '1');
    p.style.strokeDasharray = '1';
    p.style.strokeDashoffset = '1';
    s.append(p);
  }
  boton.append(s);
  grietas = s;
  return s;
}

/** Astillas de papel que saltan del punto de impacto. */
function astillas(boton: HTMLElement, cuantas: number): void {
  if (movimientoReducido()) return;
  const r = boton.getBoundingClientRect();
  const x = r.left + (r.width * IMPACTO[0]) / 100;
  const y = r.top + (r.height * IMPACTO[1]) / 100;
  for (let i = 0; i < cuantas; i++) {
    const a = document.createElement('span');
    a.className = 'rotura__astilla';
    a.style.left = `${x}px`;
    a.style.top = `${y}px`;
    document.body.append(a);
    const ang = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 50;
    void animar(
      a,
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist + 40}px) rotate(${Math.random() * 360}deg)`, opacity: 0 },
      ],
      { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'forwards' },
    ).then(() => a.remove());
  }
}

/**
 * Un toque en la viñeta 29. Devuelve true si el toque es de la rotura (ya no
 * toca mostrar la cartela). Con el último golpe llama a `alRomper`, monta la
 * escena y, al acabar, llama a `alTerminar`.
 */
export function golpear(boton: HTMLElement, alRomper: () => void, alTerminar: () => void): boolean {
  if (rompiendo) return true;
  const ahora = performance.now();
  if (ahora - ultimoGolpe > PAUSA_MAXIMA_MS) cerrarGrietas();
  ultimoGolpe = ahora;
  golpes++;
  if (golpes < PRIMER_GOLPE) return false;

  const s = asegurarGrietas(boton);
  const visibles = Math.min(GRIETAS.length, Math.ceil(((golpes - PRIMER_GOLPE + 1) / (GOLPES_CAPSULA - PRIMER_GOLPE + 1)) * GRIETAS.length));
  [...s.querySelectorAll('path')].forEach((p, i) => {
    if (i >= visibles || p.dataset.abierta !== undefined) return;
    p.dataset.abierta = '';
    if (movimientoReducido()) p.style.strokeDashoffset = '0';
    else void animar(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 260, easing: SALIDA, fill: 'forwards' });
  });
  const fuerza = 2 + (golpes / GOLPES_CAPSULA) * 7;
  sonar(golpes % 2 ? 'sello' : 'plancha');
  if (!movimientoReducido()) {
    void animar(
      boton,
      [
        { transform: 'translate(0, 0) rotate(0deg)' },
        { transform: `translate(${fuerza}px, ${-fuerza / 2}px) rotate(${fuerza / 6}deg)` },
        { transform: `translate(${-fuerza}px, ${fuerza / 3}px) rotate(${-fuerza / 6}deg)` },
        { transform: 'translate(0, 0) rotate(0deg)' },
      ],
      { duration: 220, easing: 'linear' },
    );
  }
  astillas(boton, 2 + Math.floor(golpes / 3));

  if (golpes >= GOLPES_CAPSULA) {
    rompiendo = true;
    // El boceto se esconde durante la rotura (también en los pedazos) y se dibuja al final.
    boton.dataset.sinBoceto = '';
    alRomper();
    void romper(boton).finally(() => {
      rompiendo = false;
      golpes = 0;
      delete boton.dataset.sinBoceto;
      grietas?.remove();
      grietas = null;
      alTerminar();
    });
  }
  return true;
}

async function romper(boton: HTMLElement): Promise<void> {
  const icono = document.querySelector<HTMLElement>('[data-capsula-abrir]');
  if (movimientoReducido()) {
    sonar('campana');
    delete boton.dataset.sinBoceto;
    return;
  }

  // 1. La viñeta revienta: seis pedazos con su propia copia de la lámina.
  const r = boton.getBoundingClientRect();
  const escena = document.createElement('div');
  escena.className = 'rotura';
  escena.setAttribute('aria-hidden', 'true');
  const velo = document.createElement('div');
  velo.className = 'rotura__velo';
  escena.append(velo);
  document.body.append(escena);
  sonar('retumbo');
  sonar('papel');
  boton.style.visibility = 'hidden';
  const pedazos = PEDAZOS.map((borde) => {
    const puntos = [IMPACTO, ...borde];
    const pedazo = document.createElement('div');
    pedazo.className = 'rotura__pedazo';
    Object.assign(pedazo.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    pedazo.style.clipPath = `polygon(${puntos.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
    const copia = boton.cloneNode(true) as HTMLElement;
    copia.removeAttribute('id');
    copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copia.style.visibility = 'visible';
    copia.style.transform = 'none';
    copia.setAttribute('tabindex', '-1');
    pedazo.append(copia);
    escena.append(pedazo);
    const cx = puntos.reduce((a, [x]) => a + x, 0) / puntos.length - IMPACTO[0];
    const cy = puntos.reduce((a, [, y]) => a + y, 0) / puntos.length - IMPACTO[1];
    const largo = Math.hypot(cx, cy) || 1;
    return { pedazo, dx: (cx / largo) * (70 + Math.random() * 90), dy: (cy / largo) * (50 + Math.random() * 70), giro: (Math.random() - 0.5) * 80 };
  });
  for (const { pedazo, dx, dy, giro } of pedazos) {
    void animar(
      pedazo,
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 26}px) rotate(${giro / 2}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${dy + 320}px) rotate(${giro}deg)`, opacity: 0 },
      ],
      { duration: 1250, easing: 'cubic-bezier(0.3, 0, 0.6, 1)', fill: 'forwards' },
    );
  }
  astillas(boton, 16);
  void animar(velo, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: 'linear', fill: 'forwards' });

  // 2. De dentro sale la cápsula, con rayos, y crece en el centro.
  const cx = r.left + (r.width * IMPACTO[0]) / 100;
  const cy = r.top + (r.height * IMPACTO[1]) / 100;
  const rayos = document.createElementNS(SVG, 'svg');
  rayos.setAttribute('class', 'rotura__rayos');
  rayos.setAttribute('viewBox', '-460 -460 920 920');
  rayos.innerHTML = '<use href="#rayos"/>';
  const capsula = capsulaSvg('rotura__capsula');
  const titulo = document.createElement('div');
  titulo.className = 'rotura__titulo';
  titulo.innerHTML = '<p class="rotura__grito">¡Cápsula del tiempo!</p><p class="rotura__bajada">Una carta para cuando cumplamos un año</p>';
  escena.append(rayos, capsula, titulo);
  const centroX = innerWidth / 2;
  const centroY = innerHeight * 0.42;
  capsula.style.left = `${centroX}px`;
  capsula.style.top = `${centroY}px`;
  await esperar(350);
  sonar('misterio');
  await animar(
    capsula,
    [
      { transform: `translate(${cx - centroX}px, ${cy - centroY}px) scale(0.15) rotate(-30deg)`, opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: 'translate(0, 0) scale(1.12) rotate(6deg)', offset: 0.8 },
      { transform: 'translate(0, 0) scale(1) rotate(-4deg)', opacity: 1 },
    ],
    { duration: 1300, easing: SALIDA, fill: 'forwards' },
  );
  void animar(rayos, [{ opacity: 0, transform: 'scale(0.4) rotate(0deg)' }, { opacity: 0.85, transform: 'scale(1) rotate(25deg)' }], { duration: 2600, easing: SALIDA, fill: 'forwards' });
  sonar('sello');
  await animar(titulo, [{ opacity: 0, transform: 'scale(1.5) rotate(-6deg)' }, { opacity: 1, transform: 'rotate(-2deg)' }], { duration: 320, easing: GOLPE, fill: 'forwards' });
  await esperar(2100);

  // 3. La plana sube a la cabecera (debajo del velo) y la cápsula vuela a su sitio.
  window.scrollTo({ top: 0, behavior: 'auto' });
  await esperar(80);
  void animar(titulo, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
  void animar(rayos, [{ opacity: 0.85 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
  if (icono) icono.style.visibility = 'hidden';
  const destino = icono?.getBoundingClientRect();
  const ancho = capsula.getBoundingClientRect().width || 1;
  const escalaFinal = destino && destino.width > 0 ? (destino.width * 0.62) / ancho : 0.15;
  const tx = destino ? destino.left + destino.width / 2 - centroX : 0;
  const ty = destino ? destino.top + destino.height / 2 - centroY : -centroY;
  void animar(velo, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 350, easing: 'linear', fill: 'forwards' });
  await animar(
    capsula,
    [
      { transform: 'translate(0, 0) scale(1) rotate(-4deg)' },
      { transform: `translate(${tx * 0.5}px, ${ty * 0.5 - 60}px) scale(${(1 + escalaFinal) / 2}) rotate(-200deg)`, offset: 0.5 },
      { transform: `translate(${tx}px, ${ty}px) scale(${escalaFinal}) rotate(-360deg)` },
    ],
    { duration: 1100, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
  );
  escena.remove();
  if (icono) {
    icono.style.removeProperty('visibility');
    sonar('campana');
    void animar(icono, [{ transform: 'scale(1.6)' }, { transform: 'scale(0.9)' }, { transform: 'scale(1)' }], { duration: 520, easing: GOLPE });
  }
  // La viñeta vuelve entera y sin grietas.
  grietas?.remove();
  grietas = null;
  boton.style.removeProperty('visibility');

  // 4. Vuelta a la viñeta 29: se dibuja a lápiz lo que guarda.
  await esperar(700);
  boton.scrollIntoView({ block: 'center', behavior: 'smooth' });
  await esperar(800);
  dibujarBoceto(boton);
  await esperar(2400);
}

/** El boceto de la viñeta 29 aparece trazo a trazo, a lápiz. */
function dibujarBoceto(boton: HTMLElement): void {
  const trazos = [...boton.querySelectorAll<SVGPathElement>('.garabato path')];
  for (const p of trazos) p.style.strokeDasharray = '1';
  delete boton.dataset.sinBoceto;
  trazos.forEach((p, i) => {
    void animar(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 480, delay: i * 160, easing: 'ease-in-out', fill: 'backwards' }).then(() =>
      p.style.removeProperty('stroke-dasharray'),
    );
    setTimeout(() => sonar('clavija'), i * 160);
  });
}
