/**
 * Diálogo de la última viñeta: el día 24 no se gana con retos ni se adelanta,
 * se abre con la contraseña (src/lib/clave24.ts). Al acertar, la plana sigue
 * el mismo camino que al ganar un reto (marca el día y lo imprime).
 */
import { DIA_SELLADO, RESUMEN_DIA24, esClave24 } from '../lib/clave24';
import { marcarAbierto } from '../lib/progreso';
import { sonar } from './sonido';

export interface Sellado {
  abrir(boton: HTMLElement): void;
}

export function crearSellado(dialogo: HTMLDialogElement, alAbrir: (dia: number, boton: HTMLElement) => void): Sellado {
  const form = dialogo.querySelector<HTMLFormElement>('[data-sellado-form]')!;
  const campo = dialogo.querySelector<HTMLInputElement>('#sellado-clave')!;
  const error = dialogo.querySelector<HTMLElement>('[data-sellado-error]')!;
  const enviar = dialogo.querySelector<HTMLButtonElement>('[data-sellado-enviar]')!;
  let origen: HTMLElement | null = null;

  function abrir(boton: HTMLElement): void {
    if (dialogo.open) return;
    origen = boton;
    campo.value = '';
    error.hidden = true;
    enviar.disabled = false;
    dialogo.showModal();
    campo.focus({ preventScroll: true });
  }

  async function resolver(acierto: Promise<boolean>): Promise<void> {
    enviar.disabled = true;
    const ok = await acierto;
    enviar.disabled = false;
    if (!dialogo.open || !origen) return;
    if (!ok) {
      error.hidden = true;
      void error.offsetWidth; // vuelve a estampar el «¡NOP!» en cada intento
      error.hidden = false;
      sonar('sello');
      sonar('fallo');
      campo.select();
      return;
    }
    const boton = origen;
    origen = null;
    dialogo.close();
    marcarAbierto(DIA_SELLADO);
    alAbrir(DIA_SELLADO, boton);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!enviar.disabled) void resolver(esClave24(campo.value));
  });
  dialogo.querySelector('[data-sellado-cerrar]')!.addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => {
    origen?.focus({ preventScroll: true });
    origen = null;
  });

  // Solo desarrollo: las pruebas recorren el acierto sin escribir la contraseña en el repositorio.
  if (import.meta.env.DEV) {
    (globalThis as Record<string, unknown>).__abrirDia24ConResumen = (resumen: string) =>
      void resolver(Promise.resolve(resumen === RESUMEN_DIA24));
  }

  return { abrir };
}
