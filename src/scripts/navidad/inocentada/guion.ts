/**
 * Tiempos de la inocentada: pasos que se cortan solos si la carta se cierra a
 * mitad (la carta desmonta la sorpresa al cerrarse, así que basta con mirar si
 * el nodo sigue en el documento), y la espera hasta que la sorpresa se ve.
 */

/** Se lanza cuando la carta se cerró a mitad de una animación. */
export class Cortado extends Error {}

export interface Guion {
  vivo(): boolean;
  esperar(ms: number): Promise<void>;
  animar(nodo: Element, cuadros: Keyframe[], op: KeyframeAnimationOptions): Promise<void>;
}

export function guion(raiz: Element): Guion {
  const vivo = (): boolean => raiz.isConnected;
  const seguir = (): void => {
    if (!vivo()) throw new Cortado();
  };
  return {
    vivo,
    esperar: (ms) => new Promise<void>((ok) => setTimeout(ok, ms)).then(seguir),
    animar: (nodo, cuadros, op) => nodo.animate(cuadros, op).finished.then(seguir, seguir),
  };
}

/** Ignora el corte (la carta se cerró): lo demás sí es un error de verdad. */
export function siCortado(e: unknown): void {
  if (!(e instanceof Cortado)) throw e;
}

/**
 * Resuelve cuando el nodo de verdad se ve: en pantalla y con la carta ya
 * entintada (la carta funde la sorpresa después del texto).
 */
export function cuandoSeVea(nodo: Element, umbral = 0.35): Promise<void> {
  return new Promise((ok) => {
    const opaco = (): boolean => {
      for (let n = nodo.parentElement; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.98) return false;
      return true;
    };
    const esperarOpaco = (): void => {
      if (!nodo.isConnected) return;
      if (opaco()) ok();
      else requestAnimationFrame(esperarOpaco);
    };
    if (typeof IntersectionObserver !== 'function') return void requestAnimationFrame(esperarOpaco);
    const io = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        io.disconnect();
        esperarOpaco();
      },
      { threshold: umbral },
    );
    // El nodo entra al documento justo después de pintar la carta.
    requestAnimationFrame(() => io.observe(nodo));
  });
}
