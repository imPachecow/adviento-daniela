/**
 * La carta de «Veinte luces»: la tarjeta de Navidad desplegable en 3D. Se
 * gira con el dedo; tocarla o «¡Ábrela!» la abre (y se levanta el pino, los
 * dos de nosotros y la guirnalda de veinte bombillos); «Ciérrala» la cierra.
 */
import { movimientoReducido } from '../../imprenta';
import { boton, el, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const SVG = 'http://www.w3.org/2000/svg';

/** El botón estallido de la casa (usa el símbolo #estallido-boton de la plana). */
function estallido(texto: string): { boton: HTMLButtonElement; texto: HTMLElement } {
  const b = boton('', 'boton boton--estallido');
  const fondo = document.createElementNS(SVG, 'svg');
  fondo.setAttribute('class', 'boton__fondo');
  fondo.setAttribute('viewBox', '0 0 200 80');
  fondo.setAttribute('preserveAspectRatio', 'none');
  fondo.setAttribute('aria-hidden', 'true');
  fondo.setAttribute('focusable', 'false');
  const usar = document.createElementNS(SVG, 'use');
  usar.setAttribute('href', '#estallido-boton');
  fondo.append(usar);
  const t = el('span', 'boton__texto', texto);
  b.append(fondo, t);
  return { boton: b, texto: t };
}

/** Respaldo plano: la tarjeta abierta con su pino (sin texto: el texto va aparte). */
const TARJETA_PLANA =
  '<path d="M8 24L50 30V88L8 80Z" fill="#16507f" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M92 24L50 30V88L92 80Z" fill="#f2eee2" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M71 18L84 44H77L88 64H54L65 44H58Z" fill="#3d9a46" stroke="#141414" stroke-width="2.5" stroke-linejoin="round"/>' +
  '<path d="M71 10l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z" fill="#f5d223" stroke="#141414" stroke-width="1.5"/>' +
  '<path d="M10 22Q30 40 50 30Q70 40 90 22" fill="none" stroke="#141414" stroke-width="1.5"/>' +
  '<circle cx="20" cy="31" r="2.6" fill="#e4372c"/><circle cx="32" cy="35" r="2.6" fill="#f5d223"/><circle cx="44" cy="33" r="2.6" fill="#1ba3dc"/>' +
  '<circle cx="58" cy="34" r="2.6" fill="#3d9a46"/><circle cx="70" cy="35" r="2.6" fill="#ec8a2a"/><circle cx="82" cy="29" r="2.6" fill="#e4372c"/>';

export function pintar(s: De<'postal-luces'>, _dia: number, piezas: Piezas): HTMLElement[] {
  void piezas;
  let abierta = false;
  let mover: ((abierta: boolean) => void) | null = null;
  const { boton: alternar, texto } = estallido('¡Ábrela!');

  const { figura, listo } = objeto3d({
    ancho: true,
    etiqueta: `Tu tarjeta de Navidad: «${s.portada}». Gírala con el dedo, el ratón o las flechas; tócala para abrirla.`,
    pista: 'Tócala para abrirla',
    respaldo: TARJETA_PLANA,
    montar: async (lienzo) => {
      const { montarTarjeta } = await import('../objetos/guirnalda');
      const m = await montarTarjeta(lienzo, { portada: s.portada, frase: s.frase, alTocar: cambiar });
      mover = m.abrir;
      // Si la abrió antes de que cargara el 3D, llega abierta.
      if (abierta) m.abrir(true);
      return m;
    },
  });
  const lienzo = figura.querySelector('canvas');
  const pista = figura.querySelector('.objeto3d__pista');

  function cambiar(): void {
    abierta = !abierta;
    mover?.(abierta);
    texto.textContent = abierta ? 'Ciérrala' : '¡Ábrela!';
    if (pista) pista.textContent = abierta ? 'Gírala con el dedo · tócala para cerrarla' : 'Tócala para abrirla';
    lienzo?.setAttribute(
      'aria-label',
      abierta
        ? `Tu tarjeta de Navidad, abierta: un pino con su estrella, nosotros dos de la mano y una guirnalda de veinte luces. Adentro dice: «${s.frase}».`
        : `Tu tarjeta de Navidad: «${s.portada}». Gírala con el dedo, el ratón o las flechas; tócala para abrirla.`,
    );
    if (!movimientoReducido()) texto.animate([{ transform: 'scale(1.15) rotate(-3deg)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
  alternar.addEventListener('click', cambiar);

  const fila = el('div', 'guirnalda-alternar', alternar);
  // Sin 3D: el dibujo plano y la frase escrita.
  void listo.then((m) => {
    if (m) return;
    fila.replaceWith(el('p', 'guirnalda-frase', s.frase));
  });

  return [
    rotulo('Tu tarjeta de Navidad'),
    figura,
    fila,
    el('div', 'sorpresa__acciones', guardarComoImagen(listo, s.portada, 'tarjeta-de-navidad.png')),
  ];
}
