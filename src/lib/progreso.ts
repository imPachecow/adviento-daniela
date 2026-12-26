/** Progreso del calendario en localStorage (con respaldo en memoria). */
import { CARTA_SECRETA_MAXIMA, DIA_MAXIMO } from '../data/secretos';

export interface Progreso {
  /** Días (1–24, y los del suplemento cuando tengan carta) cuya carta ya se desbloqueó, ordenados. */
  abiertos: number[];
  /** Ids de retos ya presentados (los más recientes al final, máximo 240). */
  vistos: string[];
  /** Id del último reto presentado. */
  ultimoReto: string | null;
  /** Intentos fallidos por día: { "3": 2 }. */
  intentos: Record<string, number>;
  /** Estado de las sorpresas por día: { "5": { canjeado: "5 de diciembre" } }. */
  sorpresas: Record<string, EstadoSorpresa>;
  /** Secretos ya descubiertos (src/data/secretos.ts). Solo crecen, como los días abiertos. */
  hitos: string[];
}

export interface EstadoSorpresa {
  /** Fecha legible en que se canjeó el vale. */
  canjeado?: string;
  /** El rasca y gana ya se destapó. */
  rascado?: true;
  /** El críptico ya se resolvió. */
  descifrado?: true;
  /** La carta nueva del día (secreto del abrazo) ya se ganó jugando la ruleta. */
  nueva?: true;
  /** Plancha con la que ella pintó la esfera de Navidad. */
  pintura?: Pintura;
  /** Cuántas cosas ya sacó de la media de Navidad (1–9). */
  sacados?: number;
  /** El chocolate ya se revolvió. */
  revuelto?: true;
  /** El ramo ya floreció una vez (después se abre florecido). */
  florecido?: true;
  /** Las velas del pastel ya se soplaron. */
  soplado?: true;
  /** Fase de la inocentada del 28 (1 broma vista, 2 ruleta ganada, 3 cupón de mentiras destapado). */
  fase?: number;
  /** Uvas ya arrancadas: una cifra binaria de 12 (la uva i es el bit i). */
  uvas?: number;
}

/** Las tintas de la casa para la bolita de Navidad (planchas de proceso y sus mezclas). */
export const PINTURAS = ['rojo', 'cian', 'amarillo', 'verde', 'naranja', 'azul-noche'] as const;
export type PinturaDeLaCasa = (typeof PINTURAS)[number];
/** Una tinta de la casa o cualquier color libre del selector (#rrggbb). */
export type Pintura = PinturaDeLaCasa | `#${string}`;

function pinturaValida(x: unknown): x is Pintura {
  return typeof x === 'string' && ((PINTURAS as readonly string[]).includes(x) || /^#[0-9a-f]{6}$/i.test(x));
}

/** Clave del progreso en localStorage (también la lee el script del <head> de Plana.astro). */
export const CLAVE_PROGRESO = 'adviento-daniela:progreso:v1';
const CLAVE = CLAVE_PROGRESO;
const CLAVE_COPIA = 'adviento-daniela:progreso:v1:copia';
const CLAVE_RESCATE = 'adviento-daniela:progreso:v1:rescate';
const MAX_VISTOS = 240;

function vacio(): Progreso {
  return { abiertos: [], vistos: [], ultimoReto: null, intentos: {}, sorpresas: {}, hitos: [] };
}

// Respaldo si localStorage no está disponible.
let enMemoria: Progreso = vacio();

function diaValido(d: unknown): d is number {
  return typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= DIA_MAXIMO;
}

/** Las sorpresas guardan estado por carta: días del calendario y cartas de los regalos secretos. */
function claveSorpresaValida(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= CARTA_SECRETA_MAXIMA;
}

const ID_HITO = /^[a-z0-9-]{1,32}$/;

function hitoValido(h: unknown): h is string {
  return typeof h === 'string' && ID_HITO.test(h);
}

export function validarProgreso(bruto: unknown): Progreso {
  const p = vacio();
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return p;
  const o = bruto as Record<string, unknown>;
  if (Array.isArray(o.abiertos)) {
    p.abiertos = [...new Set(o.abiertos.filter(diaValido))].sort((a, b) => a - b);
  }
  if (Array.isArray(o.vistos)) {
    p.vistos = o.vistos.filter((x): x is string => typeof x === 'string').slice(-MAX_VISTOS);
  }
  if (typeof o.ultimoReto === 'string') p.ultimoReto = o.ultimoReto;
  if (typeof o.intentos === 'object' && o.intentos !== null && !Array.isArray(o.intentos)) {
    for (const [k, v] of Object.entries(o.intentos as Record<string, unknown>)) {
      if (diaValido(Number(k)) && typeof v === 'number' && Number.isInteger(v) && v > 0) p.intentos[k] = v;
    }
  }
  if (typeof o.sorpresas === 'object' && o.sorpresas !== null && !Array.isArray(o.sorpresas)) {
    for (const [k, v] of Object.entries(o.sorpresas as Record<string, unknown>)) {
      if (!claveSorpresaValida(Number(k)) || typeof v !== 'object' || v === null) continue;
      const e = v as Record<string, unknown>;
      const estado: EstadoSorpresa = {};
      if (typeof e.canjeado === 'string') estado.canjeado = e.canjeado;
      if (e.rascado === true) estado.rascado = true;
      if (e.descifrado === true) estado.descifrado = true;
      if (e.nueva === true) estado.nueva = true;
      if (pinturaValida(e.pintura)) estado.pintura = e.pintura;
      if (typeof e.sacados === 'number' && Number.isInteger(e.sacados) && e.sacados >= 1 && e.sacados <= 9) estado.sacados = e.sacados;
      if (e.revuelto === true) estado.revuelto = true;
      if (e.florecido === true) estado.florecido = true;
      if (e.soplado === true) estado.soplado = true;
      if (typeof e.fase === 'number' && Number.isInteger(e.fase) && e.fase >= 1 && e.fase <= 9) estado.fase = e.fase;
      if (typeof e.uvas === 'number' && Number.isInteger(e.uvas) && e.uvas >= 1 && e.uvas <= 0xfff) estado.uvas = e.uvas;
      if (Object.keys(estado).length > 0) p.sorpresas[k] = estado;
    }
  }
  if (Array.isArray(o.hitos)) p.hitos = [...new Set(o.hitos.filter(hitoValido))];
  return p;
}

function almacen(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function intentarParsear(cadena: string): Progreso | null {
  try {
    return validarProgreso(JSON.parse(cadena));
  } catch {
    return null;
  }
}

function reescribirPrincipal(a: Storage, p: Progreso): void {
  try {
    a.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* sin espacio */
  }
}

function rescatarPrincipalRoto(a: Storage, cadena: string): void {
  try {
    if (a.getItem(CLAVE_RESCATE) !== null) return;
    a.setItem(CLAVE_RESCATE, cadena);
  } catch {
    /* ignorar */
  }
}

function leerDesdeAlmacen(a: Storage): Progreso {
  const principal = a.getItem(CLAVE);
  const copia = a.getItem(CLAVE_COPIA);

  if (principal !== null) {
    const valido = intentarParsear(principal);
    if (valido) {
      // Un progreso guardado antes de existir la copia espejo la estrena aquí, sin esperar a otra escritura.
      if (copia === null) {
        try {
          a.setItem(CLAVE_COPIA, principal);
        } catch {
          /* sin espacio */
        }
      }
      return valido;
    }
    rescatarPrincipalRoto(a, principal);
    if (copia !== null) {
      const desdeCopia = intentarParsear(copia);
      if (desdeCopia) {
        reescribirPrincipal(a, desdeCopia);
        return desdeCopia;
      }
    }
    return vacio();
  }

  if (copia !== null) {
    const desdeCopia = intentarParsear(copia);
    if (desdeCopia) {
      reescribirPrincipal(a, desdeCopia);
      return desdeCopia;
    }
  }
  return vacio();
}

export function leerProgreso(): Progreso {
  try {
    const a = almacen();
    if (!a) return validarProgreso(enMemoria);
    return leerDesdeAlmacen(a);
  } catch {
    return vacio();
  }
}

/** Los días abiertos y los secretos solo crecen: lo ya guardado se suma siempre a lo que se escribe. */
function sinPerderAbiertos(a: Storage | null, p: Progreso): Progreso {
  if (!a) return p;
  const previo = leerDesdeAlmacen(a);
  let out = p;
  if (!previo.abiertos.every((d) => p.abiertos.includes(d))) {
    out = { ...out, abiertos: [...new Set([...previo.abiertos, ...p.abiertos])].sort((x, y) => x - y) };
  }
  if (!previo.hitos.every((h) => p.hitos.includes(h))) {
    out = { ...out, hitos: [...new Set([...previo.hitos, ...p.hitos])] };
  }
  return out;
}

function guardar(nuevo: Progreso): Progreso {
  let p = nuevo;
  try {
    p = sinPerderAbiertos(almacen(), nuevo);
  } catch {
    /* sin almacenamiento legible: se guarda tal cual */
  }
  enMemoria = p;
  const cadena = JSON.stringify(p);
  try {
    const a = almacen();
    a?.setItem(CLAVE, cadena);
    a?.setItem(CLAVE_COPIA, cadena);
  } catch {
    /* sin almacenamiento: queda en memoria */
  }
  return p;
}

function fusionarSorpresa(a: EstadoSorpresa, b: EstadoSorpresa): EstadoSorpresa {
  const estado: EstadoSorpresa = {};
  const ca = a.canjeado;
  const cb = b.canjeado;
  if (ca && cb) {
    estado.canjeado = ca <= cb ? ca : cb;
  } else if (ca || cb) {
    estado.canjeado = ca ?? cb;
  }
  if (a.rascado || b.rascado) estado.rascado = true;
  if (a.descifrado || b.descifrado) estado.descifrado = true;
  if (a.nueva || b.nueva) estado.nueva = true;
  const pintura = b.pintura ?? a.pintura;
  if (pintura) estado.pintura = pintura;
  const sacados = Math.max(a.sacados ?? 0, b.sacados ?? 0);
  if (sacados) estado.sacados = sacados;
  if (a.revuelto || b.revuelto) estado.revuelto = true;
  if (a.florecido || b.florecido) estado.florecido = true;
  if (a.soplado || b.soplado) estado.soplado = true;
  // La inocentada solo avanza; las uvas arrancadas se suman.
  const fase = Math.max(a.fase ?? 0, b.fase ?? 0);
  if (fase) estado.fase = fase;
  const uvas = (a.uvas ?? 0) | (b.uvas ?? 0);
  if (uvas) estado.uvas = uvas;
  return estado;
}

function fusionarVistos(a: string[], b: string[]): string[] {
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const id of [...a, ...b]) {
    if (vistos.has(id)) continue;
    vistos.add(id);
    out.push(id);
  }
  return out.slice(-MAX_VISTOS);
}

export function fusionarProgreso(a: Progreso, b: Progreso): Progreso {
  const abiertos = [...new Set([...a.abiertos, ...b.abiertos])].sort((x, y) => x - y);
  const intentos: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a.intentos), ...Object.keys(b.intentos)])) {
    const m = Math.max(a.intentos[k] ?? 0, b.intentos[k] ?? 0);
    if (m > 0) intentos[k] = m;
  }
  const sorpresas: Record<string, EstadoSorpresa> = {};
  for (const k of new Set([...Object.keys(a.sorpresas), ...Object.keys(b.sorpresas)])) {
    const fusion = fusionarSorpresa(a.sorpresas[k] ?? {}, b.sorpresas[k] ?? {});
    if (Object.keys(fusion).length > 0) sorpresas[k] = fusion;
  }
  return {
    abiertos,
    vistos: fusionarVistos(a.vistos, b.vistos),
    ultimoReto: a.ultimoReto ?? b.ultimoReto,
    intentos,
    sorpresas,
    hitos: [...new Set([...a.hitos, ...b.hitos])],
  };
}

export function importarProgreso(p: Progreso): Progreso {
  const fusionado = fusionarProgreso(leerProgreso(), validarProgreso(p));
  return guardar(fusionado);
}

export function pedirAlmacenPersistente(): void {
  try {
    void navigator.storage?.persist?.();
  } catch {
    /* el navegador puede no exponer la API */
  }
}

export function estaAbierto(dia: number): boolean {
  return diaValido(dia) && leerProgreso().abiertos.includes(dia);
}

export function marcarAbierto(dia: number): Progreso {
  const p = leerProgreso();
  if (!diaValido(dia) || p.abiertos.includes(dia)) return p;
  p.abiertos = [...p.abiertos, dia].sort((a, b) => a - b);
  return guardar(p);
}

export function registrarReto(id: string): Progreso {
  const p = leerProgreso();
  if (typeof id !== 'string' || id === '') return p;
  p.vistos = [...p.vistos.filter((x) => x !== id), id].slice(-MAX_VISTOS);
  p.ultimoReto = id;
  return guardar(p);
}

export function registrarIntentoFallido(dia: number): Progreso {
  const p = leerProgreso();
  if (!diaValido(dia)) return p;
  p.intentos[String(dia)] = (p.intentos[String(dia)] ?? 0) + 1;
  return guardar(p);
}

export function estadoSorpresa(dia: number): EstadoSorpresa {
  return leerProgreso().sorpresas[String(dia)] ?? {};
}

export function marcarSorpresa(dia: number, cambio: EstadoSorpresa): Progreso {
  const p = leerProgreso();
  if (!claveSorpresaValida(dia)) return p;
  p.sorpresas[String(dia)] = { ...p.sorpresas[String(dia)], ...cambio };
  return guardar(p);
}

export function tieneHito(id: string): boolean {
  return leerProgreso().hitos.includes(id);
}

/** Guarda un secreto descubierto. Devuelve true si es nuevo. */
export function marcarHito(id: string): boolean {
  const p = leerProgreso();
  if (!hitoValido(id) || p.hitos.includes(id)) return false;
  p.hitos = [...p.hitos, id];
  guardar(p);
  return true;
}

export function reiniciarProgreso(): void {
  enMemoria = vacio();
  try {
    const a = almacen();
    a?.removeItem(CLAVE);
    a?.removeItem(CLAVE_COPIA);
  } catch {
    /* ignorar */
  }
}