/**
 * El escenario de las cinemáticas de Navidad: un diálogo a toda pantalla (capa
 * superior, por encima incluso del reto) con un lienzo 3D, una capa de rótulos
 * y el botón «Saltar» (o Escape). Cada secreto escribe su guion con estas
 * piezas; si ella salta, las esperas se acaban al instante y el guion corre
 * hasta el final sin animar.
 */
import { movimientoReducido } from '../imprenta';
import { sonar } from '../sonido';
import type { Tinta } from './tres/tinta';

const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

export interface Escena {
  dialogo: HTMLDialogElement;
  /** Lienzo a toda pantalla para el 3D. */
  lienzo: HTMLCanvasElement;
  /** Capa de rótulos y piezas de papel, encima del lienzo. */
  capa: HTMLElement;
  /** Título Knewave y bajada a mano, al pie de la escena. */
  titulo(texto: string, bajada?: string): Promise<void>;
  /** Una onomatopeya que estampa como un sello. */
  onomatopeya(texto: string, op?: { x?: string; y?: string; giro?: number; tinta?: Tinta; tam?: string }): Promise<void>;
  /** Espera que se corta si ella salta la escena. */
  esperar(ms: number): Promise<void>;
  saltada(): boolean;
  /** Movimiento reducido: la escena se resume en su cuadro final. */
  reducida: boolean;
  cerrar(): Promise<void>;
}

function animar(nodo: Element, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> {
  if (typeof nodo.animate !== 'function') return Promise.resolve();
  return nodo.animate(kf, op).finished.then(
    () => undefined,
    () => undefined,
  );
}

export function abrirEscena(op: { etiqueta: string; fondo?: 'noche' | 'papel' | 'chocolate' }): Escena {
  const dialogo = document.createElement('dialog');
  dialogo.className = `navidad-escena navidad-escena--${op.fondo ?? 'noche'}`;
  dialogo.setAttribute('aria-label', op.etiqueta);
  const lienzo = document.createElement('canvas');
  lienzo.className = 'navidad-escena__lienzo';
  lienzo.setAttribute('aria-hidden', 'true');
  const capa = document.createElement('div');
  capa.className = 'navidad-escena__capa';
  const pie = document.createElement('div');
  pie.className = 'navidad-escena__pie';
  pie.setAttribute('aria-live', 'polite');
  const saltar = document.createElement('button');
  saltar.type = 'button';
  saltar.className = 'boton boton--cartela boton--chico navidad-escena__saltar';
  saltar.textContent = 'Saltar';
  dialogo.append(lienzo, capa, pie, saltar);
  document.body.append(dialogo);

  let saltadaYa = false;
  const esperas = new Set<() => void>();
  const marcarSaltada = (): void => {
    if (saltadaYa) return;
    saltadaYa = true;
    saltar.disabled = true;
    for (const fin of esperas) fin();
    esperas.clear();
    // Las animaciones infinitas no se pueden «terminar»: esas se cancelan.
    for (const a of dialogo.getAnimations({ subtree: true })) {
      try {
        a.finish();
      } catch {
        a.cancel();
      }
    }
  };
  saltar.addEventListener('click', marcarSaltada);
  dialogo.addEventListener('cancel', (e) => {
    e.preventDefault();
    marcarSaltada();
  });

  dialogo.showModal();
  saltar.focus({ preventScroll: true });
  document.documentElement.classList.add('navidad-en-escena');
  void animar(dialogo, [{ opacity: 0 }, { opacity: 1 }], { duration: movimientoReducido() ? 120 : 320, easing: 'ease-out' });

  const esperar = (ms: number): Promise<void> =>
    saltadaYa
      ? Promise.resolve()
      : new Promise((r) => {
          const fin = (): void => {
            clearTimeout(t);
            esperas.delete(fin);
            r();
          };
          const t = setTimeout(fin, ms);
          esperas.add(fin);
        });

  return {
    dialogo,
    lienzo,
    capa,
    reducida: movimientoReducido(),
    saltada: () => saltadaYa,
    esperar,
    async titulo(texto, bajada) {
      const t = document.createElement('p');
      t.className = 'navidad-escena__titulo';
      t.textContent = texto;
      const nodos: HTMLElement[] = [t];
      if (bajada) {
        const b = document.createElement('p');
        b.className = 'navidad-escena__bajada';
        b.textContent = bajada;
        nodos.push(b);
      }
      pie.replaceChildren(...nodos);
      if (saltadaYa || movimientoReducido()) return;
      sonar('sello');
      await animar(t, [{ opacity: 0, transform: 'scale(1.5) rotate(-6deg)' }, { opacity: 1, transform: 'rotate(-2deg)' }], { duration: 340, easing: GOLPE, fill: 'backwards' });
      if (nodos[1]) await animar(nodos[1], [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SALIDA, fill: 'backwards' });
    },
    async onomatopeya(texto, o = {}) {
      const n = document.createElement('p');
      n.className = `navidad-escena__onomatopeya navidad-escena__onomatopeya--${o.tinta ?? 'amarillo'}`;
      n.textContent = texto;
      n.style.left = o.x ?? '50%';
      n.style.top = o.y ?? '30%';
      if (o.tam) n.style.fontSize = o.tam;
      n.style.setProperty('--giro', `${o.giro ?? -6}deg`);
      capa.append(n);
      if (saltadaYa || movimientoReducido()) return;
      sonar('sello');
      await animar(n, [{ opacity: 0, transform: 'translate(-50%, -50%) scale(1.8) rotate(var(--giro))' }, { opacity: 1, transform: 'translate(-50%, -50%) rotate(var(--giro))' }], { duration: 300, easing: GOLPE, fill: 'backwards' });
    },
    async cerrar() {
      saltar.disabled = true;
      await animar(dialogo, [{ opacity: 1 }, { opacity: 0 }], { duration: movimientoReducido() ? 120 : 380, easing: 'ease-in', fill: 'forwards' });
      dialogo.close();
      dialogo.remove();
      document.documentElement.classList.remove('navidad-en-escena');
    },
  };
}
