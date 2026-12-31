/**
 * Piezas comunes de las cartas de Navidad: el marco del objeto 3D (que se
 * monta solo cuando la carta se abre, con dibujo plano de respaldo sin WebGL),
 * el botón «Guardar como imagen» y los ayudantes de DOM. Sin three.js: este
 * módulo viaja con la carta; el 3D se carga aparte.
 * Todo el texto entra con textContent, nunca como HTML.
 */
import type { Vale } from '../../../data/cartas';
import type { SorpresaLista } from '../../../lib/cifrado';

export type De<T extends SorpresaLista['tipo']> = Extract<SorpresaLista, { tipo: T }>;
/** Las sorpresas de la edición extraordinaria (25–31): van por el mismo camino que las de Navidad. */
export type TipoFinDeAno = 'ramo' | 'pastel' | 'inocentada' | 'meses' | 'metas' | 'uvas';
/** Rótulo impreso de las sorpresas de la edición extraordinaria (25–31). */
export const ROTULO_FIN_DE_ANO = {
  ramo: 'Un ramo para ti',
  pastel: 'Un pastel de cumpleaños',
  inocentada: 'Noticia de última hora',
  meses: 'Nuestros meses',
  metas: 'Nuestras metas',
  uvas: 'Doce uvas',
} as const;

export type SorpresaNavidad = De<'bola-nieve' | 'postal-luces' | 'muerdago' | 'trineo' | 'caja-musica' | 'esfera' | 'media' | 'chocolate' | TipoFinDeAno>;

/** Lo que estas sorpresas toman prestado de las sorpresas de siempre. */
export interface Piezas {
  vale(v: Vale): HTMLElement[];
  cancion(c: { clase: 'track' | 'album' | 'playlist' | 'episode'; id: string }): HTMLElement[];
  /** El rasca y gana de siempre (su estado «rascado» se guarda en el día de la carta). */
  rasca(mensaje: string): HTMLElement[];
}

/** Lo que un objeto montado ofrece a su carta. */
export interface Montado {
  foto(): Promise<Blob | null>;
}

const SVG = 'http://www.w3.org/2000/svg';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  nodo.append(...hijos);
  return nodo;
}

export function boton(texto: string, clase = 'boton boton--cartela'): HTMLButtonElement {
  const b = el('button', clase, texto);
  b.type = 'button';
  return b;
}

export const rotulo = (texto: string): HTMLElement => el('p', 'sorpresa__rotulo', texto);
export const acciones = (...hijos: HTMLElement[]): HTMLElement => el('div', 'sorpresa__acciones', ...hijos);

/** ¿Hay WebGL? (sin cargar three.js). */
let conTres: boolean | undefined;
function hay3D(): boolean {
  if (conTres !== undefined) return conTres;
  try {
    const c = document.createElement('canvas');
    conTres = Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    conTres = false;
  }
  return conTres;
}

/** Dibujo plano de respaldo (sin WebGL o si el 3D falla). */
export function plano(dibujo: string, caja = '0 0 100 100'): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', 'objeto3d__plano');
  s.setAttribute('viewBox', caja);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = dibujo;
  return s;
}

/**
 * El marco del objeto en la carta: un lienzo que se monta en 3D cuando se ve.
 * `montar` recibe el lienzo y devuelve lo que la carta necesita del objeto.
 */
export function objeto3d<T extends Montado>(op: {
  etiqueta: string;
  pista: string;
  ancho?: boolean;
  respaldo: string;
  montar: (lienzo: HTMLCanvasElement) => Promise<T>;
}): { figura: HTMLElement; listo: Promise<T | null> } {
  const lienzo = el('canvas', 'objeto3d__lienzo');
  lienzo.setAttribute('role', 'img');
  lienzo.setAttribute('aria-label', op.etiqueta);
  const marco = el('div', 'objeto3d__marco', lienzo);
  const figura = el('figure', `objeto3d${op.ancho ? ' objeto3d--ancho' : ''}`, marco, el('figcaption', 'objeto3d__pista', op.pista));
  const ponerPlano = (): null => {
    lienzo.remove();
    marco.append(plano(op.respaldo));
    return null;
  };
  if (!hay3D()) return { figura, listo: Promise.resolve(ponerPlano()) };
  // Se monta en el siguiente cuadro: el lienzo ya tiene tamaño dentro de la carta.
  const listo = new Promise<T | null>((r) => requestAnimationFrame(() => r(op.montar(lienzo).catch(ponerPlano))));
  return { figura, listo };
}

/** Pone el cuadro del objeto sobre papel con su rótulo, listo para guardar. */
export async function componerFoto(png: Blob, titulo: string): Promise<Blob> {
  const imagen = await createImageBitmap(png);
  const lado = Math.max(imagen.width, imagen.height);
  const c = document.createElement('canvas');
  c.width = lado;
  c.height = Math.round(lado * 1.18);
  const g = c.getContext('2d')!;
  g.fillStyle = '#e7e1cf';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(imagen, (lado - imagen.width) / 2, (lado - imagen.height) / 2);
  // Un título largo baja de cuerpo hasta caber en el papel.
  let cuerpo = Math.round(lado * 0.07);
  g.font = `${cuerpo}px "Knewave", "Segoe Print", cursive`;
  while (g.measureText(titulo).width > lado * 0.9 && cuerpo > 12) {
    cuerpo -= 2;
    g.font = `${cuerpo}px "Knewave", "Segoe Print", cursive`;
  }
  g.textAlign = 'center';
  g.fillStyle = '#e4372c';
  g.fillText(titulo, lado / 2 + lado * 0.004, lado * 1.1 + lado * 0.004);
  g.fillStyle = '#141414';
  g.fillText(titulo, lado / 2, lado * 1.1);
  g.lineWidth = Math.max(4, lado * 0.008);
  g.strokeRect(g.lineWidth, g.lineWidth, c.width - g.lineWidth * 2, c.height - g.lineWidth * 2);
  return new Promise((r, x) => c.toBlob((b) => (b ? r(b) : x(new Error('sin imagen'))), 'image/png'));
}

/** Botón «Guardar como imagen» para un objeto montado. */
export function guardarComoImagen(listo: Promise<Montado | null>, titulo: string, archivo: string): HTMLButtonElement {
  const guardar = boton('Guardar como imagen');
  guardar.disabled = true;
  void listo.then((m) => {
    if (!m) {
      guardar.hidden = true;
      return;
    }
    guardar.disabled = false;
    guardar.addEventListener('click', async () => {
      guardar.disabled = true;
      try {
        const png = await m.foto();
        if (!png) return;
        const [postal, foto] = await Promise.all([import('../../postal'), componerFoto(png, titulo)]);
        guardar.textContent = (await postal.guardarImagen(foto, archivo)) ? 'Guardar como imagen' : 'Toca otra vez para guardarla';
      } finally {
        guardar.disabled = false;
      }
    });
  });
  return guardar;
}
