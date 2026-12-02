/**
 * Cierre temporal por obras. El <head> lo enciende con el reloj del dispositivo
 * para no enseñar nada antes de tiempo; aquí manda la hora de red: si el
 * dispositivo va adelantado, la pantalla vuelve a cerrar, y la cuenta atrás
 * avanza con el reloj verificado (performance.now), no con el del sistema.
 */
import { CLAVE_BLOQUEO_ACEPTADO, FIN_BLOQUEO_MS } from '../lib/bloqueo';
import { sincronizarReloj, type Reloj } from '../lib/tiempo';

const REINTENTO_MS = 15_000;

const dos = (n: number): string => String(n).padStart(2, '0');

function aceptado(): boolean {
  try {
    return localStorage.getItem(CLAVE_BLOQUEO_ACEPTADO) === '1';
  } catch {
    return false;
  }
}

function recordarAceptado(): void {
  try {
    localStorage.setItem(CLAVE_BLOQUEO_ACEPTADO, '1');
  } catch {
    /* sin almacenamiento: volverá a ver el mensaje */
  }
}

export function iniciarBloqueo(): void {
  const html = document.documentElement;
  const encontrada = document.querySelector<HTMLElement>('[data-bloqueo-pantalla]');
  if (!encontrada) return;
  const pantalla: HTMLElement = encontrada;
  // En desarrollo no estorba, salvo que se pida con ?bloqueo=1.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('bloqueo') !== '1') {
    delete html.dataset.bloqueo;
    return;
  }

  const $ = <T extends HTMLElement>(sel: string): T => pantalla.querySelector<T>(sel)!;
  const horas = $('[data-bloqueo-h]');
  const minutos = $('[data-bloqueo-m]');
  const segundos = $('[data-bloqueo-s]');
  const reloj = $('[data-bloqueo-reloj]');
  const conexion = $('[data-bloqueo-conexion]');
  const mensaje = $('[data-bloqueo-mensaje]');
  const aceptar = $<HTMLButtonElement>('[data-bloqueo-aceptar]');
  const cara = $('[data-bloqueo-cara]');
  const plana = document.querySelector<HTMLElement>('.plana');
  const acceso = document.querySelector<HTMLElement>('.acceso');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let hora: Reloj | null = null;
  let tic = 0;
  let ultimoIntento = 0;

  function pintar(): void {
    const ahora = hora?.verificado ? hora.ahoraMs()! : Date.now();
    const resta = Math.max(0, FIN_BLOQUEO_MS - ahora);
    const seg = Math.ceil(resta / 1000);
    horas.textContent = dos(Math.floor(seg / 3600));
    minutos.textContent = dos(Math.floor((seg % 3600) / 60));
    segundos.textContent = dos(seg % 60);
    reloj.setAttribute('aria-label', `Faltan ${Math.floor(seg / 3600)} horas y ${Math.floor((seg % 3600) / 60)} minutos`);
    if (resta > 0) return;
    // Llegó a cero: con hora verificada se abre ya; sin ella, se confirma con la red.
    if (hora?.verificado) desactivar();
    else if (performance.now() - ultimoIntento > 5000) void sincronizar();
  }

  function activar(): void {
    html.dataset.bloqueo = 'activo';
    if (plana) plana.inert = true;
    if (acceso) acceso.inert = true;
    if (!aceptado() && cara.hidden) mensaje.hidden = false;
    pintar();
    if (!tic) tic = window.setInterval(pintar, 250);
    if (!mensaje.hidden) aceptar.focus({ preventScroll: true });
  }

  function desactivar(): void {
    if (tic) clearInterval(tic);
    tic = 0;
    const terminar = (): void => {
      delete html.dataset.bloqueo;
      pantalla.classList.remove('bloqueo--sale');
      // La plana sigue cerrada solo si todavía falta la clave.
      if (plana) plana.inert = html.dataset.acceso === 'cerrado';
      if (acceso) acceso.inert = false;
    };
    if (html.dataset.bloqueo !== 'activo') {
      terminar();
      return;
    }
    pantalla.classList.add('bloqueo--sale');
    setTimeout(terminar, reducido ? 0 : 450);
  }

  /** La hora de red decide; sin red, solo abre si la última hora verificada ya pasó la medianoche. */
  function decidir(): void {
    if (hora?.verificado) {
      conexion.hidden = true;
      if (hora.ahoraMs()! >= FIN_BLOQUEO_MS) desactivar();
      else activar();
      return;
    }
    const recordada = hora?.fuente === 'memoria' ? hora.ahoraMs() : null;
    if (recordada !== null && recordada >= FIN_BLOQUEO_MS) {
      desactivar();
      return;
    }
    if (recordada !== null || Date.now() < FIN_BLOQUEO_MS) {
      activar();
      conexion.hidden = false;
      setTimeout(() => void sincronizar(), REINTENTO_MS);
      return;
    }
    // Sin ninguna referencia y con el dispositivo ya pasado: no hay con qué comprobar.
    desactivar();
  }

  async function sincronizar(): Promise<void> {
    ultimoIntento = performance.now();
    hora = await sincronizarReloj({ urlServidor: import.meta.env.BASE_URL });
    decidir();
  }

  aceptar.addEventListener('click', () => {
    recordarAceptado();
    mensaje.hidden = true;
    cara.hidden = false;
    cara.classList.remove('bloqueo__cara--sale');
    setTimeout(
      () => {
        cara.classList.add('bloqueo__cara--sale');
        setTimeout(() => (cara.hidden = true), reducido ? 0 : 260);
      },
      reducido ? 1600 : 2200,
    );
  });

  if (html.dataset.bloqueo === 'activo') activar();
  void sincronizar();
}
