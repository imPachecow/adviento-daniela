/**
 * El críptico: una pista de crucigrama críptico (al estilo de minicriptico).
 * Lógica pura, sin DOM: comparar respuestas (sin tildes, pero la Ñ no es N),
 * leer la enumeración, marcar los tramos de la frase y llevar la cuenta de puntos.
 *
 * Cada pista tiene dos caminos a la misma respuesta: la definición (el sentido
 * llano, al principio o al final) y el juego de palabras: un relleno que se
 * manipula y un indicador que dice cómo.
 */

export type TipoCriptico =
  | 'anagrama'
  | 'escondida'
  | 'reverso'
  | 'contenedor'
  | 'selector'
  | 'sustraccion'
  | 'charada'
  | 'doble'
  | 'homofono'
  | 'miscelanea';

export type Dificultad = 'facil' | 'media' | 'dificil';

export interface PistaCriptica {
  frase: string;
  respuesta: string;
  /** '4' o '3,4'. Sin ella sale de las palabras de la respuesta. */
  enumeracion?: string;
  tipo: TipoCriptico;
  /** Trozos exactos de `frase`. Indicador y relleno admiten varios trozos sueltos. */
  definicion: string;
  indicador?: string | readonly string[];
  relleno: string | readonly string[];
  /** Cómo sale la respuesta, para enseñarlo al resolverla. */
  explicacion: string;
  dificultad: Dificultad;
}

export type Marca = 'definicion' | 'indicador' | 'relleno';
export type Ayuda = Marca | 'letra';

export const PUNTOS_INICIALES = 100;
export const COSTE: Record<Ayuda, number> = { definicion: 20, indicador: 15, relleno: 15, letra: 10 };
export const MAX_LETRAS = 3;

export const TIPOS: Record<TipoCriptico, { nombre: string; como: string }> = {
  anagrama: { nombre: 'Anagrama', como: 'las letras del relleno, desordenadas' },
  escondida: { nombre: 'Palabra escondida', como: 'la respuesta va dentro del relleno, en letras seguidas' },
  reverso: { nombre: 'Reverso', como: 'el relleno se lee al revés' },
  contenedor: { nombre: 'Contenedor', como: 'un trozo va metido dentro de otro' },
  selector: { nombre: 'Selector', como: 'se toman letras sueltas: primeras, últimas…' },
  sustraccion: { nombre: 'Sustracción', como: 'al relleno le falta una parte' },
  charada: { nombre: 'Charada', como: 'piezas que se ponen una detrás de otra' },
  doble: { nombre: 'Doble definición', como: 'dos pistas distintas para una sola palabra' },
  homofono: { nombre: 'Homófono', como: 'la respuesta suena igual que otra palabra' },
  miscelanea: { nombre: 'Miscelánea', como: 'símbolos químicos, números romanos y otros trucos' },
};

export const ALFABETO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

/** Mayúsculas sin tildes ni diéresis; la Ñ se queda (Ñ ≠ N). */
export function normalizar(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/Ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'Ñ');
}

/** Solo las letras comparables, sin espacios ni signos. */
export const letras = (texto: string): string => [...normalizar(texto)].filter((c) => ALFABETO.includes(c)).join('');

/** Largo de cada palabra de la respuesta: '3,4' → [3, 4]. */
export function enumeracion(p: PistaCriptica): number[] {
  if (p.enumeracion) return p.enumeracion.split(/[,\s-]+/).filter(Boolean).map(Number);
  return p.respuesta.split(/\s+/).filter(Boolean).map((palabra) => letras(palabra).length);
}

export const textoEnumeracion = (p: PistaCriptica): string => `(${enumeracion(p).join(',')})`;

/** ¿El intento es la respuesta? Las tildes no cuentan; la Ñ sí. */
export const esCorrecta = (p: PistaCriptica, intento: string): boolean => letras(intento) === letras(p.respuesta);

const lista = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === 'string' ? [v] : v);

export function trozos(p: PistaCriptica, m: Marca): readonly string[] {
  return m === 'definicion' ? [p.definicion] : lista(m === 'indicador' ? p.indicador : p.relleno);
}

/** Primera aparición de `trozo` como palabras enteras (si no la hay, la primera a secas); -1 si no está. */
function buscar(frase: string, trozo: string): number {
  const letra = (c: string | undefined): boolean => c !== undefined && /\p{L}/u.test(c);
  for (let i = frase.indexOf(trozo); i >= 0; i = frase.indexOf(trozo, i + 1)) {
    if (!letra(frase[i - 1]) && !letra(frase[i + trozo.length])) return i;
  }
  return frase.indexOf(trozo);
}

export interface Tramo {
  texto: string;
  marcas: Marca[];
}

/** La frase partida en tramos, cada uno con las marcas visibles que lo cubren. */
export function tramos(p: PistaCriptica, visibles: ReadonlySet<Marca>): Tramo[] {
  const porLetra: Marca[][] = p.frase.split('').map(() => []);
  for (const m of visibles) {
    for (const t of trozos(p, m)) {
      const i = buscar(p.frase, t);
      for (let k = Math.max(0, i); i >= 0 && k < i + t.length; k++) porLetra[k]?.push(m);
    }
  }
  const res: Tramo[] = [];
  p.frase.split('').forEach((c, k) => {
    const marcas = porLetra[k] ?? [];
    const ultimo = res[res.length - 1];
    if (ultimo && ultimo.marcas.join() === marcas.join()) ultimo.texto += c;
    else res.push({ texto: c, marcas });
  });
  return res;
}

export interface Usadas {
  definicion: boolean;
  indicador: boolean;
  relleno: boolean;
  /** Posiciones (en las letras de la respuesta) ya reveladas. */
  letras: number[];
}

export const pistasUsadas = (u: Usadas): number => Number(u.definicion) + Number(u.indicador) + Number(u.relleno) + u.letras.length;

export function puntos(u: Usadas): number {
  const gasto =
    (u.definicion ? COSTE.definicion : 0) + (u.indicador ? COSTE.indicador : 0) + (u.relleno ? COSTE.relleno : 0) + u.letras.length * COSTE.letra;
  return Math.max(0, PUNTOS_INICIALES - gasto);
}

const ordenadas = (s: string): string => [...s].sort().join('');

/** Lo que está mal en una pista (vacío si está bien). */
export function validarPista(p: PistaCriptica): string[] {
  const e: string[] = [];
  for (const m of ['definicion', 'indicador', 'relleno'] as const) {
    for (const t of trozos(p, m)) if (!t || buscar(p.frase, t) < 0) e.push(`${m} «${t}» no está en la frase`);
  }
  const nums = enumeracion(p);
  const resp = letras(p.respuesta);
  if (nums.some((n) => !Number.isInteger(n) || n < 1) || nums.reduce((s, n) => s + n, 0) !== resp.length) {
    e.push(`la enumeración (${nums.join(',')}) no cuadra con «${p.respuesta}» (${resp.length} letras)`);
  }
  const relleno = letras(lista(p.relleno).join(''));
  if (p.tipo === 'anagrama' && ordenadas(relleno) !== ordenadas(resp)) e.push(`«${relleno}» no es anagrama de ${resp}`);
  if (p.tipo === 'escondida' && (!relleno.includes(resp) || relleno === resp)) e.push(`${resp} no está escondida en «${relleno}»`);
  if (p.tipo === 'reverso' && [...relleno].reverse().join('') !== resp) e.push(`«${relleno}» al revés no da ${resp}`);
  return e;
}

/** Devuelve el banco tal cual o lanza un error con todo lo que falla (se llama al compilar). */
export function validarBanco<T extends PistaCriptica>(banco: readonly T[]): readonly T[] {
  const fallos = banco.flatMap((p) => validarPista(p).map((f) => `  · «${p.frase}»: ${f}`));
  if (fallos.length) throw new Error(`Hay pistas del críptico mal escritas (src/data/cripticos.ts):\n${fallos.join('\n')}`);
  return banco;
}
