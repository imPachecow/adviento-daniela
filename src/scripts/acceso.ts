/**
 * Pantalla de clave: enlace con el DOM y el estado en <html data-acceso>.
 */
import { concederAcceso, esClave } from '../lib/acceso';

const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SALIDA_MS = REDUCIDO ? 180 : 420;

function plana(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.plana');
}

function cerrado(): boolean {
  return document.documentElement.dataset.acceso !== 'abierto';
}

function aplicarInert(): void {
  const p = plana();
  if (!p) return;
  if (cerrado()) p.inert = true;
  else p.inert = false;
}

function focoPlana(): void {
  const titulo = document.querySelector<HTMLElement>('.cabecera__titulo');
  if (titulo) {
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
  }
}

function abrir(): void {
  document.documentElement.dataset.acceso = 'abierto';
  aplicarInert();
  focoPlana();
}

async function enviar(form: HTMLFormElement, pantalla: HTMLElement, error: HTMLElement, campo: HTMLInputElement): Promise<void> {
  const boton = form.querySelector<HTMLButtonElement>('[data-acceso-enviar]');
  boton?.setAttribute('disabled', 'true');
  const valor = campo.value;
  if (await esClave(valor)) {
    error.hidden = true;
    concederAcceso();
    const clase = REDUCIDO ? 'acceso--saliendo-funde' : 'acceso--saliendo';
    pantalla.classList.add(clase);
    await new Promise<void>((r) => setTimeout(r, SALIDA_MS));
    abrir();
    pantalla.remove();
    return;
  }
  error.hidden = false;
  boton?.removeAttribute('disabled');
  campo.focus({ preventScroll: true });
}

export function iniciarAcceso(): void {
  aplicarInert();
  if (!cerrado()) return;

  const pantalla = document.querySelector<HTMLElement>('[data-acceso-pantalla]');
  const form = document.querySelector<HTMLFormElement>('[data-acceso-form]');
  const campo = document.querySelector<HTMLInputElement>('#acceso-clave');
  const error = document.querySelector<HTMLElement>('[data-acceso-error]');
  if (!pantalla || !form || !campo || !error) return;

  campo.focus({ preventScroll: true });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void enviar(form, pantalla, error, campo);
  });
}