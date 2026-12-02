/**
 * Coste de «adelantar un día»: serie de retos y factor de tiempo.
 * Ningún día pesa más que otro: el coste solo depende de cuánto falta
 * para que llegue ese día y de cuántos días ya abriste antes de su fecha.
 */

export interface Serie {
  rondas: number;
  factor: number;
}

/** Escalones por distancia (días que faltan) y recargo por adelantos previos. */
export function serieParaAdelantar(distancia: number, adelantados: number): Serie {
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
  const extra = Math.min(2, Math.floor(adelantados / 2));
  rondas = Math.min(7, rondas + extra);
  return { rondas, factor };
}