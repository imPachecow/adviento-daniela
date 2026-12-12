/**
 * Reto «Críptico del día»: una pista de crucigrama críptico al día (src/data/cripticos.ts),
 * jugada con el widget de src/scripts/criptico.ts.
 *
 * Es el único reto en DOM y no en lienzo: hay que escribir una respuesta y leer la frase con
 * sus marcas, y el teclado de la hoja evita el del sistema en el iPhone. La guardia sigue
 * vigilando igual (el widget va dentro del contenedor protegido) y bloquea copiar y seleccionar.
 *
 * La pista sale solo de la fecha de Bogotá (hora verificada, nunca el reloj del aparato): el
 * mismo día es la misma pista en cada intento, y la dificultad rota fácil → media → difícil.
 * Las ayudas gastadas se recuerdan ese día (definición, indicador y relleno una vez; letras, tres).
 */
import type { ContextoReto, FechaCivil, RetoMontado } from '../../tipos';
import type { Dificultad, PistaCriptica } from '../../criptico';
import { ANIO_CALENDARIO, MES_CALENDARIO, fechaEnBogota, ultimaHoraVerificada } from '../../tiempo';
import { CRIPTICOS } from '../../../data/cripticos';
import { montarCriptico } from '../../../scripts/criptico';

const NIVELES: readonly Dificultad[] = ['facil', 'media', 'dificil'];
const NOMBRE_NIVEL: Record<Dificultad, string> = { facil: 'fácil', media: 'media', dificil: 'difícil' };
/** Segundos de cada nivel, antes del factor de las series de adelanto. */
export const SEGUNDOS: Record<Dificultad, number> = { facil: 180, media: 240, dificil: 300 };
/** Lo que se ve la explicación antes de cerrar el reto. */
const ESPERA_VICTORIA_MS = 2800;
const DIA_MS = 86_400_000;

const modulo = (a: number, n: number): number => ((a % n) + n) % n;

/** Hoy en Bogotá según la última hora verificada; sin ella, el día de diciembre que se está abriendo. */
export function fechaDelCriptico(diaAbierto: number): FechaCivil {
  const ms = ultimaHoraVerificada();
  return ms !== null ? fechaEnBogota(ms) : { anio: ANIO_CALENDARIO, mes: MES_CALENDARIO, dia: diaAbierto };
}

export interface CripticoDelDia {
  /** 'AAAA-MM-DD' en Bogotá: la clave de las ayudas del día. */
  fecha: string;
  pista: PistaCriptica;
  segundos: number;
}

/** La pista de una fecha: cada nivel vuelve cada tres días con la siguiente de su lista. */
export function prepararCriptico(fecha: FechaCivil, banco: readonly PistaCriptica[] = CRIPTICOS): CripticoDelDia {
  const n = Math.round((Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia) - Date.UTC(ANIO_CALENDARIO, 11, 1)) / DIA_MS);
  const nivel = NIVELES[modulo(n, 3)] as Dificultad;
  const lista = banco.filter((p) => p.dificultad === nivel);
  const pista = (lista[modulo(Math.floor(n / 3), lista.length)] ?? banco[0]) as PistaCriptica;
  const iso = `${fecha.anio}-${String(fecha.mes).padStart(2, '0')}-${String(fecha.dia).padStart(2, '0')}`;
  return { fecha: iso, pista, segundos: SEGUNDOS[pista.dificultad] };
}

/** Lo que la página muestra en la antesala del reto. */
export function fichaDe(c: CripticoDelDia): { nombre: string; segundos: number; regla: string } {
  return {
    nombre: 'Críptico del día',
    segundos: c.segundos,
    regla: `Una pista de crucigrama críptico (nivel ${NOMBRE_NIVEL[c.pista.dificultad]}): una parte define la palabra y otra juega con sus letras. Las ayudas restan puntos.`,
  };
}

export function montarRetoCriptico(contexto: ContextoReto, c: CripticoDelDia): RetoMontado {
  const { lienzo, cronometro } = contexto;
  let terminado = false;
  let espera: ReturnType<typeof setTimeout> | undefined;
  const terminar = (resultado: Parameters<ContextoReto['alTerminar']>[0]): void => {
    if (terminado) return;
    terminado = true;
    contexto.alTerminar(resultado);
  };

  const widget = montarCriptico(c.pista, {
    memoria: `adviento-daniela:criptico:${c.fecha}`,
    alResolver: ({ puntos }) => {
      cronometro.detener();
      contexto.anunciar(`¡Resuelto! ${puntos} puntos`);
      espera = setTimeout(() => terminar({ superado: true }), ESPERA_VICTORIA_MS);
    },
  });
  // El lienzo que monta la página no se usa: el widget ocupa su sitio.
  lienzo.hidden = true;
  lienzo.after(widget);
  widget.focus({ preventScroll: true });

  cronometro.iniciar(c.segundos, () => {
    widget.inert = true;
    terminar({ superado: false, motivo: 'tiempo' });
  });
  contexto.anunciar('Escribe la respuesta y pulsa «¡Comprobar!»');

  return {
    destruir() {
      clearTimeout(espera);
      widget.remove();
      lienzo.hidden = false;
    },
  };
}
