/**
 * Carga perezosa del código de cada reto: solo se descarga al jugar.
 * Se carga en la antesala, así el reto queda listo y su ficha se puede mostrar.
 *
 * Cada módulo se resuelve por separado con `import.meta.glob`: si uno falta,
 * solo ese reto falla (aviso «No pude preparar el reto») y los demás siguen
 * funcionando. Los tipos sí se importan de forma estricta, así que
 * `astro check` avisa si un módulo falta o cambia su firma, y el componente
 * DialogoReto lo advierte también al compilar.
 */
import type { ContextoReto, RetoMontado } from '../lib/tipos';
import type { Reto } from '../lib/retos/sorteo';

type ModuloPregunta = typeof import('../lib/retos/pregunta-lienzo');
type ModuloMemoria = typeof import('../lib/retos/juegos/memoria');
type ModuloCriptico = typeof import('../lib/retos/juegos/criptico');
type ModuloDeslizante = typeof import('../lib/retos/juegos/deslizante');
type ModuloParejas = typeof import('../lib/retos/juegos/parejas');
type ModuloPuntos = typeof import('../lib/retos/juegos/puntos');

export type Montador = (contexto: ContextoReto) => RetoMontado;

/** Ficha que exporta cada minijuego (`FICHA`) para presentarlo en la antesala. */
export interface Ficha {
  nombre: string;
  segundos: number;
  regla: string;
}

export interface RetoCargado {
  montar: Montador;
  /** Solo los minijuegos traen ficha; las preguntas se presentan con su categoría. */
  ficha: Ficha | null;
}

const MODULOS = import.meta.glob([
  '../lib/retos/pregunta-lienzo.ts',
  '../lib/retos/juegos/memoria.ts',
  '../lib/retos/juegos/criptico.ts',
  '../lib/retos/juegos/deslizante.ts',
  '../lib/retos/juegos/parejas.ts',
  '../lib/retos/juegos/puntos.ts',
]);

async function cargar<T>(ruta: string): Promise<T> {
  const importar = MODULOS[ruta];
  if (!importar) throw new Error('Reto no disponible');
  return (await importar()) as T;
}

/** `dia` es el día que se abre: el críptico lo usa si no hay hora verificada. */
export async function cargarReto(reto: Reto, dia: number): Promise<RetoCargado> {
  if (reto.tipo === 'pregunta') {
    const { montarPregunta } = await cargar<ModuloPregunta>('../lib/retos/pregunta-lienzo.ts');
    const pregunta = reto.pregunta;
    return { montar: (contexto) => montarPregunta(contexto, pregunta), ficha: null };
  }
  switch (reto.juego) {
    case 'memoria': {
      const m = await cargar<ModuloMemoria>('../lib/retos/juegos/memoria.ts');
      return { montar: m.montarMemoria, ficha: m.FICHA };
    }
    case 'criptico': {
      const m = await cargar<ModuloCriptico>('../lib/retos/juegos/criptico.ts');
      // La pista del día (y su tiempo, según el nivel) se fija al cargar, como la pregunta.
      const delDia = m.prepararCriptico(m.fechaDelCriptico(dia));
      return { montar: (contexto) => m.montarRetoCriptico(contexto, delDia), ficha: m.fichaDe(delDia) };
    }
    case 'deslizante': {
      const m = await cargar<ModuloDeslizante>('../lib/retos/juegos/deslizante.ts');
      return { montar: m.montarDeslizante, ficha: m.FICHA };
    }
    case 'parejas': {
      const m = await cargar<ModuloParejas>('../lib/retos/juegos/parejas.ts');
      return { montar: m.montarParejas, ficha: m.FICHA };
    }
    case 'puntos': {
      const m = await cargar<ModuloPuntos>('../lib/retos/juegos/puntos.ts');
      return { montar: m.montarPuntos, ficha: m.FICHA };
    }
  }
}
