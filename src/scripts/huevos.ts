/**
 * Regalos secretos que no son secuencias de viñetas (los abre plana.ts con el
 * evento `regalo-secreto`):
 *   · Abrazo: mantener apretado «Daniela» en la mancheta y soltarlo justo en el 7
 *     (el contador sigue hasta 100).
 *   · Estrella fugaz: tras un rato con la plana a la vista, una estrella cruza
 *     el cielo; hay que atraparla antes de que se vaya.
 * La luna de medianoche depende de la hora verificada y vive en plana.ts; la
 * cápsula del tiempo se saca en capsula-rota.ts.
 */
import { ABRAZO_MS, ABRAZO_TOPE, ESTRELLA_FUGAZ_CADA_MS, type IdRegaloCarta } from '../data/secretos';
import { tieneHito } from '../lib/progreso';
import { lanzarCorazones } from './confeti';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const SVG = 'http://www.w3.org/2000/svg';
/** El abrazo empieza a notarse pasado este tiempo: un toque normal no enseña nada. */
const ABRAZO_VISIBLE_MS = 1000;
const MOVIMIENTO_MAXIMO = 14;
const CRUCE_MS = 5200;

function regalar(id: IdRegaloCarta): void {
  document.dispatchEvent(new CustomEvent('regalo-secreto', { detail: { id } }));
}

function planaLibre(): boolean {
  const raiz = document.documentElement;
  return (
    document.visibilityState === 'visible' &&
    raiz.dataset.acceso === 'abierto' &&
    !raiz.hasAttribute('data-bloqueo') &&
    !raiz.classList.contains('reto-activo') &&
    !document.querySelector('dialog[open]')
  );
}

function corazonSvg(): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '-12 -11 24 22');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', 'M0,9 C-13,0 -10.5,-10.5 0,-4.2 C10.5,-10.5 13,0 0,9 Z');
  s.append(p);
  return s;
}

/**
 * Sobre el nombre de cada mancheta (ancha y estrecha) se pone una zona invisible
 * del tamaño de «Daniela»: solo ahí cuenta el abrazo.
 */
function zonasDelNombre(): SVGRectElement[] {
  const zonas: SVGRectElement[] = [];
  for (const svgMancheta of document.querySelectorAll<SVGSVGElement>('.mancheta')) {
    const nombre = svgMancheta.querySelector<SVGTSpanElement>('.mancheta__negra .mancheta__nombre');
    if (!nombre) continue;
    const zona = document.createElementNS(SVG, 'rect');
    zona.setAttribute('class', 'mancheta__abrazo');
    svgMancheta.append(zona);
    const medir = (): void => {
      try {
        const caja = nombre.getBBox();
        if (caja.width === 0) return;
        zona.setAttribute('x', String(caja.x - 4));
        zona.setAttribute('y', String(caja.y - 2));
        zona.setAttribute('width', String(caja.width + 8));
        zona.setAttribute('height', String(caja.height + 4));
      } catch {
        /* la mancheta estrecha no se ve en escritorio (y al revés) */
      }
    };
    medir();
    void document.fonts?.ready.then(medir);
    window.addEventListener('resize', medir);
    zonas.push(zona);
  }
  return zonas;
}

/**
 * Abrazo: mantener apretado «Daniela»; el corazón cuenta los segundos y sigue
 * subiendo hasta ABRAZO_TOPE, pero el regalo solo se abre al soltar justo en el 7.
 */
function iniciarAbrazo(): void {
  const zonas = zonasDelNombre();
  if (!zonas.length) return;
  const objetivo = Math.round(ABRAZO_MS / 1000);
  let inicio: { x: number; y: number; id: number } | null = null;
  let temporizadores: ReturnType<typeof setTimeout>[] = [];
  let indicador: HTMLElement | null = null;
  let cuenta = 0;

  const limpiar = (): void => {
    for (const t of temporizadores) clearTimeout(t);
    temporizadores = [];
    inicio = null;
    cuenta = 0;
    const quitar = indicador;
    indicador = null;
    if (!quitar) return;
    if (movimientoReducido() || typeof quitar.animate !== 'function') quitar.remove();
    else void quitar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.then(() => quitar.remove());
  };

  const alSoltar = (e: PointerEvent): void => {
    if (!inicio || e.pointerId !== inicio.id) return;
    const justo = cuenta === objetivo;
    limpiar();
    if (!justo) return;
    void escenaAbrazo().then(() => regalar('abrazo'));
  };

  const alApretar = (e: PointerEvent): void => {
    if (!e.isPrimary || !planaLibre()) return;
    limpiar();
    inicio = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const { x, y } = inicio;
    temporizadores.push(
      setTimeout(() => {
        indicador = document.createElement('span');
        indicador.className = 'abrazo';
        indicador.style.left = `${x}px`;
        indicador.style.top = `${y}px`;
        const numero = document.createElement('span');
        numero.className = 'abrazo__cuenta';
        indicador.append(corazonSvg(), numero);
        document.body.append(indicador);
        const marcar = (n: number): void => {
          cuenta = n;
          numero.textContent = String(n);
          // El corazón crece con la cuenta; pasado el 7 sigue creciendo despacio.
          indicador?.style.setProperty('scale', String(Math.min(2.4, 0.6 + Math.min(n, objetivo) * 0.14 + Math.max(0, n - objetivo) * 0.006)));
          if (n > 1) sonar('clavija');
        };
        marcar(1);
        for (let n = 2; n <= ABRAZO_TOPE; n++) {
          temporizadores.push(setTimeout(() => marcar(n), (n - 1) * 1000));
        }
      }, ABRAZO_VISIBLE_MS),
    );
  };
  for (const zona of zonas) {
    zona.addEventListener('contextmenu', (e) => e.preventDefault());
    zona.addEventListener('pointerdown', alApretar);
    zona.addEventListener('pointermove', (e) => {
      if (inicio && e.pointerId === inicio.id && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > MOVIMIENTO_MAXIMO) limpiar();
    });
    zona.addEventListener('pointerup', alSoltar);
    for (const fin of ['pointercancel', 'pointerleave'] as const) zona.addEventListener(fin, limpiar);
  }
}

const pausa = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Al soltar en el 7: el corazón late, se estampa el 7 y caen las cartas que vendrán. */
async function escenaAbrazo(): Promise<void> {
  if (movimientoReducido()) {
    sonar('campana');
    return;
  }
  const crear = (tag: string, clase: string, texto = ''): HTMLElement => {
    const n = document.createElement(tag);
    n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  };
  const escena = crear('div', 'abrazo-escena');
  escena.setAttribute('aria-hidden', 'true');
  const latido = crear('div', 'abrazo-escena__latido');
  const corazon = corazonSvg();
  corazon.setAttribute('class', 'abrazo-escena__corazon');
  latido.append(corazon, crear('span', 'abrazo-escena__siete', '7'));
  const titulo = crear('p', 'abrazo-escena__titulo', '¡Me pulsaste 7 segundos!');
  const bajada = crear('p', 'abrazo-escena__bajada', 'Uno por cada mes. A cambio, todos los días van a tener carta.');
  const sobres = crear('div', 'abrazo-escena__sobres');
  const listaSobres = Array.from({ length: 9 }, () => {
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('class', 'abrazo-escena__sobre');
    s.setAttribute('viewBox', '0 0 40 28');
    s.innerHTML = '<rect x="2" y="2" width="36" height="24"/><path d="M2 2 20 16 38 2"/><circle cx="20" cy="16" r="4"/>';
    s.style.opacity = '0';
    sobres.append(s);
    return s;
  });
  for (const n of [titulo, bajada]) n.style.opacity = '0';
  escena.append(latido, titulo, bajada, sobres);
  document.body.append(escena);

  const animar = (n: Element, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> =>
    n.animate(kf, op).finished.then(
      () => undefined,
      () => undefined,
    );
  await animar(escena, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' });
  await animar(latido, [{ transform: 'scale(0.3)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
  for (let i = 0; i < 3; i++) {
    sonar('sello');
    await animar(latido, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-in-out' });
  }
  sonar('campana');
  lanzarCorazones();
  await animar(titulo, [{ opacity: 0, transform: 'scale(1.5) rotate(-6deg)' }, { opacity: 1, transform: 'rotate(-2deg)' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)', fill: 'forwards' });
  await animar(bajada, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, fill: 'forwards' });
  for (const s of listaSobres) {
    sonar('clavija');
    void animar(s, [{ opacity: 0, transform: 'translateY(-40px) rotate(-12deg)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)', fill: 'forwards' });
    await pausa(110);
  }
  await pausa(1500);
  await animar(escena, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
  escena.remove();
}

/** Estrella fugaz: cruza el cielo cada tanto con la plana a la vista; atraparla abre el regalo. */
function iniciarEstrellaFugaz(): void {
  const rapida = import.meta.env.DEV && new URLSearchParams(location.search).get('fugaz') === '1';
  let acumulado = 0;
  let enVuelo = false;
  const PASO = 1000;

  function lanzar(): void {
    enVuelo = true;
    const estrella = document.createElement('button');
    estrella.type = 'button';
    estrella.className = 'estrella-fugaz';
    estrella.setAttribute('aria-label', 'Una estrella fugaz: atrápala');
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 120 40');
    s.setAttribute('aria-hidden', 'true');
    const estela = document.createElementNS(SVG, 'path');
    estela.setAttribute('d', 'M30 20 L112 8 M30 20 L112 20 M30 20 L112 32');
    estela.setAttribute('class', 'estrella-fugaz__estela');
    const astro = document.createElementNS(SVG, 'path');
    astro.setAttribute('d', 'M20 4 L24 15 L36 16 L27 23 L30 35 L20 28 L10 35 L13 23 L4 16 L16 15 Z');
    astro.setAttribute('class', 'estrella-fugaz__astro');
    s.append(estela, astro);
    estrella.append(s);
    document.body.append(estrella);

    const alto = Math.max(60, Math.min(innerHeight * 0.35, 260));
    const y0 = 50 + Math.random() * (alto - 50);
    let vuelo: Animation | null = null;
    const terminar = (): void => {
      vuelo?.cancel();
      estrella.remove();
      enVuelo = false;
    };
    estrella.addEventListener('click', () => {
      vuelo?.pause();
      sonar('campana');
      const atrapada = movimientoReducido()
        ? null
        : estrella.animate([{ scale: '1', opacity: 1 }, { scale: '2.2', opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
      void (atrapada?.finished ?? Promise.resolve()).then(terminar);
      regalar('estrella');
    });
    if (movimientoReducido()) {
      estrella.style.transform = `translate(${innerWidth * 0.6}px, ${y0}px)`;
      vuelo = estrella.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 7000 });
    } else {
      vuelo = estrella.animate(
        [
          { transform: `translate(${innerWidth + 40}px, ${y0}px) rotate(-12deg)`, opacity: 0 },
          { opacity: 1, offset: 0.08 },
          { opacity: 1, offset: 0.9 },
          { transform: `translate(-160px, ${y0 + 140}px) rotate(-12deg)`, opacity: 0 },
        ],
        { duration: CRUCE_MS, easing: 'linear' },
      );
    }
    void vuelo.finished.then(terminar, () => undefined);
  }

  setInterval(() => {
    if (enVuelo || !planaLibre()) return;
    acumulado += PASO;
    // Ya atrapada, vuelve a pasar de vez en cuando (y reabre el regalo).
    const espera = rapida ? 3000 : tieneHito('estrella') ? ESTRELLA_FUGAZ_CADA_MS * 2 : ESTRELLA_FUGAZ_CADA_MS;
    if (acumulado >= espera) {
      acumulado = 0;
      lanzar();
    }
  }, PASO);
}

export function iniciarHuevos(): void {
  iniciarAbrazo();
  iniciarEstrellaFugaz();
}
