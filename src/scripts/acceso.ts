/**
 * Pantalla de clave: enlace con el DOM y el estado en <html data-acceso>.
 */
import { concederAcceso, esClave } from '../lib/acceso';

const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SALIDA_MS = REDUCIDO ? 180 : 420;
const EXITO_MS = REDUCIDO ? 180 : 400;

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

function tiemblaCampo(campo: HTMLInputElement): void {
  campo.classList.remove('acceso__campo--tiembla');
  void campo.offsetWidth;
  campo.classList.add('acceso__campo--tiembla');
  campo.addEventListener(
    'animationend',
    () => {
      campo.classList.remove('acceso__campo--tiembla');
    },
    { once: true },
  );
}

async function celebrarExito(pantalla: HTMLElement): Promise<void> {
  const sello = pantalla.querySelector<HTMLElement>('[data-acceso-sello]');
  const selloTexto = sello?.querySelector<HTMLElement>('.acceso__sello-texto');
  const exito = pantalla.querySelector<HTMLElement>('[data-acceso-exito]');
  if (selloTexto) selloTexto.textContent = '¡BIENVENIDA!';
  sello?.classList.add('acceso__sello--bienvenida');

  if (!exito) {
    await new Promise<void>((r) => setTimeout(r, EXITO_MS));
    return;
  }

  exito.hidden = false;
  if (REDUCIDO) {
    await new Promise<void>((r) => setTimeout(r, EXITO_MS));
    exito.classList.add('acceso__exito--sale');
    await new Promise<void>((r) => setTimeout(r, SALIDA_MS));
    return;
  }

  await new Promise<void>((r) => setTimeout(r, EXITO_MS));
  exito.classList.add('acceso__exito--sale');
  await new Promise<void>((r) => setTimeout(r, REDUCIDO ? 0 : 220));
}

function enlazarTeclado(pantalla: HTMLElement): () => void {
  const vv = window.visualViewport;
  if (!vv) return () => {};

  const sync = (): void => {
    const teclado = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    pantalla.style.top = `${vv.offsetTop}px`;
    pantalla.style.height = `${vv.height}px`;
    pantalla.style.bottom = 'auto';
    pantalla.style.setProperty('--acceso-teclado', `${teclado}px`);
    pantalla.classList.toggle('acceso--teclado', teclado > 24);
  };

  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
  sync();

  return () => {
    vv.removeEventListener('resize', sync);
    vv.removeEventListener('scroll', sync);
    pantalla.style.removeProperty('top');
    pantalla.style.removeProperty('height');
    pantalla.style.removeProperty('bottom');
    pantalla.style.removeProperty('--acceso-teclado');
    pantalla.classList.remove('acceso--teclado');
  };
}

async function enviar(
  form: HTMLFormElement,
  pantalla: HTMLElement,
  error: HTMLElement,
  campo: HTMLInputElement,
  soltarTeclado: () => void,
): Promise<void> {
  const boton = form.querySelector<HTMLButtonElement>('[data-acceso-enviar]');
  boton?.setAttribute('disabled', 'true');
  const valor = campo.value;
  if (await esClave(valor)) {
    error.hidden = true;
    concederAcceso();
    await celebrarExito(pantalla);
    const clase = REDUCIDO ? 'acceso--saliendo-funde' : 'acceso--saliendo';
    pantalla.classList.add(clase);
    await new Promise<void>((r) => setTimeout(r, SALIDA_MS));
    abrir();
    soltarTeclado();
    pantalla.remove();
    return;
  }
  error.hidden = false;
  tiemblaCampo(campo);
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

  const soltarTeclado = enlazarTeclado(pantalla);

  campo.focus({ preventScroll: true });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void enviar(form, pantalla, error, campo, soltarTeclado);
  });
}