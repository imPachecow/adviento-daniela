/**
 * Tira de «¡Novedades!»: explica una sola vez por dispositivo lo nuevo del
 * calendario.
 */
import { sonar } from './sonido';
import { movimientoReducido } from './imprenta';

const CLAVE = 'adviento-daniela:novedades:v1';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const ESPERA_TRAS_LISTO = 1200;
const ENTRE_VINETAS = 280;
const ESPERA_DIALOGO_LIBRE = 1000;

function paginaLista(): boolean {
  const html = document.documentElement;
  return html.dataset.acceso === 'abierto' && !html.hasAttribute('data-bloqueo');
}

function buscarDialogo(): HTMLDialogElement | null {
  const encontrado = document.getElementById('novedades');
  return encontrado instanceof HTMLDialogElement ? encontrado : null;
}

function hayOtroDialogoAbierto(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

export function iniciarNovedades(): void {
  if (localStorage.getItem(CLAVE) === '1') return;

  let programado: ReturnType<typeof setTimeout> | undefined;
  let abierto = false;

  const limpiarEspera = (): void => {
    if (programado !== undefined) {
      clearTimeout(programado);
      programado = undefined;
    }
  };

  const marcarVisto = (): void => {
    localStorage.setItem(CLAVE, '1');
  };

  const cerrarDialogo = (): void => {
    const dialogo = buscarDialogo();
    if (!dialogo?.open) return;
    marcarVisto();
    const reducido = movimientoReducido();
    if (typeof dialogo.animate === 'function') {
      const hoja = dialogo.querySelector('.novedades__hoja');
      const salida = reducido
        ? dialogo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'linear', fill: 'forwards' })
        : hoja?.animate(
            [{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: 'translateY(8px) scale(0.99)' }],
            { duration: 160, easing: 'cubic-bezier(0.7, 0, 0.84, 0)', fill: 'forwards' },
          );
      void (salida ?? dialogo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }))
        .finished.catch(() => undefined)
        .then(() => {
          if (dialogo.isConnected) dialogo.close();
          salida?.cancel();
        });
    } else if (dialogo.isConnected) {
      dialogo.close();
    }
  };

  async function imprimirPaneles(dialogo: HTMLDialogElement): Promise<void> {
    const reducido = movimientoReducido();
    const paneles = [...dialogo.querySelectorAll<HTMLElement>('[data-novedades-panel]')];
    for (const panel of paneles) {
      panel.hidden = false;
      if (typeof panel.animate !== 'function') {
        await new Promise((r) => setTimeout(r, ENTRE_VINETAS));
        continue;
      }
      const anim = panel.animate(
        reducido
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ opacity: 0, transform: 'translateY(10px) scale(0.985)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
        { duration: reducido ? 120 : 220, easing: SALIDA, fill: 'both' },
      );
      await Promise.race([anim.finished.catch(() => undefined), new Promise((r) => setTimeout(r, ENTRE_VINETAS + 220))]);
    }
  }

  function programarReintentoDialogoLibre(): void {
    if (programado !== undefined) return;
    programado = setTimeout(() => {
      programado = undefined;
      void abrirTira();
    }, ESPERA_DIALOGO_LIBRE);
  }

  async function abrirTira(): Promise<void> {
    if (abierto || localStorage.getItem(CLAVE) === '1' || !paginaLista()) return;

    if (hayOtroDialogoAbierto()) {
      programarReintentoDialogoLibre();
      return;
    }

    const dialogo = buscarDialogo();
    if (!dialogo?.isConnected || dialogo.open) return;

    abierto = true;
    limpiarEspera();

    dialogo.querySelectorAll<HTMLElement>('[data-novedades-panel]').forEach((p) => {
      p.hidden = true;
    });

    sonar('papel');
    try {
      if (!dialogo.isConnected || dialogo.open || hayOtroDialogoAbierto()) {
        abierto = false;
        if (hayOtroDialogoAbierto()) programarReintentoDialogoLibre();
        return;
      }
      dialogo.showModal();
    } catch {
      abierto = false;
      return;
    }

    dialogo.querySelector<HTMLElement>('.novedades__titulo')?.focus({ preventScroll: true });

    const reducido = movimientoReducido();
    const hoja = dialogo.querySelector('.novedades__hoja');
    if (hoja && typeof hoja.animate === 'function') {
      hoja.animate(
        reducido
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ opacity: 0, transform: 'translateY(10px) scale(0.985)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
        { duration: reducido ? 120 : 220, easing: SALIDA, fill: 'both' },
      );
    }

    await imprimirPaneles(dialogo);
  }

  function intentarAbrir(alListo = false): void {
    if (abierto || localStorage.getItem(CLAVE) === '1') return;
    if (!paginaLista()) {
      limpiarEspera();
      return;
    }
    limpiarEspera();
    const retraso = alListo ? ESPERA_TRAS_LISTO : 0;
    programado = setTimeout(() => {
      programado = undefined;
      void abrirTira();
    }, retraso);
  }

  const dialogoInicial = buscarDialogo();
  if (dialogoInicial) {
    dialogoInicial.querySelector<HTMLButtonElement>('[data-novedades-cerrar]')?.addEventListener('click', cerrarDialogo);
    dialogoInicial.addEventListener('cancel', (e) => {
      e.preventDefault();
      cerrarDialogo();
    });
    dialogoInicial.addEventListener('close', () => {
      abierto = false;
      buscarDialogo()
        ?.querySelectorAll('[data-novedades-panel]')
        .forEach((p) => p.getAnimations().forEach((a) => a.cancel()));
    });
  }

  new MutationObserver(() => intentarAbrir(true)).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-acceso', 'data-bloqueo'],
  });

  if (paginaLista()) intentarAbrir(true);
}