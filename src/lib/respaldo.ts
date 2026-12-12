/**
 * Enlace de respaldo del progreso (ofuscación y suma de control).
 *
 * Es disuasión, no seguridad: el sitio es estático y quien inspeccione el código
 * puede revertir el formato; solo evita enlaces triviales y errores al copiar.
 */

import type { Progreso } from './progreso';
import { validarProgreso } from './progreso';

const PREFIJO = 'r1.';
const SEMILLA_XOR = 0x7e57ab1e;

/** Generador determinista (mulberry32) que hace de flujo de claves. */
function flujo(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) & 0xff;
  };
}

function mezclar(bytes: Uint8Array): Uint8Array {
  const siguiente = flujo(SEMILLA_XOR);
  const salida = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) salida[i] = bytes[i]! ^ siguiente();
  return salida;
}

const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;

function fnv1a(bytes: Uint8Array): number {
  let h = FNV_OFFSET;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, FNV_PRIME) >>> 0;
  }
  return h >>> 0;
}

function aBase64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array | null {
  try {
    const b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binario = atob(b64 + pad);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function ponerSuma(bytes: Uint8Array): Uint8Array {
  const suma = fnv1a(bytes);
  const bloque = new Uint8Array(bytes.length + 4);
  bloque.set(bytes);
  bloque[bytes.length] = suma & 0xff;
  bloque[bytes.length + 1] = (suma >>> 8) & 0xff;
  bloque[bytes.length + 2] = (suma >>> 16) & 0xff;
  bloque[bytes.length + 3] = (suma >>> 24) & 0xff;
  return bloque;
}

function leerSuma(bloque: Uint8Array): { datos: Uint8Array; suma: number } | null {
  if (bloque.length < 5) return null;
  const datos = bloque.subarray(0, bloque.length - 4);
  const suma =
    bloque[bloque.length - 4]! |
    (bloque[bloque.length - 3]! << 8) |
    (bloque[bloque.length - 2]! << 16) |
    (bloque[bloque.length - 1]! << 24);
  return { datos, suma: suma >>> 0 };
}

interface Compacto {
  a: number[];
  i: Record<string, number>;
  s?: Progreso['sorpresas'];
  h?: Progreso['hitos'];
}

function aProgreso(c: Compacto): Progreso {
  return validarProgreso({
    abiertos: c.a,
    intentos: c.i,
    vistos: [],
    ultimoReto: null,
    sorpresas: c.s ?? {},
    hitos: c.h ?? [],
  });
}

function compactar(p: Progreso): Compacto {
  const c: Compacto = { a: p.abiertos, i: p.intentos };
  if (Object.keys(p.sorpresas).length > 0) c.s = p.sorpresas;
  if (p.hitos.length > 0) c.h = p.hitos;
  return c;
}

export function codificarRespaldo(p: Progreso): string {
  const json = JSON.stringify(compactar(validarProgreso(p)));
  const claro = new TextEncoder().encode(json);
  const cifrado = mezclar(claro);
  return PREFIJO + aBase64Url(ponerSuma(cifrado));
}

export function decodificarRespaldo(codigo: string): Progreso | null {
  if (!codigo.startsWith(PREFIJO)) return null;
  const bloque = deBase64Url(codigo.slice(PREFIJO.length));
  if (!bloque) return null;
  const leido = leerSuma(bloque);
  if (!leido || fnv1a(leido.datos) !== leido.suma) return null;
  try {
    const texto = new TextDecoder().decode(mezclar(leido.datos));
    const c = JSON.parse(texto) as Compacto;
    if (!c || typeof c !== 'object' || !Array.isArray(c.a) || typeof c.i !== 'object') return null;
    return aProgreso(c);
  } catch {
    return null;
  }
}