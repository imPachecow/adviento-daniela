import { alternarSonido, sonar, sonidoActivo } from './sonido';

function pintarBoton(btn: HTMLElement): void {
  const on = sonidoActivo();
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', on ? 'Sonido activado' : 'Sonido desactivado');
}

/** Conecta el botón de cabecera [data-sonido-alternar] por delegación. */
export function iniciarSonidoBoton(): void {
  document.addEventListener(
    'click',
    (e) => {
      const origen = e.target;
      if (!(origen instanceof Element)) return;
      const btn = origen.closest('[data-sonido-alternar]');
      if (!(btn instanceof HTMLElement)) return;
      const estaba = sonidoActivo();
      const activo = alternarSonido();
      pintarBoton(btn);
      if (!estaba && activo) sonar('clavija');
    },
    true,
  );

  const btn = document.querySelector<HTMLElement>('[data-sonido-alternar]');
  if (btn) pintarBoton(btn);
}