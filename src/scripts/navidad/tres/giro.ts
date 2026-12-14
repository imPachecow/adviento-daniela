/**
 * Girar un objeto con el dedo o el ratón (y con las flechas del teclado).
 * Con `eje: 'y'` solo gira de lado y el lienzo deja pasar el desplazamiento
 * vertical de la página (touch-action: pan-y), para que la carta siga
 * subiendo y bajando en el celular aunque el dedo empiece sobre el objeto.
 */
import type { Object3D } from 'three';

export interface Giro {
  /** Llamar en cada cuadro: aplica la inercia. */
  actualizar(dt: number): void;
  /** Velocidad de giro actual (rad/s), para agitar nieve, mecer, etc. */
  velocidad(): number;
  /** ¿Lo está tocando ahora? */
  agarrado(): boolean;
  quitar(): void;
}

export function girarConDedo(
  lienzo: HTMLCanvasElement,
  objeto: Object3D,
  op: { eje?: 'y' | 'xy'; inclinacionMax?: number; alAgarrar?: () => void; alSoltar?: () => void; giroLibre?: number } = {},
): Giro {
  const eje = op.eje ?? 'y';
  const inclinacionMax = op.inclinacionMax ?? 0.5;
  lienzo.style.touchAction = eje === 'y' ? 'pan-y' : 'none';
  lienzo.style.cursor = 'grab';
  if (!lienzo.hasAttribute('tabindex')) lienzo.tabIndex = 0;

  let tocando: { id: number; x: number; y: number; t: number } | null = null;
  let velY = op.giroLibre ?? 0;
  let velX = 0;
  const libre = op.giroLibre ?? 0;

  const bajar = (e: PointerEvent): void => {
    if (tocando) return;
    tocando = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    lienzo.setPointerCapture?.(e.pointerId);
    lienzo.style.cursor = 'grabbing';
    velY = 0;
    velX = 0;
    op.alAgarrar?.();
  };
  const mover = (e: PointerEvent): void => {
    if (!tocando || e.pointerId !== tocando.id) return;
    const ahora = performance.now();
    const dt = Math.max(0.008, (ahora - tocando.t) / 1000);
    const dx = e.clientX - tocando.x;
    const dy = e.clientY - tocando.y;
    const ancho = Math.max(120, lienzo.clientWidth);
    const giroY = (dx / ancho) * Math.PI * 1.6;
    objeto.rotation.y += giroY;
    velY = velY * 0.4 + (giroY / dt) * 0.6;
    if (eje === 'xy') {
      const giroX = (dy / ancho) * Math.PI * 1.2;
      objeto.rotation.x = Math.max(-inclinacionMax, Math.min(inclinacionMax, objeto.rotation.x + giroX));
      velX = velX * 0.4 + (giroX / dt) * 0.6;
    }
    tocando = { ...tocando, x: e.clientX, y: e.clientY, t: ahora };
  };
  const soltar = (e: PointerEvent): void => {
    if (!tocando || e.pointerId !== tocando.id) return;
    tocando = null;
    lienzo.style.cursor = 'grab';
    op.alSoltar?.();
  };
  const tecla = (e: KeyboardEvent): void => {
    const paso = 0.35;
    if (e.key === 'ArrowLeft') velY -= paso * 6;
    else if (e.key === 'ArrowRight') velY += paso * 6;
    else if (eje === 'xy' && e.key === 'ArrowUp') objeto.rotation.x = Math.max(-inclinacionMax, objeto.rotation.x - paso);
    else if (eje === 'xy' && e.key === 'ArrowDown') objeto.rotation.x = Math.min(inclinacionMax, objeto.rotation.x + paso);
    else return;
    e.preventDefault();
  };

  lienzo.addEventListener('pointerdown', bajar);
  lienzo.addEventListener('pointermove', mover);
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('keydown', tecla);

  return {
    actualizar(dt) {
      if (tocando) return;
      objeto.rotation.y += velY * dt;
      // La inercia se apaga hasta el giro libre (si lo tiene).
      velY = libre + (velY - libre) * Math.exp(-dt * 2.6);
      if (eje === 'xy') {
        objeto.rotation.x = Math.max(-inclinacionMax, Math.min(inclinacionMax, objeto.rotation.x + velX * dt));
        velX *= Math.exp(-dt * 3.5);
        // Vuelve despacio a estar derecho.
        objeto.rotation.x *= Math.exp(-dt * 0.8);
      }
    },
    velocidad: () => Math.hypot(velY, velX),
    agarrado: () => tocando !== null,
    quitar() {
      lienzo.removeEventListener('pointerdown', bajar);
      lienzo.removeEventListener('pointermove', mover);
      lienzo.removeEventListener('pointerup', soltar);
      lienzo.removeEventListener('pointercancel', soltar);
      lienzo.removeEventListener('keydown', tecla);
    },
  };
}
