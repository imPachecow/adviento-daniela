/**
 * Aviso «¡Secreto de imprenta!»: un sello amarillo por encima de todo (popover,
 * para quedar sobre cualquier diálogo abierto). Los secretos se guardan en
 * progreso.hitos; quien detecta el gesto (plana.ts) llama a anunciar().
 */
import { HITOS, type IdHito } from '../data/secretos';
import { leerProgreso } from '../lib/progreso';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const AVISO_MS = 6500;

let temporizador: ReturnType<typeof setTimeout> | undefined;

function infoHito(id: IdHito) {
  return HITOS.find((h) => h.id === id)!;
}

function aviso(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-secreto-aviso]');
}

/** Retira el aviso si está a la vista. */
export function ocultarAviso(): void {
  const el = aviso();
  if (temporizador !== undefined) clearTimeout(temporizador);
  temporizador = undefined;
  if (!el) return;
  try {
    if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) el.hidePopover();
  } catch {
    /* ya cerrado */
  }
  delete el.dataset.visible;
}

/** Muestra el sello del secreto con su nombre; `rotulo` cambia la primera línea. */
export function anunciar(id: IdHito, rotulo = '¡Secreto de imprenta!'): void {
  const el = aviso();
  if (!el) return;
  const info = infoHito(id);
  const hitos = new Set(leerProgreso().hitos);
  el.querySelector('[data-secreto-rotulo]')!.textContent = rotulo;
  el.querySelector('[data-secreto-nombre]')!.textContent = info.nombre;
  el.querySelector('[data-secreto-premio]')!.textContent = info.premio;
  el.querySelector('[data-secreto-cuenta]')!.textContent =
    `${HITOS.filter((h) => hitos.has(h.id)).length} de ${HITOS.length} secretos · los guardas en tu álbum`;

  ocultarAviso();
  try {
    if (typeof el.showPopover === 'function') el.showPopover();
    else el.dataset.visible = '';
  } catch {
    el.dataset.visible = '';
  }
  sonar('sello');
  setTimeout(() => sonar('campana'), 180);
  if (!movimientoReducido() && typeof el.animate === 'function') {
    el.animate(
      [
        { opacity: 0, transform: 'translateX(-50%) scale(1.35) rotate(-6deg)' },
        { opacity: 1, transform: 'translateX(-50%) scale(1) rotate(-2deg)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)', fill: 'backwards' },
    );
  }
  el.onclick = ocultarAviso;
  temporizador = setTimeout(ocultarAviso, AVISO_MS);
}
