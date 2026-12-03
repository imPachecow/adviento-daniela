/**
 * Álbum de estampillas: cada día abierto deja una estampilla con su dibujo.
 */
import { leerProgreso } from '../lib/progreso';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const TOTAL = 24;
const DURACION = 220;
const ESCALON = 30;

function rotacion(dia: number): number {
  return ((dia * 5 + 1) % 5) - 2;
}

function clonarLamina(vineta: HTMLElement): HTMLElement | null {
  const lamina = vineta.querySelector('.vineta__lamina');
  if (!lamina) return null;
  const copia = lamina.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
  copia
    .querySelectorAll('.vineta__lapiz, .vineta__boceto, .vineta__vistazo, .vineta__rayos, .vineta__estallido, .vineta__bocadillo')
    .forEach((n) => n.remove());
  for (const svg of copia.querySelectorAll('.garabato svg')) {
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }
  return copia;
}

function diasAbiertos(): Set<number> {
  const dias = new Set(leerProgreso().abiertos);
  if (import.meta.env.DEV) {
    for (const parte of new URLSearchParams(location.search).get('leidas')?.split(',') ?? []) {
      const [a, b] = parte.split('-').map((x) => Number(x.trim()));
      if (!Number.isInteger(a)) continue;
      const fin = Number.isInteger(b) ? b! : a!;
      for (let n = Math.max(1, a!); n <= Math.min(TOTAL, fin); n++) dias.add(n);
    }
  }
  return dias;
}

export function iniciarAlbum(): void {
  const dialogo = document.querySelector<HTMLDialogElement>('[data-album]');
  if (!dialogo) return;

  const rejilla = dialogo.querySelector<HTMLElement>('[data-album-rejilla]');
  const cuenta = dialogo.querySelector<HTMLElement>('[data-album-cuenta]');
  const completo = dialogo.querySelector<HTMLElement>('[data-album-completo]');
  const cerrar = dialogo.querySelector<HTMLButtonElement>('[data-album-cerrar]');
  const titulo = dialogo.querySelector<HTMLElement>('#album-titulo');
  if (!rejilla || !cuenta || !completo || !cerrar || !titulo) return;

  const dlg = dialogo;
  const grid = rejilla;
  const cuentaEl = cuenta;
  const completoEl = completo;
  const tituloEl = titulo;

  let botonAbrir: HTMLButtonElement | null = null;
  let origen: HTMLElement | null = null;
  let cerrarSinFoco = false;

  document.querySelectorAll<HTMLButtonElement>('[data-album-abrir]').forEach((b) => {
    botonAbrir = b;
  });

  document.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-album-abrir]');
    if (!btn) return;
    botonAbrir = btn;
    abrir(btn);
  });

  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    cerrarAlbum();
  });
  cerrar.addEventListener('click', () => cerrarAlbum());

  function crearHueco(dia: number): HTMLElement {
    const celda = document.createElement('div');
    celda.className = 'album__celda album__celda--hueco';
    celda.setAttribute('aria-hidden', 'true');
    const marco = document.createElement('span');
    marco.className = 'album__hueco-marco';
    marco.setAttribute('aria-hidden', 'true');
    const num = document.createElement('span');
    num.className = 'album__numeral album__numeral--boceto';
    num.textContent = String(dia);
    celda.append(marco, num);
    return celda;
  }

  function crearEstampilla(dia: number): HTMLButtonElement {
    const giro = rotacion(dia);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'album__estampilla';
    btn.dataset.dia = String(dia);
    btn.setAttribute('aria-label', `Día ${dia}, abrir carta`);

    const cuerpo = document.createElement('span');
    cuerpo.className = 'album__estampilla-cuerpo';
    cuerpo.style.setProperty('--giro', `${giro}deg`);

    const ventana = document.createElement('span');
    ventana.className = 'album__estampilla-ventana';

    const arte = document.createElement('span');
    arte.className = 'album__estampilla-arte';
    arte.dataset.estado = 'leida';

    const vineta = document.querySelector<HTMLElement>(`button.vineta[data-dia="${dia}"]`);
    if (vineta) {
      const estilo = vineta.getAttribute('style');
      if (estilo) arte.setAttribute('style', estilo);
      if (vineta.dataset.estado) arte.dataset.estado = vineta.dataset.estado;
      const lamina = clonarLamina(vineta);
      if (lamina) arte.appendChild(lamina);
    }

    ventana.appendChild(arte);

    const num = document.createElement('span');
    num.className = 'album__numeral';
    num.textContent = String(dia);

    cuerpo.append(ventana, num);
    btn.appendChild(cuerpo);

    btn.addEventListener('click', () => {
      cerrarSinFoco = true;
      cerrarAlbum();
      document.querySelector<HTMLButtonElement>(`button.vineta[data-dia="${dia}"]`)?.click();
    });
    return btn;
  }

  function construirRejilla(reducido: boolean): HTMLButtonElement[] {
    grid.replaceChildren();
    const abiertos = diasAbiertos();
    const estampillas: HTMLButtonElement[] = [];

    for (let dia = 1; dia <= TOTAL; dia++) {
      if (abiertos.has(dia)) {
        const est = crearEstampilla(dia);
        const cuerpo = est.querySelector<HTMLElement>('.album__estampilla-cuerpo');
        if (!reducido && cuerpo) {
          cuerpo.style.opacity = '0';
          cuerpo.style.transform = 'scale(0.6) rotate(8deg)';
        }
        estampillas.push(est);
        grid.appendChild(est);
      } else {
        grid.appendChild(crearHueco(dia));
      }
    }

    const n = [...abiertos].filter((d) => d >= 1 && d <= TOTAL).length;
    cuentaEl.textContent = `${n} de ${TOTAL} estampillas`;
    completoEl.hidden = n < TOTAL;
    return estampillas;
  }

  function animarEstampillas(estampillas: HTMLButtonElement[]): void {
    if (estampillas.length === 0) return;
    sonar('sello');
    for (let i = 0; i < estampillas.length; i++) {
      const cuerpo = estampillas[i]!.querySelector<HTMLElement>('.album__estampilla-cuerpo');
      if (!cuerpo) continue;
      const giro = cuerpo.style.getPropertyValue('--giro') || '0deg';
      if (typeof cuerpo.animate !== 'function') {
        cuerpo.style.opacity = '1';
        cuerpo.style.transform = `rotate(${giro})`;
        continue;
      }
      const anim = cuerpo.animate(
        [
          { opacity: 0, transform: 'scale(0.6) rotate(8deg)' },
          { opacity: 1, transform: `scale(1) rotate(${giro})` },
        ],
        { duration: DURACION, easing: SALIDA, fill: 'forwards', delay: i * ESCALON },
      );
      void anim.finished.then(() => {
        cuerpo.style.opacity = '1';
        cuerpo.style.transform = `rotate(${giro})`;
      });
    }
  }

  function abrir(desde: HTMLElement): void {
    origen = desde;
    const reducido = movimientoReducido();
    const estampillas = construirRejilla(reducido);
    dlg.showModal();
    tituloEl.focus({ preventScroll: true });
    if (!reducido) animarEstampillas(estampillas);
    else if (estampillas.length > 0) sonar('sello');
  }

  dlg.addEventListener('close', () => {
    grid.replaceChildren();
    const btn = cerrarSinFoco ? null : (origen ?? botonAbrir);
    cerrarSinFoco = false;
    origen = null;
    if (!btn) return;
    btn.focus({ preventScroll: true });
  });

  function cerrarAlbum(): void {
    if (!dlg.open) return;
    dlg.close();
  }
}