/**
 * La carta de «Lo que se le cayó al trineo»: la caja envuelta en 3D. Al
 * tocarla o con «¡Ábrelo!» se desenvuelve y sale el boleto; debajo aparece el
 * cupón para canjearlo. La segunda vez ya está abierta.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import { boton, el, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const SVG = 'http://www.w3.org/2000/svg';

/** El botón estallido de la casa (usa el símbolo #estallido-boton de la plana). */
function estallido(texto: string): HTMLButtonElement {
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
  b.append(fondo, el('span', 'boton__texto', texto));
  return b;
}

const CAJA_PLANA =
  '<rect x="18" y="44" width="64" height="44" fill="#1ba3dc" stroke="#141414" stroke-width="3"/>' +
  '<rect x="13" y="32" width="74" height="15" fill="#1ba3dc" stroke="#141414" stroke-width="3"/>' +
  '<rect x="44" y="32" width="12" height="56" fill="#e4372c" stroke="#141414" stroke-width="2"/>' +
  '<path d="M50 31C38 14 24 22 34 31ZM50 31C62 14 76 22 66 31Z" fill="#e4372c" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>';

export function pintar(s: De<'trineo'>, dia: number, piezas: Piezas): HTMLElement[] {
  let abierto = estadoSorpresa(dia).rascado === true;
  let abrir3d: (() => Promise<void>) | null = null;

  const nota = el('p', 'trineo-nota', '¡Adentro había un boleto!');
  const premio = el('div', 'trineo-premio', nota, ...piezas.vale(s.vale));
  premio.hidden = !abierto;
  const abrirlo = estallido('¡Ábrelo!');
  const filaAbrir = el('div', 'trineo-abrir', abrirlo);
  filaAbrir.hidden = abierto;

  const { figura, listo } = objeto3d({
    etiqueta: abierto
      ? `El regalo del trineo, ya abierto: un boleto para «${s.vale.titulo}». Gíralo con el dedo, el ratón o las flechas.`
      : 'Un regalo envuelto en papel azul con un lazo rojo. Gíralo con el dedo, el ratón o las flechas; tócalo para abrirlo.',
    pista: abierto ? 'Gíralo con el dedo' : 'Tócalo para abrirlo',
    respaldo: CAJA_PLANA,
    montar: async (lienzo) => {
      const { montarRegalo } = await import('../objetos/trineo');
      const m = await montarRegalo(lienzo, { boleto: s.vale, abierto, alTocar: () => void abrir() });
      abrir3d = m.abrir;
      return m;
    },
  });

  function revelar(): void {
    premio.hidden = false;
    filaAbrir.hidden = true;
    const pista = figura.querySelector('.objeto3d__pista');
    if (pista) pista.textContent = 'Gíralo con el dedo';
    figura.querySelector('canvas')?.setAttribute('aria-label', `El regalo del trineo, ya abierto: un boleto para «${s.vale.titulo}».`);
    sonar('acierto');
    if (movimientoReducido()) return;
    for (const [i, n] of [...premio.children].entries()) {
      n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], {
        duration: 420,
        delay: i * 90,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'backwards',
      });
    }
    nota.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  async function abrir(): Promise<void> {
    if (abierto) return;
    abierto = true;
    abrirlo.disabled = true;
    marcarSorpresa(dia, { rascado: true });
    await listo;
    await abrir3d?.();
    revelar();
  }
  abrirlo.addEventListener('click', () => void abrir());

  // Sin 3D: el dibujo plano y el cupón a la vista.
  void listo.then((m) => {
    if (m) return;
    premio.hidden = false;
    filaAbrir.hidden = true;
  });

  return [
    rotulo('Lo que se le cayó al trineo'),
    figura,
    filaAbrir,
    premio,
    el('div', 'sorpresa__acciones', guardarComoImagen(listo, 'Se le cayó al trineo', 'regalo-del-trineo.png')),
  ];
}
