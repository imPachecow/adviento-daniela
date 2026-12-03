/**
 * Coste de «adelantar un día»: serie de retos y factor de tiempo.
 * Depende de cuánto falta para que llegue ese día, de lo cerca que esté
 * del último (24) y de cuántos días ya abriste antes de su fecha.
 */

export interface Serie {
  rondas: number;
  factor: number;
}

/**
 * Escalones por distancia (días que faltan) y, si llega `dia`, por posición
 * hacia el 24: se toma el mayor número de rondas y el menor factor. Luego,
 * recargo por adelantos previos. Sin `dia`, solo cuenta la distancia.
 */
export function serieParaAdelantar(distancia: number, adelantados: number, dia?: number): Serie {
  let rondas: number;
  let factor: number;
  if (distancia <= 1) {
    rondas = 2;
    factor = 1;
  } else if (distancia <= 3) {
    rondas = 3;
    factor = 0.9;
  } else if (distancia <= 7) {
    rondas = 4;
    factor = 0.85;
  } else {
    rondas = 5;
    factor = 0.8;
  }
  if (dia !== undefined) {
    // 1–4 → 2, 5–8 → 3, … 21–24 → 7
    rondas = Math.max(rondas, Math.ceil(dia / 4) + 1);
    factor = Math.min(factor, dia <= 8 ? 1 : dia <= 16 ? 0.9 : dia <= 20 ? 0.85 : 0.8);
  }
  const extra = Math.min(2, Math.floor(adelantados / 2));
  // reto.ts recorta rondas a [1, 9] y factor a [0.5, 1]
  rondas = Math.min(9, rondas + extra);
  factor = Math.max(0.75, factor);
  return { rondas, factor };
}
