/**
 * Las sorpresas de los secretos de Navidad dentro de su carta: cada una trae
 * su objeto en 3D (que se gira con el dedo o el ratón) y, según el regalo, un
 * cupón, la playlist o una cifra del día 24. Cada carta vive en cartas/<id>.ts;
 * el 3D (three.js) se carga solo cuando la carta se abre.
 */
import * as bolaNieve from './cartas/bola-nieve';
import * as cajaMusica from './cartas/caja-musica';
import * as chocolate from './cartas/chocolate';
import type { De, Piezas } from './cartas/comun';
import * as esfera from './cartas/esfera';
import * as guirnalda from './cartas/guirnalda';
import * as media from './cartas/media';
import * as muerdago from './cartas/muerdago';
import * as trineo from './cartas/trineo';

export type { Piezas } from './cartas/comun';
export type SorpresaNavidad = De<'bola-nieve' | 'postal-luces' | 'muerdago' | 'trineo' | 'caja-musica' | 'esfera' | 'media' | 'chocolate'>;

export function pintarNavidad(s: SorpresaNavidad, dia: number, piezas: Piezas): HTMLElement[] {
  switch (s.tipo) {
    case 'esfera':
      return esfera.pintar(s, dia);
    case 'bola-nieve':
      return bolaNieve.pintar(s, dia, piezas);
    case 'postal-luces':
      return guirnalda.pintar(s, dia, piezas);
    case 'muerdago':
      return muerdago.pintar(s, dia, piezas);
    case 'trineo':
      return trineo.pintar(s, dia, piezas);
    case 'caja-musica':
      return cajaMusica.pintar(s, dia, piezas);
    case 'media':
      return media.pintar(s, dia, piezas);
    case 'chocolate':
      return chocolate.pintar(s, dia, piezas);
  }
}
