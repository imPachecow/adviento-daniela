/**
 * La carta del pastel (día 27, su cumpleaños), que se cuenta sola: al abrirla
 * solo se ve el pastel en 3D; las velitas se prenden una por una, se soplan
 * solas, salen el humo y los papelitos, y una nube de historieta llena la
 * pantalla. Cuando se disipa, el pastel ya no está: queda la carta (su texto
 * vive en cartas.ts, como cualquier otra). Al volver a abrirla sale la carta
 * de una vez, con «Volver a ver el pastel» para repetir la escena.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import type { PastelMontado } from '../objetos/pastel';
import { boton, el, objeto3d, rotulo, ROTULO_FIN_DE_ANO, type De, type Piezas } from './comun';

const SVG = 'http://www.w3.org/2000/svg';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** Segundos entre vela y vela al prenderse. */
const PASO_VELAS = 0.38;

/** Un dibujito de tinta fijo (cadenas propias, sin datos del autor). */
function dibujo(clase: string, caja: string, trazos: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', clase);
  s.setAttribute('viewBox', caja);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.innerHTML = trazos;
  return s;
}

/** Las tres rachas de tinta del soplo que cruza el pastel. */
const RACHAS =
  '<path pathLength="100" d="M-12 22C8 14 26 14 44 22S80 30 112 18"/>' +
  '<path pathLength="100" d="M-12 36C10 29 30 30 50 37S84 42 112 32"/>' +
  '<path pathLength="100" d="M-12 50C6 45 24 45 42 51S78 56 112 47"/>';

/** El pastel plano (sin WebGL): las llamas titilan, se apagan al soplar y sale el humo. */
function respaldo(n: number): string {
  const velas = Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 50 : 35 + (30 * i) / (n - 1);
    const y = 36;
    return (
      `<rect x="${x - 1.7}" y="${y - 9}" width="3.4" height="11" fill="#f2eee2" stroke="#141414" stroke-width="1.1"/>` +
      `<path d="M${x - 1.7} ${y - 5}L${x + 1.7} ${y - 7.5}M${x - 1.7} ${y - 1}L${x + 1.7} ${y - 3.5}" stroke="#e4372c" stroke-width="1.3"/>` +
      `<path class="pastel-plano__llama" style="transition-delay:${(i * PASO_VELAS).toFixed(2)}s" d="M${x} ${y - 18}C${x + 1.5} ${y - 15} ${x + 3.4} ${y - 13.5} ${x + 2.4} ${y - 11.2}Q${x} ${y - 9} ${x - 2.4} ${y - 11.2}C${x - 3.4} ${y - 13.5} ${x - 1.5} ${y - 15} ${x} ${y - 18}Z" fill="#f5d223" stroke="#141414" stroke-width="1"/>` +
      `<path class="pastel-plano__humo" d="M${x} ${y - 10}C${x + 3} ${y - 13} ${x - 3} ${y - 16} ${x} ${y - 19}S${x + 2} ${y - 24} ${x - 1} ${y - 26}" fill="none" stroke="#4a443a" stroke-width="1.2" stroke-linecap="round"/>`
    );
  }).join('');
  const gotas = (x0: number, x1: number, y: number, largos: number[]): string => {
    const paso = (x1 - x0) / largos.length;
    let d = `M${x0} ${y - 4}H${x1}V${y}`;
    for (let i = largos.length - 1; i >= 0; i--) {
      const cx = x0 + paso * (i + 0.5);
      d += `H${cx + 1.6}V${y + largos[i]!}A1.6 1.6 0 0 1 ${cx - 1.6} ${y + largos[i]!}V${y}`;
    }
    return `<path d="${d}H${x0}Z" fill="#f2eee2" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/>`;
  };
  return (
    '<defs><pattern id="pastel-rosa" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.4" height="3.4" fill="#f2eee2"/><circle cx="1.7" cy="1.7" r="1" fill="#e4372c"/></pattern></defs>' +
    '<ellipse cx="50" cy="88" rx="44" ry="6" fill="#1ba3dc" stroke="#141414" stroke-width="2"/>' +
    '<rect x="13" y="56" width="74" height="31" fill="url(#pastel-rosa)" stroke="#141414" stroke-width="2"/>' +
    gotas(13, 87, 59, [5, 9, 3, 7, 4, 2, 2, 3, 8, 5, 10, 4]) +
    '<path d="M22 70H78L74 76.5L78 83H22L26 76.5Z" fill="#f5d223" stroke="#141414" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<text x="50" y="78.8" text-anchor="middle" textLength="44" lengthAdjust="spacingAndGlyphs" font-family="Knewave, Segoe Print, cursive" font-size="5.8" fill="#141414">¡Feliz cumpleaños!</text>' +
    '<rect x="27" y="37" width="46" height="19" fill="#7a3f1d" stroke="#141414" stroke-width="2"/>' +
    gotas(27, 73, 40, [4, 7, 3, 6, 9, 4, 5, 8]) +
    velas
  );
}

function animar(nodo: Element, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> {
  if (typeof nodo.animate !== 'function') return Promise.resolve();
  return nodo.animate(kf, op).finished.then(
    () => undefined,
    () => undefined,
  );
}

/** Las rachas de tinta y el «¡FUUU!» que cruzan el pastel cuando se sopla. */
function soploVisible(figura: HTMLElement): void {
  const marco = figura.querySelector('.objeto3d__marco');
  if (!marco || typeof Element.prototype.animate !== 'function') return;
  const dibujoRachas = dibujo('pastel-soplo__rachas', '0 0 100 60', RACHAS);
  dibujoRachas.setAttribute('preserveAspectRatio', 'none');
  const grito = el('span', 'pastel-soplo__grito', '¡FUUU!');
  const capa = el('div', 'pastel-soplo', dibujoRachas, grito);
  capa.setAttribute('aria-hidden', 'true');
  marco.append(capa);
  const rachas = [...dibujoRachas.querySelectorAll('path')].map((r, i) =>
    animar(r, [{ strokeDashoffset: 130 }, { strokeDashoffset: -40 }], { duration: 760, delay: i * 90, easing: 'cubic-bezier(0.3, 0, 0.4, 1)', fill: 'both' }),
  );
  void animar(
    grito,
    [
      { opacity: 0, transform: 'rotate(-8deg) scale(1.5)', easing: GOLPE },
      { opacity: 1, transform: 'rotate(-8deg) scale(1)', offset: 0.22 },
      { opacity: 1, transform: 'rotate(-8deg) scale(1)', offset: 0.72 },
      { opacity: 0, transform: 'rotate(-8deg) scale(1)' },
    ],
    { duration: 1150, fill: 'both' },
  );
  void Promise.all(rachas).then(() => setTimeout(() => capa.remove(), 400));
}

/**
 * La nube de historieta: bolas de papel con su filete de tinta que brotan del
 * pastel hasta tapar toda la pantalla. Va dentro del diálogo de la carta (capa
 * superior) para quedar encima de todo. `cubrir` se resuelve cuando ya no se ve nada.
 */
function nube(dialogo: HTMLElement, desde: DOMRect): { cubrir(): Promise<void>; disipar(): Promise<void>; quitar(): void } {
  const w = innerWidth;
  const h = innerHeight;
  const cx = desde.left + desde.width / 2;
  const cy = desde.top + desde.height / 2;
  const capa = el('div', 'pastel-nube');
  capa.setAttribute('aria-hidden', 'true');
  const fondo = el('div', 'pastel-nube__fondo');
  const puf = el('span', 'pastel-nube__puf', '¡PUF!');
  const lado = Math.max(w, h);
  const total = 26;
  const bolas = Array.from({ length: total }, (_, i) => {
    // Espiral de girasol desde el pastel: las primeras, cerca; las últimas, en los bordes.
    const angulo = i * 2.39996;
    const radio = Math.sqrt(i / total) * Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
    const x = cx + Math.cos(angulo) * radio;
    const y = cy + Math.sin(angulo) * radio;
    const tam = lado * (0.3 + ((i * 37) % 11) / 55);
    const bola = el('span', 'pastel-nube__bola');
    Object.assign(bola.style, { left: `${x - tam / 2}px`, top: `${y - tam / 2}px`, width: `${tam}px`, height: `${tam}px` });
    return { bola, dx: cx - x, dy: cy - y };
  });
  capa.append(fondo, ...bolas.map((b) => b.bola), puf);
  dialogo.append(capa);

  const cubrir = async (): Promise<void> => {
    sonar('papel');
    await Promise.all([
      ...bolas.map(({ bola, dx, dy }, i) =>
        animar(
          bola,
          [
            { transform: `translate(${dx}px, ${dy}px) scale(0.05)` },
            { transform: 'translate(0, 0) scale(1.08)', offset: 0.8 },
            { transform: 'translate(0, 0) scale(1)' },
          ],
          { duration: 820, delay: i * 26, easing: SALIDA, fill: 'both' },
        ),
      ),
      animar(fondo, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 820, easing: 'linear', fill: 'both' }),
    ]);
    sonar('sello');
    await animar(
      puf,
      [
        { opacity: 0, transform: 'translate(-50%, -50%) rotate(-6deg) scale(1.6)', easing: GOLPE },
        { opacity: 1, transform: 'translate(-50%, -50%) rotate(-6deg) scale(1)', offset: 0.3 },
        { opacity: 1, transform: 'translate(-50%, -50%) rotate(-6deg) scale(1)' },
      ],
      { duration: 700, fill: 'both' },
    );
  };

  return {
    cubrir,
    quitar: () => capa.remove(),
    disipar: async () => {
      await Promise.all([
        animar(puf, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' }),
        animar(fondo, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 120, easing: 'linear', fill: 'both' }),
        ...bolas.map(({ bola }, i) =>
          animar(
            bola,
            [
              { transform: 'scale(1)', opacity: 1 },
              { transform: 'scale(1.35)', opacity: 0 },
            ],
            { duration: 760, delay: (total - 1 - i) * 18, easing: SALIDA, fill: 'both' },
          ),
        ),
      ]);
      capa.remove();
    },
  };
}

export function pintar(s: De<'pastel'>, dia: number, _piezas: Piezas): HTMLElement[] {
  const total = Math.max(1, Math.min(12, Math.round(s.velas) || 1));
  const reducido = movimientoReducido();
  // Con movimiento reducido no hay escena: la carta sale de una vez.
  if (reducido) marcarSorpresa(dia, { soplado: true });
  const yaVisto = reducido || estadoSorpresa(dia).soplado === true;

  // Mientras la escena corre, la hoja de estilo esconde el resto de la carta (con :has()).
  const escena = el('div', 'pastel-escena');
  escena.hidden = true;
  const titular = rotulo(ROTULO_FIN_DE_ANO.pastel);
  const otraVez = boton('Volver a ver el pastel', 'boton boton--cartela pastel-otra-vez');
  const acciones = el('div', 'sorpresa__acciones pastel-acciones', otraVez);
  acciones.hidden = reducido;
  let vuelta = 0;
  let quitarNube: (() => void) | null = null;

  function nuevaFigura(): { figura: HTMLElement; listo: Promise<PastelMontado | null> } {
    const { figura, listo } = objeto3d({
      etiqueta: `Tu pastel de cumpleaños: dos pisos con cobertura que chorrea, chispitas de colores y ${total} velitas que se prenden y se soplan solas.`,
      pista: '¡Feliz cumpleaños!',
      respaldo: respaldo(total),
      montar: async (lienzo) => {
        const { montarPastel } = await import('../objetos/pastel');
        return montarPastel(lienzo, { velas: total, apagadas: true, alTocar: () => undefined });
      },
    });
    figura.classList.add('pastel-figura', 'pastel--apagado');
    return { figura, listo };
  }

  const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

  /** Termina la escena: el pastel se va y queda la carta. */
  function terminar(): void {
    escena.hidden = true;
    escena.replaceChildren();
    acciones.hidden = false;
  }

  async function contar(): Promise<void> {
    const gen = ++vuelta;
    const sigue = (): boolean => gen === vuelta && escena.isConnected;
    const { figura, listo } = nuevaFigura();
    escena.replaceChildren(titular, figura);
    escena.hidden = false;
    acciones.hidden = true;
    const dialogo = escena.closest<HTMLElement>('dialog');
    // Al cerrar la carta, la escena se corta (y la nube, si estaba, se va).
    dialogo?.addEventListener(
      'close',
      () => {
        if (gen !== vuelta) return;
        vuelta++;
        quitarNube?.();
        quitarNube = null;
      },
      { once: true },
    );
    dialogo?.querySelector('.carta__plana')?.scrollTo({ top: 0 });

    const m = await listo;
    // Llega girando, se queda quieto un momento y se prenden las velitas.
    await esperar(m ? 1600 : 900);
    if (!sigue()) return;
    sonar('clavija');
    if (m) m.prender(false, PASO_VELAS);
    else figura.classList.remove('pastel--apagado');
    await esperar(total * PASO_VELAS * 1000 + 1700);
    if (!sigue()) return;

    // Se soplan solas.
    sonar('papel');
    soploVisible(figura);
    if (m) await m.soplar(false);
    else {
      figura.classList.add('pastel--apagado', 'pastel--recien');
      await esperar(500);
    }
    if (!sigue()) return;
    sonar('campana');
    m?.festejar();
    marcarSorpresa(dia, { soplado: true });
    await esperar(1600);
    if (!sigue() || !dialogo) {
      if (sigue()) terminar();
      return;
    }

    // La nube lo tapa todo; detrás, el pastel se va y queda la carta.
    const n = nube(dialogo, figura.getBoundingClientRect());
    quitarNube = n.quitar;
    await n.cubrir();
    if (!sigue()) return n.quitar();
    terminar();
    dialogo.querySelector('.carta__plana')?.scrollTo({ top: 0 });
    await n.disipar();
    quitarNube = null;
    dialogo.querySelector<HTMLElement>('.carta__titulo')?.focus({ preventScroll: true });
  }

  otraVez.addEventListener('click', () => void contar());

  // Arranca cuando la sorpresa ya está dentro de la carta.
  if (!yaVisto) requestAnimationFrame(() => void contar());

  return [escena, acciones];
}
