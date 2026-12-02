/**
 * Cortina de privacidad para quien encuentre el enlace: no es seguridad real
 * (sitio estático, repositorio público; hay 366 fechas posibles).
 * Solo pide la fecha una vez por dispositivo vía localStorage.
 */

export const CLAVE_ALMACENAMIENTO = 'adviento-daniela:acceso:v1';

/** SHA-256 de `adviento-daniela:` + fecha correcta en formato dd-mm (con ceros). */
export const RESUMEN_ACCESO =
  '958673a6f283aa706796aa0d6f7dcd548f01c50eb7133af7ca60bd67fae06fa2' as const;

const PREFIJO_HASH = 'adviento-daniela:';

const MESES: Readonly<Record<string, number>> = {
  enero: 1,
  ene: 1,
  febrero: 2,
  feb: 2,
  marzo: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  mayo: 5,
  may: 5,
  junio: 6,
  jun: 6,
  julio: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  septiembre: 9,
  sept: 9,
  sep: 9,
  setiembre: 9,
  set: 9,
  octubre: 10,
  oct: 10,
  noviembre: 11,
  nov: 11,
  diciembre: 12,
  dic: 12,
};

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '');
}

function limpiar(texto: string): string {
  let s = sinAcentos(texto.toLowerCase().trim());
  s = s.replace(/\bde\b|\bdel\b/gi, ' ');
  s = s.replace(/[^\da-z\s/.-]/gi, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

function validar(dia: number, mes: number): { dia: number; mes: number } | null {
  if (!Number.isInteger(dia) || !Number.isInteger(mes) || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const ultimo = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1]!;
  if (dia > ultimo) return null;
  return { dia, mes };
}

function porNombre(texto: string): { dia: number; mes: number } | null {
  const t = texto;
  for (const [nombre, mes] of Object.entries(MESES)) {
    if (!new RegExp(`\\b${nombre}\\b`, 'i').test(t)) continue;
    const d1 = t.match(new RegExp(`(\\d{1,2})\\s*${nombre}\\b`, 'i'));
    if (d1) return validar(Number(d1[1]), mes);
    const d2 = t.match(new RegExp(`\\b${nombre}\\s*(\\d{1,2})`, 'i'));
    if (d2) return validar(Number(d2[1]), mes);
  }
  return null;
}

function parNumerico(a: number, b: number): { dia: number; mes: number } | null {
  if (a > 12 && b >= 1 && b <= 12) return validar(a, b);
  if (b > 12 && a >= 1 && a <= 12) return validar(b, a);
  if (a > 12) return validar(a, b);
  if (b > 12) return validar(b, a);
  return validar(a, b);
}

function porNumeros(texto: string): { dia: number; mes: number } | null {
  const compacto = texto.replace(/\s/g, '');
  const junto = /^(\d{2})(\d{2})$/.exec(compacto);
  if (junto) return validar(Number(junto[1]), Number(junto[2]));

  const separado = texto.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*\d{2,4})?/);
  if (separado) return parNumerico(Number(separado[1]), Number(separado[2]));
  return null;
}

function ddMm(dia: number, mes: number): string {
  return `${String(dia).padStart(2, '0')}-${String(mes).padStart(2, '0')}`;
}

async function resumir(cadena: string): Promise<string> {
  const datos = new TextEncoder().encode(cadena);
  const hash = await crypto.subtle.digest('SHA-256', datos);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lee una fecha escrita como sea («29 de mayo», «29/05», «mayo 29»…); el año se ignora. null si no es una fecha. */
export function normalizarFecha(entrada: string): { dia: number; mes: number } | null {
  const texto = limpiar(entrada);
  if (!texto) return null;
  return porNombre(texto) ?? porNumeros(texto);
}

/** ¿La fecha escrita es la clave? Compara su resumen con el guardado: la fecha nunca aparece en el código. */
export async function esClave(entrada: string): Promise<boolean> {
  const fecha = normalizarFecha(entrada);
  if (!fecha) return false;
  try {
    return (await resumir(`${PREFIJO_HASH}${ddMm(fecha.dia, fecha.mes)}`)) === RESUMEN_ACCESO;
  } catch {
    return false;
  }
}

export function accesoConcedido(): boolean {
  try {
    return localStorage.getItem(CLAVE_ALMACENAMIENTO) === RESUMEN_ACCESO;
  } catch {
    return false;
  }
}

export function concederAcceso(): void {
  try {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, RESUMEN_ACCESO);
  } catch {
    /* sin almacenamiento local */
  }
}