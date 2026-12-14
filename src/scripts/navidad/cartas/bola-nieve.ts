/** La carta de la bola de nieve: la bola en 3D (girarla es agitarla), «¡Agitarla!» y la foto. */
import { sonar } from '../../sonido';
import { acciones, boton, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const RESPALDO =
  '<path d="M18 74A32 32 0 1 1 82 74Z" fill="#f2eee2" stroke="#141414" stroke-width="3"/>' +
  '<path d="M22 74Q50 62 78 74Z" fill="#f2eee2" stroke="#141414" stroke-width="2"/>' +
  '<path d="M34 70L42 46L50 70Z" fill="#3d9a46" stroke="#141414" stroke-width="2"/>' +
  '<circle cx="58" cy="62" r="4" fill="#f2eee2" stroke="#141414" stroke-width="1.5"/><path d="M54 72L58 66L62 72Z" fill="#16507f" stroke="#141414" stroke-width="1.5"/>' +
  '<circle cx="68" cy="62" r="4" fill="#f2eee2" stroke="#141414" stroke-width="1.5"/><path d="M64 72L68 66L72 72Z" fill="#e4372c" stroke="#141414" stroke-width="1.5"/>' +
  '<path d="M14 74H86L90 92H10Z" fill="#e4372c" stroke="#141414" stroke-width="3"/><rect x="13" y="79" width="74" height="7" fill="#f5d223" stroke="#141414" stroke-width="1.5"/>' +
  '<g fill="#f2eee2" stroke="#141414" stroke-width="1"><circle cx="30" cy="30" r="2"/><circle cx="62" cy="24" r="2"/><circle cx="44" cy="38" r="2"/><circle cx="72" cy="44" r="2"/><circle cx="26" cy="52" r="2"/></g>' +
  '<path d="M30 22Q38 14 48 14" stroke="#f2eee2" stroke-width="3" fill="none" stroke-linecap="round"/>';

export function pintar(s: De<'bola-nieve'>, _dia: number, _piezas: Piezas): HTMLElement[] {
  const { figura, listo } = objeto3d({
    etiqueta: `Tu bola de nieve, grabada «${s.grabado}». Deslízala con el dedo, el ratón o las flechas y adentro nieva.`,
    pista: 'Deslízala con el dedo y nieva',
    respaldo: RESPALDO,
    montar: async (lienzo) => (await import('../objetos/bola-nieve')).montarBolaNieve(lienzo, { grabado: s.grabado }),
  });

  const agitar = boton('¡Agitarla!');
  agitar.disabled = true;
  void listo.then((m) => {
    if (!m) {
      agitar.hidden = true;
      return;
    }
    agitar.disabled = false;
    agitar.addEventListener('click', () => {
      for (const ms of [0, 110, 220]) setTimeout(() => sonar('rascar'), ms);
      m.agitar();
    });
  });

  // El título de la foto va sin el año: el grabado entero no cabe en una línea.
  const titulo = s.grabado.split('·')[0]!.trim() || s.grabado;
  return [rotulo('Tu bola de nieve'), figura, acciones(agitar, guardarComoImagen(listo, titulo, 'bola-de-nieve.png'))];
}
