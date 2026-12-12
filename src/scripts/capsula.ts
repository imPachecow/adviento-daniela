/**
 * La cápsula del tiempo: modal con su críptico (src/components/Capsula.astro).
 * Descifrado → «Enviar carta» con su correo → queda sellada. El envío abre
 * WhatsApp con el correo para que el autor programe la carta desde el suyo.
 * Estado en progreso.sorpresas[CAPSULA.estado]: descifrado y canjeado (sellada).
 */
import { CAPSULA } from '../data/secretos';
import { estadoSorpresa, marcarSorpresa } from '../lib/progreso';
import { montarCriptico } from './criptico';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

let enlazado = false;

function dialogo(): HTMLDialogElement | null {
  return document.querySelector<HTMLDialogElement>('dialog[data-capsula]');
}

function pintarPasos(dlg: HTMLDialogElement): void {
  const estado = estadoSorpresa(CAPSULA.estado);
  const sellada = estado.canjeado !== undefined;
  dlg.querySelector<HTMLElement>('[data-capsula-envio]')!.hidden = sellada || !estado.descifrado;
  dlg.querySelector<HTMLElement>('[data-capsula-sellada]')!.hidden = !sellada;
  dlg.querySelector<HTMLElement>('[data-capsula-cripto]')!.hidden = sellada;
  dlg.querySelector<HTMLElement>('[data-capsula-paso="cripto"]')!.hidden = sellada;
}

function enlazar(dlg: HTMLDialogElement): void {
  if (enlazado) return;
  enlazado = true;
  const cerrar = (): void => dlg.close();
  dlg.querySelector('[data-capsula-cerrar]')?.addEventListener('click', cerrar);
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    cerrar();
  });
  dlg.addEventListener('close', () => dlg.querySelector('[data-capsula-cripto]')?.replaceChildren());

  const form = dlg.querySelector<HTMLFormElement>('[data-capsula-envio]')!;
  const campo = dlg.querySelector<HTMLInputElement>('#capsula-correo')!;
  const aviso = dlg.querySelector<HTMLElement>('[data-capsula-aviso]')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const correo = campo.value.trim();
    if (!campo.checkValidity() || !correo) {
      aviso.textContent = 'Escribe un correo válido.';
      return;
    }
    const fecha = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
    marcarSorpresa(CAPSULA.estado, { canjeado: fecha });
    const texto = `Sellé la cápsula del tiempo 💌 Mándame la carta el ${CAPSULA.abre.split('-').reverse().join('/')} a: ${correo}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    pintarPasos(dlg);
    sonar('sello');
    setTimeout(() => sonar('campana'), 180);
    const sello = dlg.querySelector<HTMLElement>('.capsula-modal__sello');
    if (sello && !movimientoReducido() && typeof sello.animate === 'function') {
      sello.animate([{ opacity: 0, transform: 'scale(2) rotate(-14deg)' }, { opacity: 1, transform: 'rotate(-6deg)' }], {
        duration: 380,
        easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)',
        fill: 'backwards',
      });
    }
  });
}

export function abrirCapsula(): void {
  const dlg = dialogo();
  if (!dlg || dlg.open) return;
  enlazar(dlg);
  const lugar = dlg.querySelector<HTMLElement>('[data-capsula-cripto]')!;
  lugar.replaceChildren(
    montarCriptico(CAPSULA.criptico, {
      resuelta: Boolean(estadoSorpresa(CAPSULA.estado).descifrado),
      pie: 'Eso dice la cápsula.',
      alResolver: () => {
        marcarSorpresa(CAPSULA.estado, { descifrado: true });
        pintarPasos(dlg);
      },
    }),
  );
  pintarPasos(dlg);
  dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelector<HTMLElement>('#capsula-titulo')?.focus({ preventScroll: true });
  sonar('papel');
  const hoja = dlg.querySelector<HTMLElement>('.capsula-modal__hoja');
  if (hoja && !movimientoReducido() && typeof hoja.animate === 'function') {
    hoja.animate([{ opacity: 0, transform: 'translateY(14px) scale(0.98)' }, { opacity: 1, transform: 'none' }], {
      duration: 260,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
  }
}
