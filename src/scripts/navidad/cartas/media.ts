/**
 * La carta de la media: la media en 3D y «Meter la mano» (o tocarla) saca una
 * cosa cada vez: el bastón con su mensaje, el carbón y el boleto, que es el
 * vale con su advertencia estampada. Lo ya sacado queda afuera al volver.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import { boton, el, objeto3d, rotulo, type De, type Piezas } from './comun';

const TOTAL = 3;

/** Lo que ya sacó viaja con el progreso (y con el enlace de respaldo). */
function leerSacadas(dia: number): number {
  return Math.min(TOTAL, estadoSorpresa(dia).sacados ?? 0);
}

function guardarSacadas(dia: number, n: number): void {
  if (n > 0) marcarSorpresa(dia, { sacados: Math.min(TOTAL, n) });
}

const RESPALDO =
  '<path d="M30 4V16" stroke="#141414" stroke-width="2"/>' +
  '<path d="M34 24H64V62L80 70Q92 76 86 88Q80 96 66 90L40 80Q30 76 32 64Z" fill="#e4372c" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M74 72Q92 76 86 88Q80 96 68 91Q66 80 74 72Z" fill="#f5d223" stroke="#141414" stroke-width="2.5"/>' +
  '<rect x="28" y="14" width="42" height="14" fill="#f2eee2" stroke="#141414" stroke-width="3"/>' +
  '<path d="M40 14V4Q40 -2 46 -2Q52 -2 52 4" fill="none" stroke="#e4372c" stroke-width="4"/>' +
  '<path d="M60 14L66 4" stroke="#141414" stroke-width="5"/><rect x="62" y="2" width="16" height="9" fill="#f5d223" stroke="#141414" stroke-width="2" transform="rotate(-20 70 6)"/>';

const CUENTA = ['Hay tres cosas adentro.', 'Quedan dos cosas adentro.', 'Queda una cosa adentro.', 'Ya la vaciaste: todo es tuyo.'];

export function pintar(s: De<'media'>, dia: number, piezas: Piezas): HTMLElement[] {
  // Si ya canjeó el boleto, ya lo había sacado todo (aunque sea en otro equipo).
  let sacadas = estadoSorpresa(dia).canjeado ? TOTAL : leerSacadas(dia);
  let ocupada = false;

  const { figura, listo } = objeto3d({
    etiqueta: 'Tu media de Navidad, roja y colgada, con cosas que asoman por el puño. Gírala con el dedo, el ratón o las flechas; tócala para meter la mano.',
    pista: 'Gírala con el dedo; tócala para meter la mano',
    respaldo: RESPALDO,
    montar: async (lienzo) => {
      const { montarMedia } = await import('../objetos/media');
      return montarMedia(lienzo, { boleto: s.vale.titulo, sacadas, alTocar: () => void meterMano() });
    },
  });

  const cuenta = el('p', 'media-cuenta');
  cuenta.setAttribute('aria-live', 'polite');
  const mano = boton('Meter la mano', 'boton boton--cartela media-mano');
  const sacado = el('ol', 'media-sacado');
  sacado.setAttribute('aria-label', 'Lo que sacaste de la media');

  // El boleto es el vale de siempre, con la advertencia estampada encima.
  const nodosVale = piezas.vale(s.vale);
  const recorte = nodosVale.find((n) => n.classList.contains('vale'));
  const advertencia = el('p', 'media-advertencia', s.advertencia);
  recorte?.insertBefore(advertencia, recorte.querySelector('.vale__sello'));
  const boleto = el('div', 'media-boleto', ...nodosVale);

  const COSAS = [
    { que: 'Un bastón de caramelo', texto: s.baston, clase: 'baston' },
    { que: 'Un carbón', texto: s.carbon, clase: 'carbon' },
  ];

  function sacarEnPapel(i: number, nueva: boolean): void {
    if (i < COSAS.length) {
      const cosa = COSAS[i]!;
      const li = el('li', `media-sacado__cosa media-sacado__cosa--${cosa.clase}`, el('span', 'media-sacado__que', cosa.que), el('span', 'media-sacado__texto', cosa.texto));
      if (nueva) li.classList.add('media-sacado__cosa--nueva');
      sacado.append(li);
    } else {
      boleto.hidden = false;
      if (nueva) boleto.classList.add('media-boleto--nuevo');
    }
  }

  function pintarEstado(): void {
    cuenta.textContent = CUENTA[sacadas]!;
    mano.hidden = sacadas >= TOTAL;
    mano.textContent = sacadas === 0 ? 'Meter la mano' : 'Meter la mano otra vez';
    sacado.hidden = sacadas === 0;
  }

  async function meterMano(): Promise<void> {
    if (ocupada || sacadas >= TOTAL) return;
    ocupada = true;
    const i = sacadas;
    sacadas += 1;
    guardarSacadas(dia, sacadas);
    sonar('papel');
    try {
      const montado = await listo;
      if (montado) await montado.sacar(i, movimientoReducido());
    } finally {
      ocupada = false;
    }
    sonar(i === TOTAL - 1 ? 'sello' : 'clavija');
    sacarEnPapel(i, true);
    pintarEstado();
    if (i === TOTAL - 1) {
      // La mano ya no hace falta: el foco pasa al boleto.
      boleto.querySelector<HTMLButtonElement>('button:not([hidden])')?.focus({ preventScroll: true });
      boleto.scrollIntoView({ block: 'nearest', behavior: movimientoReducido() ? 'auto' : 'smooth' });
    }
  }
  mano.addEventListener('click', () => void meterMano());

  boleto.hidden = true;
  for (let i = 0; i < sacadas; i++) sacarEnPapel(i, false);
  pintarEstado();

  return [rotulo('Tu media de Navidad'), figura, cuenta, el('div', 'sorpresa__acciones media-acciones', mano), sacado, boleto];
}
