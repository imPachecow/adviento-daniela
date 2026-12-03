/**
 * El día 24 solo se abre con una contraseña que se dice de viva voz.
 * Como la clave de entrada (acceso.ts), el código no guarda la contraseña:
 * solo el resumen SHA-256 de `adviento-daniela:dia24:` + sus cifras.
 * Es una cortina, no seguridad: el sitio es estático y el repositorio público.
 */

export const DIA_SELLADO = 24;

/** SHA-256 de `adviento-daniela:dia24:` + las cifras de la contraseña. */
export const RESUMEN_DIA24 = 'a1ff07b7dadc8fdb88c1bcfcdcfdab74dec063213ac8d4fa89f0ef60fd7f78e7' as const;

/** ¿Es la contraseña? Solo cifras; se ignoran los espacios de los extremos. */
export async function esClave24(texto: string): Promise<boolean> {
  const cifras = texto.trim();
  if (!/^\d+$/.test(cifras)) return false;
  try {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`adviento-daniela:dia24:${cifras}`));
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === RESUMEN_DIA24;
  } catch {
    return false;
  }
}
