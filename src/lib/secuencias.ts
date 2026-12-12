/**
 * Detector de secuencias de viñetas: recuerda los últimos toques y dice si
 * alguno de los patrones acaba de completarse. Sin DOM: lo alimenta plana.ts.
 */

/** Un toque cuenta para la misma secuencia si llega antes de este plazo desde el anterior. */
const PLAZO_MS = 90_000;
const MEMORIA = 6;

export interface Patron<Id extends string> {
  id: Id;
  /** ¿Estos últimos días (los más recientes al final) completan el patrón? */
  coincide(ultimos: readonly number[]): boolean;
}

/** FNV-1a de 32 bits: el mismo resumen corto que usa el enlace de respaldo. */
export function resumenFnv(texto: string): number {
  let h = 2166136261;
  for (const b of new TextEncoder().encode(texto)) {
    h ^= b;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Resumen de una secuencia de días, como se guarda en src/data/secretos.ts. */
export function resumenSecuencia(dias: readonly number[]): number {
  return resumenFnv(`adviento-daniela:evolucion:${dias.join(',')}`);
}

/** Patrón que se reconoce por el resumen de sus últimos `largo` toques. */
export function patronPorResumen<Id extends string>(id: Id, largo: number, resumen: number): Patron<Id> {
  return {
    id,
    coincide: (ultimos) => ultimos.length >= largo && resumenSecuencia(ultimos.slice(-largo)) === resumen,
  };
}

/** Patrón que se reconoce por sus días en claro. */
export function patronLiteral<Id extends string>(id: Id, dias: readonly number[]): Patron<Id> {
  return {
    id,
    coincide: (ultimos) =>
      ultimos.length >= dias.length && dias.every((d, i) => ultimos[ultimos.length - dias.length + i] === d),
  };
}

export interface Detector<Id extends string> {
  /** Registra un toque. Devuelve el patrón que se completó con él, si alguno. */
  tocar(dia: number, ahoraMs: number): Id | null;
  olvidar(): void;
}

export function crearDetector<Id extends string>(patrones: readonly Patron<Id>[]): Detector<Id> {
  let ultimos: number[] = [];
  let ultimoMs = -Infinity;
  return {
    tocar(dia, ahoraMs) {
      if (ahoraMs - ultimoMs > PLAZO_MS) ultimos = [];
      ultimoMs = ahoraMs;
      ultimos = [...ultimos, dia].slice(-MEMORIA);
      for (const p of patrones) {
        if (p.coincide(ultimos)) {
          ultimos = [];
          return p.id;
        }
      }
      return null;
    },
    olvidar() {
      ultimos = [];
    },
  };
}
