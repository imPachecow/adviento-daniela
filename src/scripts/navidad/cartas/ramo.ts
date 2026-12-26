/** La carta del día 25: el ramo en 3D que florece, «Que florezca otra vez» y la foto. */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { sonar } from '../../sonido';
import { acciones, boton, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const RESPALDO =
  '<path d="M30 52L50 96L70 52Z" fill="#e7e1cf" stroke="#141414" stroke-width="3"/>' +
  '<path d="M36 60H64M40 68H60M44 76H56" stroke="#141414" stroke-width="1.5"/>' +
  '<path d="M42 82Q50 78 58 82" stroke="#e4372c" stroke-width="5" fill="none"/>' +
  '<g stroke="#141414" stroke-width="2">' +
  '<circle cx="34" cy="44" r="10" fill="#ef8a86"/><circle cx="66" cy="44" r="10" fill="#ef8a86"/>' +
  '<circle cx="44" cy="52" r="8" fill="#f2adb2"/><circle cx="58" cy="52" r="8" fill="#f2adb2"/>' +
  '<path d="M50 14L55 30L68 26L58 37L66 48L50 42L34 48L42 37L32 26L45 30Z" fill="#f6f1e4"/>' +
  '<path d="M30 22L33 32L42 30L35 37L39 45L30 41L21 45L25 37L18 30L27 32Z" fill="#e2507f"/>' +
  '<path d="M70 22L73 32L82 30L75 37L79 45L70 41L61 45L65 37L58 30L67 32Z" fill="#e2507f"/>' +
  '</g>';

export function pintar(s: De<'ramo'>, dia: number, _piezas: Piezas): HTMLElement[] {
  const { figura, listo } = objeto3d({
    etiqueta: `Un ramo de lirios blancos y rosados, rosas inglesas y peonías, envuelto en papel de periódico con una cinta roja y una tarjeta: «${s.tarjeta}», firmada «${s.firma}». Deslízalo con el dedo, el ratón o las flechas para darle vueltas.`,
    pista: 'Deslízalo para darle vueltas · toca una flor',
    respaldo: RESPALDO,
    montar: async (lienzo) =>
      (await import('../objetos/ramo')).montarRamo(lienzo, {
        tarjeta: s.tarjeta,
        firma: s.firma,
        rapido: estadoSorpresa(dia).florecido === true,
        alFlorecer: () => marcarSorpresa(dia, { florecido: true }),
      }),
  });
  figura.classList.add('objeto3d--ramo');

  const otraVez = boton('Que florezca otra vez');
  otraVez.disabled = true;
  void listo.then((m) => {
    if (!m) {
      otraVez.hidden = true;
      return;
    }
    otraVez.disabled = false;
    otraVez.addEventListener('click', () => {
      sonar('papel');
      m.florecer();
    });
  });

  return [rotulo('Un ramo para ti'), figura, acciones(otraVez, guardarComoImagen(listo, 'Un ramo para ti', 'ramo-de-navidad.png'))];
}
