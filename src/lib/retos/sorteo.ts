/**
 * Sorteo del reto: un tipo al azar entre cinco (los gajos de la ruleta),
 * y nunca el mismo minijuego que en el intento anterior.
 */
import type { FuenteAzar, Pregunta } from '../tipos';
import { elegir } from '../azar';
import { generarMatematicas } from './matematicas';
import { preguntaDeCultura } from './cultura';

export const JUEGOS = ['memoria', 'atrapar', 'deslizante'] as const;
export type IdJuego = (typeof JUEGOS)[number];

export const TIPOS = ['matematicas', 'cultura', ...JUEGOS] as const;
export type TipoReto = (typeof TIPOS)[number];

export type Reto =
  | { tipo: 'pregunta'; id: string; categoria: 'matematicas' | 'cultura'; pregunta: Pregunta }
  | { tipo: 'minijuego'; id: string; categoria: 'minijuego'; juego: IdJuego };

export interface Historial {
  /** Id del último reto presentado, o null si no hubo ninguno. */
  ultimoReto: string | null;
  /** Ids ya presentados, los más recientes al final. */
  vistos: readonly string[];
}

/** 'mat:porcentaje:…' → 'porcentaje';  'juego:memoria' → 'memoria';  'cin-07' → 'cin'. */
function rasgoDe(id: string | null): { categoria: 'matematicas' | 'cultura' | 'minijuego' | null; rasgo: string | null } {
  if (!id) return { categoria: null, rasgo: null };
  if (id.startsWith('mat:')) return { categoria: 'matematicas', rasgo: id.split(':')[1] ?? null };
  if (id.startsWith('juego:')) return { categoria: 'minijuego', rasgo: id.slice('juego:'.length) };
  return { categoria: 'cultura', rasgo: id.split('-')[0] ?? null };
}

const TEMA_POR_PREFIJO: Record<string, string> = {
  cie: 'ciencia',
  his: 'historia',
  art: 'arte',
  cin: 'cine',
  geo: 'geografia',
  mus: 'musica',
};

function esJuego(t: TipoReto): t is IdJuego {
  return (JUEGOS as readonly string[]).includes(t);
}

export function sortearReto(azar: FuenteAzar, historial: Historial): Reto {
  const anterior = rasgoDe(historial.ultimoReto);
  const disponibles = TIPOS.filter(
    (t) => !(esJuego(t) && anterior.categoria === 'minijuego' && t === anterior.rasgo),
  );
  const tipo = elegir(azar, disponibles);

  if (esJuego(tipo)) {
    return { tipo: 'minijuego', id: `juego:${tipo}`, categoria: 'minijuego', juego: tipo };
  }

  if (tipo === 'matematicas') {
    const evitar = anterior.categoria === 'matematicas' ? (anterior.rasgo ?? undefined) : undefined;
    let pregunta = generarMatematicas(azar, evitar);
    for (let i = 0; i < 5 && pregunta.id === historial.ultimoReto; i++) {
      pregunta = generarMatematicas(azar, evitar);
    }
    return { tipo: 'pregunta', id: pregunta.id, categoria: 'matematicas', pregunta };
  }

  const evitarTema =
    anterior.categoria === 'cultura' && anterior.rasgo ? TEMA_POR_PREFIJO[anterior.rasgo] : undefined;
  const pregunta = preguntaDeCultura(azar, historial.vistos, evitarTema);
  return { tipo: 'pregunta', id: pregunta.id, categoria: 'cultura', pregunta };
}
