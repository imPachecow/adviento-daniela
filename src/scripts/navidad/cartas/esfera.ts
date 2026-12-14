/** La carta de la esfera: el objeto que gira, la paleta para pintarlo y la foto. */
import { estadoSorpresa, marcarSorpresa, PINTURAS, type Pintura } from '../../../lib/progreso';
import { sonar } from '../../sonido';
import { acciones, boton, el, guardarComoImagen, objeto3d, rotulo, type De } from './comun';

const NOMBRE_PINTURA: Record<Pintura, string> = {
  rojo: 'Rojo',
  cian: 'Azul cielo',
  amarillo: 'Dorado',
  verde: 'Verde pino',
  naranja: 'Naranja',
  'azul-noche': 'Azul noche',
};

export function pintar(s: De<'esfera'>, dia: number): HTMLElement[] {
  let pintura: Pintura = estadoSorpresa(dia).pintura ?? 'rojo';
  let repintar: ((p: Pintura) => void) | null = null;
  const { figura, listo } = objeto3d({
    etiqueta: `Tu bolita de Navidad: «${s.leyenda}», ${s.anio}. Gírala con el dedo, el ratón o las flechas.`,
    pista: 'Gírala con el dedo',
    respaldo:
      '<path d="M50 6V20" stroke="#141414" stroke-width="2"/><rect x="43" y="18" width="14" height="9" fill="#f5d223" stroke="#141414" stroke-width="2"/>' +
      '<circle cx="50" cy="60" r="33" fill="#e4372c" stroke="#141414" stroke-width="3"/><path d="M18 52Q50 60 82 52M18 70Q50 78 82 70" stroke="#f5d223" stroke-width="5" fill="none"/>',
    montar: async (lienzo) => {
      const { montarEsfera } = await import('../objetos/esfera');
      const m = await montarEsfera(lienzo, { leyenda: s.leyenda, anio: s.anio, pintura });
      repintar = m.pintar;
      return m;
    },
  });

  const paleta = el('fieldset', 'esfera-paleta');
  paleta.setAttribute('role', 'radiogroup');
  paleta.append(el('legend', '', 'Píntala'));
  const muestras = PINTURAS.map((p) => {
    const b = boton('', 'esfera-paleta__tinta');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', NOMBRE_PINTURA[p]);
    b.style.setProperty('--tinta-muestra', `var(--${p})`);
    b.dataset.pintura = p;
    b.addEventListener('click', () => escoger(p, true));
    b.addEventListener('keydown', (e) => {
      const i = PINTURAS.indexOf(p);
      const paso = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!paso) return;
      e.preventDefault();
      const siguiente = PINTURAS[(i + paso + PINTURAS.length) % PINTURAS.length]!;
      escoger(siguiente, true);
      muestras[PINTURAS.indexOf(siguiente)]?.focus();
    });
    return b;
  });
  paleta.append(...muestras);

  function escoger(p: Pintura, deVerdad: boolean): void {
    pintura = p;
    for (const b of muestras) {
      const esta = b.dataset.pintura === p;
      b.setAttribute('aria-checked', String(esta));
      b.tabIndex = esta ? 0 : -1;
    }
    if (!deVerdad) return;
    sonar('plancha');
    marcarSorpresa(dia, { pintura: p });
    document.documentElement.dataset.esferaTinta = p;
    repintar?.(p);
  }
  escoger(pintura, false);

  return [
    rotulo('Tu bolita de Navidad'),
    figura,
    paleta,
    el('p', 'objeto3d__pista', 'Queda colgada del título, del color que la pintes.'),
    acciones(guardarComoImagen(listo, s.leyenda, 'bolita-nuestra-primera-navidad.png')),
  ];
}
