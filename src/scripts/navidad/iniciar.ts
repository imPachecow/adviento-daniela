/**
 * Los secretos de Navidad (tanda 3) en la plana: cada uno se encuentra con un
 * gesto distinto, pasa su cinemática y abre su carta (plana.ts escucha el
 * evento `regalo-secreto`). La guía privada está en SECRETOS.md.
 *
 *   · Bola de nieve: sacudir de lado a lado la viñeta 18 hasta que caigan 18 copos.
 *   · Guirnalda: repasar con el dedo todo el borde de la viñeta 20 (20 luces).
 *   · Muérdago: tender un hilo de la viñeta 10 a la 2.
 *   · Trineo: a las 12:27 de Bogotá (durante 27 min) pasa por la línea de fecha.
 *   · Caja de música: siete vueltas con el dedo sobre la viñeta 7.
 *   · Esfera: el arbolito escondido en la letra menuda del pie.
 *   · Media: jalar la mancheta hacia abajo.
 *   · Chocolate: perder un reto.
 *
 * El código pesado (three.js y cada cinemática) se carga solo al encontrar uno.
 */
import type { IdNavidad } from '../../data/secretos';
import { marcarHito, tieneHito } from '../../lib/progreso';

/** Abre la carta del regalo (plana.ts la anuncia y la abre). */
export function regalar(id: IdNavidad, desdeAlbum = false): void {
  document.dispatchEvent(new CustomEvent('regalo-secreto', { detail: { id, desdeAlbum } }));
}

/** ¿Está la plana a la vista y sin nada abierto encima? */
export function planaLibre(): boolean {
  const raiz = document.documentElement;
  return (
    document.visibilityState === 'visible' &&
    raiz.dataset.acceso === 'abierto' &&
    !raiz.hasAttribute('data-bloqueo') &&
    !raiz.classList.contains('reto-activo') &&
    !raiz.classList.contains('navidad-en-escena') &&
    !document.querySelector('dialog[open]')
  );
}

let enEscena = false;

/**
 * Pasa la cinemática de un secreto y abre su carta. `antes` corre justo antes de
 * abrirla (el chocolate cierra el reto que quedó debajo de su escena).
 */
export async function descubrir(id: IdNavidad, contexto: Record<string, unknown> = {}, antes?: () => void): Promise<void> {
  if (enEscena) return;
  enEscena = true;
  try {
    const { reproducir } = await import('./cinematicas');
    await reproducir(id, contexto);
  } catch (e) {
    console.warn('[navidad] la cinemática falló', e);
  } finally {
    enEscena = false;
  }
  antes?.();
  regalar(id);
}

/** Los colgados de la cabecera reabren su carta (como el álbum). */
function iniciarColgados(): void {
  // Al abrirse su carta, la bolita y el muérdago ya cuelgan (aunque se haya saltado la escena).
  document.addEventListener('regalo-secreto', (e) => {
    const { id } = (e as CustomEvent<{ id: string }>).detail;
    if (id === 'esfera') document.documentElement.dataset.esfera = 'si';
    if (id === 'muerdago') document.documentElement.dataset.muerdago = 'si';
  });
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-colgado]')) {
    b.addEventListener('click', () => {
      const id = b.dataset.colgado as IdNavidad;
      if (tieneHito(id)) regalar(id, true);
    });
  }
}

export function iniciarNavidad(): void {
  iniciarColgados();
  void import('./disparadores').then(({ iniciarDisparadores }) => iniciarDisparadores());

  if (import.meta.env.DEV) {
    // ?regalo=esfera abre la carta del regalo; ?escena=esfera pasa antes su cinemática.
    const p = new URLSearchParams(location.search);
    const regalo = p.get('regalo') as IdNavidad | null;
    const escena = p.get('escena') as IdNavidad | null;
    const esperarPlana = (fn: () => void): void => {
      const t = setInterval(() => {
        if (document.documentElement.dataset.acceso !== 'abierto' || document.querySelector('.fechario[data-reloj="comprobando"]')) return;
        clearInterval(t);
        setTimeout(fn, 400);
      }, 200);
    };
    if (escena) esperarPlana(() => void descubrir(escena));
    else if (regalo) esperarPlana(() => {
      marcarHito(regalo);
      regalar(regalo);
    });
    (globalThis as Record<string, unknown>).__descubrir = (id: IdNavidad) => descubrir(id);
  }
}
