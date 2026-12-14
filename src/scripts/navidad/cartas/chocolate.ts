/**
 * La carta del chocolate: la taza en 3D con la espuma escrita; «Revolverlo»
 * mete la cuchara, la espuma se reescribe y sale otra cifra del código del
 * día 24. Al volver a abrirla, ya está revuelto.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { cuponCifra } from '../../regalos';
import { sonar } from '../../sonido';
import { acciones, boton, el, objeto3d, rotulo, type De, type Piezas } from './comun';

/** Revuelto o no viaja con el progreso (y con el enlace de respaldo). */
function leerRevuelto(dia: number): boolean {
  return estadoSorpresa(dia).revuelto === true;
}

function guardarRevuelto(dia: number): void {
  marcarSorpresa(dia, { revuelto: true });
}

const RESPALDO =
  '<ellipse cx="50" cy="84" rx="40" ry="9" fill="#f5d223" stroke="#141414" stroke-width="3"/>' +
  '<path d="M22 34H78L75 80Q50 88 25 80Z" fill="#1ba3dc" stroke="#141414" stroke-width="3"/>' +
  '<path d="M77 44Q95 46 92 60Q89 72 76 70" fill="none" stroke="#141414" stroke-width="7"/><path d="M77 44Q95 46 92 60Q89 72 76 70" fill="none" stroke="#1ba3dc" stroke-width="3.5"/>' +
  '<ellipse cx="50" cy="34" rx="28" ry="7" fill="#7a3f1d" stroke="#141414" stroke-width="3"/><ellipse cx="50" cy="34" rx="20" ry="4.5" fill="#e7e1cf"/>' +
  '<circle cx="34" cy="52" r="4" fill="#f2eee2"/><circle cx="52" cy="62" r="4" fill="#f2eee2"/><circle cx="66" cy="48" r="4" fill="#f2eee2"/><circle cx="40" cy="72" r="4" fill="#f2eee2"/>' +
  '<path d="M40 24Q34 16 40 10M52 24Q46 15 53 7M62 24Q57 17 62 11" fill="none" stroke="#141414" stroke-width="2.5" stroke-linecap="round"/>';

export function pintar(s: De<'chocolate'>, dia: number, _piezas: Piezas): HTMLElement[] {
  // Si ya destapó la cifra, el chocolate ya se revolvió (aunque sea en otro equipo).
  let revuelto = leerRevuelto(dia) || estadoSorpresa(dia).rascado === true;

  const { figura, listo } = objeto3d({
    etiqueta: 'Tu chocolate caliente: una taza de lunares con la espuma escrita a mano. Gírala con el dedo, el ratón o las flechas.',
    pista: 'Gira la taza con el dedo',
    respaldo: RESPALDO,
    montar: async (lienzo) => {
      const { montarChocolate } = await import('../objetos/chocolate');
      return montarChocolate(lienzo, { texto: revuelto ? s.despues : s.espuma });
    },
  });

  const espuma = el('p', 'chocolate-espuma');
  espuma.setAttribute('aria-live', 'polite');
  const dice = (texto: string): void => espuma.replaceChildren(el('span', 'chocolate-espuma__dice', 'La espuma dice'), el('span', 'chocolate-espuma__texto', texto));
  dice(revuelto ? s.despues : s.espuma);

  const cupon = cuponCifra(s.cifra.valor, dia, 'el chocolate');
  cupon.hidden = !revuelto;
  const revolver = boton('Revolverlo', 'boton boton--cartela chocolate-revolver');
  revolver.hidden = revuelto;

  revolver.addEventListener('click', async () => {
    if (revuelto) return;
    revuelto = true;
    revolver.disabled = true;
    guardarRevuelto(dia);
    sonar('rascar');
    const montado = await listo;
    if (montado) await montado.revolver(s.espuma, s.despues, movimientoReducido());
    dice(s.despues);
    revolver.hidden = true;
    cupon.hidden = false;
    cupon.classList.add('chocolate-cupon--llega');
    sonar('acierto');
    cupon.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    cupon.scrollIntoView({ block: 'nearest', behavior: movimientoReducido() ? 'auto' : 'smooth' });
  });

  return [rotulo('Tu chocolate caliente'), figura, espuma, acciones(revolver), cupon];
}
