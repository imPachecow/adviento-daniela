/**
 * Racha e insignias del álbum (clave aparte del progreso).
 */
import type { FechaCivil } from './tipos';
import { fechaEnBogota } from './tiempo';
import { leerProgreso } from './progreso';

const CLAVE = 'adviento-daniela:logros:v1';

export type IdInsignia =
  | 'primera'
  | 'racha3'
  | 'racha7'
  | 'adelantada'
  | 'serie5'
  | 'coleccionista'
  | 'album';

export interface Logros {
  /** Fecha civil AAAA-MM-DD (Bogotá) en que se abrió cada día, si hubo hora verificada. */
  fechasPorDia: Record<string, string>;
  /** Fechas civiles distintas con al menos una apertura (para la racha). */
  fechasActivas: string[];
  seriesGanadas: number;
  mejorSerie: number;
  /** Insignias cuya animación de sello ya se mostró en el álbum. */
  insigniasEstampadas: IdInsignia[];
  /** Marca de migración desde progreso previo sin logros. */
  migrado?: true;
}

export interface InfoInsignia {
  id: IdInsignia;
  nombre: string;
  como: string;
}

export const CATALOGO_INSIGNIAS: readonly InfoInsignia[] = [
  {
    id: 'primera',
    nombre: 'Primera carta',
    como: 'Gana tu primer día del calendario y desbloquea la estampilla.',
  },
  {
    id: 'racha3',
    nombre: '3 días seguidos',
    como: 'Abre al menos una carta tres días civiles seguidos (con la fecha verificada).',
  },
  {
    id: 'racha7',
    nombre: 'Una semana seguida',
    como: 'Siete días civiles seguidos abriendo cartas: constancia de imprenta.',
  },
  {
    id: 'adelantada',
    nombre: 'Adelantada',
    como: 'Gana una serie de adelanto y abre un día antes de tiempo.',
  },
  {
    id: 'serie5',
    nombre: 'Serie de 5',
    como: 'Completa una serie de adelanto de cinco retos o más seguidos.',
  },
  {
    id: 'coleccionista',
    nombre: 'Coleccionista',
    como: 'Junta doce estampillas en tu álbum.',
  },
  {
    id: 'album',
    nombre: 'Álbum completo',
    como: 'Las veinticuatro estampillas: diciembre entero en tu colección.',
  },
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function vacio(): Logros {
  return { fechasPorDia: {}, fechasActivas: [], seriesGanadas: 0, mejorSerie: 0, insigniasEstampadas: [] };
}

let enMemoria: Logros = vacio();

function validarFecha(s: unknown): s is string {
  return typeof s === 'string' && ISO.test(s);
}

export function fechaIso(f: FechaCivil): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${f.anio}-${p(f.mes)}-${p(f.dia)}`;
}

function msCivil(f: FechaCivil): number {
  return Date.UTC(f.anio, f.mes - 1, f.dia, 5, 0, 0);
}

function diaAnteriorIso(iso: string): string | null {
  const partes = iso.split('-').map(Number);
  if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n))) return null;
  const ms = msCivil({ anio: partes[0]!, mes: partes[1]!, dia: partes[2]! }) - 86_400_000;
  return fechaIso(fechaEnBogota(ms));
}

export function validarLogros(bruto: unknown): Logros {
  const l = vacio();
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return l;
  const o = bruto as Record<string, unknown>;
  if (typeof o.fechasPorDia === 'object' && o.fechasPorDia !== null && !Array.isArray(o.fechasPorDia)) {
    for (const [k, v] of Object.entries(o.fechasPorDia as Record<string, unknown>)) {
      const dia = Number(k);
      if (Number.isInteger(dia) && dia >= 1 && dia <= 24 && validarFecha(v)) l.fechasPorDia[k] = v;
    }
  }
  if (Array.isArray(o.fechasActivas)) {
    l.fechasActivas = [...new Set(o.fechasActivas.filter(validarFecha))].sort();
  }
  if (typeof o.seriesGanadas === 'number' && Number.isInteger(o.seriesGanadas) && o.seriesGanadas >= 0) {
    l.seriesGanadas = o.seriesGanadas;
  }
  if (typeof o.mejorSerie === 'number' && Number.isInteger(o.mejorSerie) && o.mejorSerie >= 0) {
    l.mejorSerie = o.mejorSerie;
  }
  if (Array.isArray(o.insigniasEstampadas)) {
    const ids = new Set<IdInsignia>();
    for (const x of o.insigniasEstampadas) {
      if (CATALOGO_INSIGNIAS.some((i) => i.id === x)) ids.add(x as IdInsignia);
    }
    l.insigniasEstampadas = [...ids];
  }
  if (o.migrado === true) l.migrado = true;
  return l;
}

function almacen(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function guardar(nuevo: Logros): Logros {
  enMemoria = nuevo;
  try {
    almacen()?.setItem(CLAVE, JSON.stringify(nuevo));
  } catch {
    /* sin espacio */
  }
  return nuevo;
}

function leerDesdeAlmacen(a: Storage): Logros | null {
  const raw = a.getItem(CLAVE);
  if (raw === null) return null;
  try {
    return validarLogros(JSON.parse(raw));
  } catch {
    return null;
  }
}

function sinDatosGuardados(l: Logros): boolean {
  return (
    l.fechasActivas.length === 0 &&
    Object.keys(l.fechasPorDia).length === 0 &&
    l.seriesGanadas === 0 &&
    l.mejorSerie === 0 &&
    !l.migrado
  );
}

function migrarDesdeProgreso(l: Logros): Logros {
  const abiertos = leerProgreso().abiertos.length;
  if (abiertos === 0) return l;
  const estampadas = new Set(l.insigniasEstampadas);
  if (abiertos >= 1) estampadas.add('primera');
  if (abiertos >= 12) estampadas.add('coleccionista');
  if (abiertos >= 24) estampadas.add('album');
  return guardar({ ...l, insigniasEstampadas: [...estampadas], migrado: true });
}

function asegurarMigracion(l: Logros): Logros {
  if (l.migrado || !sinDatosGuardados(l)) return l;
  const a = almacen();
  if (a?.getItem(CLAVE) !== null) return l;
  return migrarDesdeProgreso(l);
}

export function leerLogros(): Logros {
  try {
    const a = almacen();
    if (!a) return asegurarMigracion(validarLogros(enMemoria));
    const desde = leerDesdeAlmacen(a);
    if (desde) {
      enMemoria = desde;
      return asegurarMigracion(desde);
    }
    return asegurarMigracion(vacio());
  } catch {
    return vacio();
  }
}

export function calcularRacha(fechasActivas: string[]): number {
  if (fechasActivas.length === 0) return 0;
  const set = new Set(fechasActivas);
  const ultima = [...set].sort().at(-1)!;
  let racha = 1;
  let d: string | null = ultima;
  for (;;) {
    const prev = diaAnteriorIso(d);
    if (!prev || !set.has(prev)) break;
    racha++;
    d = prev;
  }
  return racha;
}

export function insigniasConseguidas(l: Logros, cantidadAbiertos: number): Set<IdInsignia> {
  const ids = new Set<IdInsignia>();
  const racha = calcularRacha(l.fechasActivas);
  if (cantidadAbiertos >= 1) ids.add('primera');
  if (racha >= 3) ids.add('racha3');
  if (racha >= 7) ids.add('racha7');
  if (l.seriesGanadas > 0) ids.add('adelantada');
  if (l.mejorSerie >= 5) ids.add('serie5');
  if (cantidadAbiertos >= 12) ids.add('coleccionista');
  if (cantidadAbiertos >= 24) ids.add('album');
  return ids;
}

export function registrarApertura(dia: number, fechaVerificada: FechaCivil | null): Logros {
  if (!Number.isInteger(dia) || dia < 1 || dia > 24) return leerLogros();
  if (!fechaVerificada) return leerLogros();
  const iso = fechaIso(fechaVerificada);
  const l = leerLogros();
  const fechasPorDia = { ...l.fechasPorDia, [String(dia)]: iso };
  const fechasActivas = [...new Set([...l.fechasActivas, iso])].sort();
  return guardar({ ...l, fechasPorDia, fechasActivas });
}

export function registrarSerieGanada(rondas: number): Logros {
  if (!Number.isInteger(rondas) || rondas < 2) return leerLogros();
  const l = leerLogros();
  return guardar({
    ...l,
    seriesGanadas: l.seriesGanadas + 1,
    mejorSerie: Math.max(l.mejorSerie, rondas),
  });
}

export function marcarInsigniasEstampadas(ids: Iterable<IdInsignia>): Logros {
  const l = leerLogros();
  const estampadas = new Set(l.insigniasEstampadas);
  for (const id of ids) estampadas.add(id);
  return guardar({ ...l, insigniasEstampadas: [...estampadas] });
}

export function insigniasNuevas(l: Logros, cantidadAbiertos: number): IdInsignia[] {
  const conseguidas = insigniasConseguidas(l, cantidadAbiertos);
  const vistas = new Set(l.insigniasEstampadas);
  return CATALOGO_INSIGNIAS.map((i) => i.id).filter((id) => conseguidas.has(id) && !vistas.has(id));
}