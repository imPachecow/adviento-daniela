/** La carta del muérdago: el Colibrí morado en 3D con el muérdago colgado encima, y su cupón. */
import { objeto3d, rotulo, type De, type Piezas } from './comun';

const RESPALDO =
  '<path d="M44 0V14" stroke="#141414" stroke-width="2"/>' +
  '<path d="M44 16Q30 14 24 26Q36 30 44 16ZM44 16Q58 14 64 26Q52 30 44 16ZM44 17Q38 28 40 38Q48 30 44 17Z" fill="#3d9a46" stroke="#141414" stroke-width="2.2" stroke-linejoin="round"/>' +
  '<path d="M44 14Q37 9 36 15Q38 18 44 14Q51 18 52 15Q51 9 44 14Z" fill="#e4372c" stroke="#141414" stroke-width="2"/>' +
  '<circle cx="41" cy="20" r="3.2" fill="#f2eee2" stroke="#141414" stroke-width="1.8"/><circle cx="47" cy="21" r="3.2" fill="#f2eee2" stroke="#141414" stroke-width="1.8"/>' +
  '<path d="M60 38L68 22" stroke="#141414" stroke-width="6"/><path d="M60 38L68 22" stroke="#f5d223" stroke-width="3.5"/>' +
  '<path d="M36 44Q54 36 72 44L68 96H40Z" fill="#7b3f8f" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>' +
  '<ellipse cx="54" cy="44" rx="19" ry="4" fill="#f2eee2" stroke="#141414" stroke-width="2.5"/>' +
  '<ellipse cx="54" cy="68" rx="9" ry="7.5" fill="#f2eee2" stroke="#141414" stroke-width="2"/>';

export function pintar(s: De<'muerdago'>, _dia: number, piezas: Piezas): HTMLElement[] {
  const { figura } = objeto3d({
    etiqueta: `${s.vale.titulo}: un vaso de batido morado con tapa de domo y pitillo, y un muérdago colgado encima. Gíralo con el dedo, el ratón o las flechas.`,
    pista: 'Gira el Colibrí con el dedo',
    respaldo: RESPALDO,
    montar: async (lienzo) => {
      const { montarMuerdago } = await import('../objetos/muerdago');
      return montarMuerdago(lienzo);
    },
  });
  return [rotulo('Bajo el muérdago'), figura, ...piezas.vale(s.vale)];
}
