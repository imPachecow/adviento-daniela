/**
 * La carta de la bolita de Navidad: el objeto que gira, el selector de color
 * (como el de un programa de dibujo: un campo de saturación y brillo que se
 * arrastra y una barra con todos los tonos, más las tintas de la casa como
 * atajos) y la foto. La bolita se repinta en vivo mientras ella arrastra.
 */
import { estadoSorpresa, marcarSorpresa, PINTURAS, type Pintura, type PinturaDeLaCasa } from '../../../lib/progreso';
import { sonar } from '../../sonido';
import { esDeLaCasa, hexAHsv, hexDe, hsvAHex, HEX_PINTURA, pintarColgado } from '../color';
import { acciones, boton, el, guardarComoImagen, objeto3d, rotulo, type De } from './comun';

const NOMBRE_PINTURA: Record<PinturaDeLaCasa, string> = {
  rojo: 'Rojo',
  cian: 'Azul cielo',
  amarillo: 'Dorado',
  verde: 'Verde pino',
  naranja: 'Naranja',
  'azul-noche': 'Azul noche',
};

/** Mientras arrastra, la piel 3D se repinta como mucho cada tanto (se redibuja entera). */
const REPINTAR_CADA_MS = 90;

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

  // ── El selector ──────────────────────────────────────────
  let { h, s: sat, v } = hexAHsv(hexDe(pintura));
  const selector = el('fieldset', 'selector-color');
  selector.append(el('legend', '', 'Píntala del color que quieras'));

  const mira = el('span', 'selector-color__mira');
  const campo = el('div', 'selector-color__campo', mira);
  campo.tabIndex = 0;
  campo.setAttribute('role', 'slider');
  campo.setAttribute('aria-label', 'Saturación y brillo (flechas: izquierda y derecha, saturación; arriba y abajo, brillo)');

  const tono = el('input', 'selector-color__tono');
  tono.type = 'range';
  tono.min = '0';
  tono.max = '359';
  tono.step = '1';
  tono.setAttribute('aria-label', 'Tono');

  const muestra = el('span', 'selector-color__muestra');
  const codigo = el('span', 'selector-color__codigo');
  codigo.setAttribute('aria-live', 'polite');
  const fila = el('div', 'selector-color__fila', muestra, codigo);

  const casa = el('div', 'selector-color__casa');
  casa.setAttribute('role', 'group');
  casa.setAttribute('aria-label', 'Tintas de la casa');
  const atajos = PINTURAS.map((p) => {
    const b = boton('', 'esfera-paleta__tinta');
    b.setAttribute('aria-label', NOMBRE_PINTURA[p]);
    b.style.setProperty('--tinta-muestra', `var(--${p})`);
    b.dataset.pintura = p;
    b.addEventListener('click', () => {
      ({ h, s: sat, v } = hexAHsv(HEX_PINTURA[p]));
      fijar(p, true);
    });
    return b;
  });
  casa.append(...atajos);
  selector.append(campo, tono, fila, casa);

  /** Pinta el selector con el color actual (sin guardar). */
  function pintarSelector(hex: string): void {
    selector.style.setProperty('--tono', String(Math.round(h)));
    selector.style.setProperty('--color', hex);
    mira.style.left = `${sat * 100}%`;
    mira.style.top = `${(1 - v) * 100}%`;
    tono.value = String(Math.round(h) % 360);
    codigo.textContent = hex.toUpperCase();
    campo.setAttribute('aria-valuetext', `saturación ${Math.round(sat * 100)} %, brillo ${Math.round(v * 100)} %`);
    for (const b of atajos) b.setAttribute('aria-pressed', String(b.dataset.pintura === pintura));
  }

  let ultimoRepintado = 0;
  let pendiente: ReturnType<typeof setTimeout> | 0 = 0;
  /** Repinta la bolita en vivo, sin pasarse de un repintado cada REPINTAR_CADA_MS. */
  function enVivo(p: Pintura): void {
    const espera = REPINTAR_CADA_MS - (performance.now() - ultimoRepintado);
    if (pendiente) clearTimeout(pendiente);
    const hacer = (): void => {
      pendiente = 0;
      ultimoRepintado = performance.now();
      repintar?.(p);
    };
    if (espera <= 0) hacer();
    else pendiente = setTimeout(hacer, espera);
  }

  /** Cambia el color; `guardar` lo deja guardado y colgado en el título. */
  function fijar(p: Pintura, guardar: boolean): void {
    pintura = p;
    pintarSelector(hexDe(p));
    enVivo(p);
    if (!guardar) return;
    sonar('plancha');
    marcarSorpresa(dia, { pintura: p });
    pintarColgado(p);
  }
  const libre = (): Pintura => hsvAHex(h, sat, v) as Pintura;

  // Arrastrar en el campo: saturación (de lado) y brillo (de arriba abajo).
  let arrastre: number | null = null;
  const leerCampo = (e: PointerEvent): void => {
    const r = campo.getBoundingClientRect();
    sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    fijar(libre(), false);
  };
  campo.addEventListener('pointerdown', (e) => {
    arrastre = e.pointerId;
    try {
      campo.setPointerCapture(e.pointerId);
    } catch {
      /* sin captura, el arrastre sigue mientras el puntero esté encima */
    }
    campo.classList.add('selector-color__campo--arrastra');
    leerCampo(e);
  });
  campo.addEventListener('pointermove', (e) => {
    if (e.pointerId === arrastre) leerCampo(e);
  });
  const soltar = (e: PointerEvent): void => {
    if (e.pointerId !== arrastre) return;
    arrastre = null;
    campo.classList.remove('selector-color__campo--arrastra');
    fijar(libre(), true);
  };
  campo.addEventListener('pointerup', soltar);
  campo.addEventListener('pointercancel', soltar);
  campo.addEventListener('keydown', (e) => {
    const paso = e.shiftKey ? 0.1 : 0.02;
    if (e.key === 'ArrowLeft') sat = Math.max(0, sat - paso);
    else if (e.key === 'ArrowRight') sat = Math.min(1, sat + paso);
    else if (e.key === 'ArrowUp') v = Math.min(1, v + paso);
    else if (e.key === 'ArrowDown') v = Math.max(0, v - paso);
    else return;
    e.preventDefault();
    fijar(libre(), false);
  });
  campo.addEventListener('keyup', (e) => {
    if (e.key.startsWith('Arrow')) fijar(libre(), true);
  });

  // La barra de tonos: en vivo mientras se mueve, se guarda al soltar.
  tono.addEventListener('input', () => {
    h = Number(tono.value);
    // Un gris no tiene tono: al mover la barra, el color se aviva para que se note.
    if (sat < 0.05) sat = 0.85;
    if (v < 0.05) v = 0.85;
    fijar(libre(), false);
  });
  tono.addEventListener('change', () => fijar(libre(), true));

  pintarSelector(hexDe(pintura));
  if (!esDeLaCasa(pintura)) pintarColgado(pintura);

  return [
    rotulo('Tu bolita de Navidad'),
    figura,
    selector,
    el('p', 'objeto3d__pista', 'Queda colgada del título, del color que la pintes.'),
    acciones(guardarComoImagen(listo, s.leyenda, 'bolita-nuestra-primera-navidad.png')),
  ];
}
