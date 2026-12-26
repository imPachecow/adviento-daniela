/**
 * Colores de la bolita de Navidad: las seis tintas de la casa y cualquier
 * color libre (#rrggbb) que ella escoja en el selector. Sin three.js: lo usan
 * la carta, el objeto 3D y la bolita que cuelga del título.
 */
import { PINTURAS, type Pintura, type PinturaDeLaCasa } from '../../lib/progreso';

export const HEX_PINTURA: Record<PinturaDeLaCasa, string> = {
  rojo: '#e4372c',
  cian: '#1ba3dc',
  amarillo: '#f5d223',
  verde: '#3d9a46',
  naranja: '#ec8a2a',
  'azul-noche': '#16507f',
};

export function esDeLaCasa(p: Pintura): p is PinturaDeLaCasa {
  return (PINTURAS as readonly string[]).includes(p);
}

export function hexDe(p: Pintura): string {
  return esDeLaCasa(p) ? HEX_PINTURA[p] : p.toLowerCase();
}

/** ¿Es un color claro? (letras y bandas en rojo encima; si no, en papel y dorado). */
export function esClara(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const canal = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
  return l > 0.36;
}

/** Tono (0–360), saturación y brillo (0–1) → #rrggbb. */
export function hsvAHex(h: number, s: number, v: number): string {
  const f = (n: number): number => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${[f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
}

export function hexAHsv(hex: string): { h: number; s: number; v: number } {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: h * 60, s: max ? d / max : 0, v: max };
}

/** La bolita que cuelga del título toma el color (lo lee también el <head> de Plana.astro al cargar). */
export function pintarColgado(p: Pintura): void {
  const raiz = document.documentElement;
  if (esDeLaCasa(p)) {
    raiz.dataset.esferaTinta = p;
    return;
  }
  raiz.dataset.esferaTinta = 'libre';
  raiz.style.setProperty('--esfera-libre', p);
  raiz.style.setProperty('--esfera-banda', esClara(p) ? HEX_PINTURA.rojo : HEX_PINTURA.amarillo);
}
