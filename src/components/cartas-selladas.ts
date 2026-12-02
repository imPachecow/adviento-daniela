/**
 * Prepara las 24 cartas al compilar: las convierte en CartaLista y las sella.
 * Nunca llegan en claro al HTML; el navegador abre solo la que se ganó.
 */
import { CARTAS, DESPEDIDA, FIRMA, MARCADOR, SALUDO, type Carta, type Sorpresa } from '../data/cartas';
import { sellar, type CartaLista, type ClaseSpotify, type SorpresaLista } from '../lib/cifrado';
import { diasSinGarabato } from './garabatos';

/** open.spotify.com/[intl-xx/][embed/]track|album|playlist|episode/<id>[?si=…] */
const SPOTIFY = /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})(?:[/?#]|$)/;

/** La sorpresa lista para sellar, o undefined (con su aviso) si no se puede usar. */
function sorpresaLista(s: Sorpresa, dia: number, avisos: string[]): SorpresaLista | undefined {
  if (s.tipo === 'cancion') {
    const m = SPOTIFY.exec(s.spotify.trim());
    if (m) return { tipo: 'cancion', clase: m[1] as ClaseSpotify, id: m[2]! };
    if (!s.spotify.includes(MARCADOR)) {
      avisos.push(`día ${dia}: el enlace de Spotify no es válido (usa Compartir → Copiar enlace, con forma https://open.spotify.com/track/…)`);
    }
    return undefined;
  }
  if (s.tipo === 'lista') {
    const elementos = s.elementos.map((e) => e.trim()).filter((e) => e.length > 0);
    if (elementos.length === 0) {
      avisos.push(`día ${dia}: la lista no tiene elementos`);
      return undefined;
    }
    return { ...s, elementos };
  }
  return s;
}

/** Párrafos separados por líneas en blanco; los saltos simples se conservan. */
function parrafos(texto: string): string[] {
  return texto
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map((p) =>
      p
        .split('\n')
        .map((linea) => linea.trimEnd())
        .join('\n')
        .trim(),
    )
    .filter((p) => p.length > 0);
}

function lista(c: Carta, avisos: string[]): CartaLista {
  const carta: CartaLista = {
    dia: c.dia,
    titulo: c.titulo.trim(),
    saludo: (c.saludo ?? SALUDO).trim(),
    parrafos: parrafos(c.texto ?? ''),
    despedida: (c.despedida ?? DESPEDIDA).trim(),
    firma: (c.firma ?? FIRMA).trim(),
  };
  const posdata = c.posdata?.trim();
  if (posdata) carta.posdata = posdata;
  const sorpresa = c.sorpresa && sorpresaLista(c.sorpresa, c.dia, avisos);
  if (sorpresa) carta.sorpresa = sorpresa;
  return carta;
}

/** ¿Algo propio de esta carta (título, texto, posdata, sorpresa o sus propios saludo/despedida/firma) sigue sin escribir? */
function tieneMarcador(c: Carta): boolean {
  const propios = [c.titulo, c.texto, c.posdata, c.saludo, c.despedida, c.firma, ...Object.values(c.sorpresa ?? {}).flat()];
  return propios.some((t) => typeof t === 'string' && t.includes(MARCADOR));
}

/** Días que todavía tienen algo por escribir (✎): no se ofrecen para adelantar. */
export function diasPorEscribir(): number[] {
  return CARTAS.filter(tieneMarcador).map((c) => c.dia);
}

let avisado = false;

/** Bloques sellados por día ({"1": "…", …}) y avisos de compilación, una vez por proceso. */
export function cartasSelladas(): Record<string, string> {
  const bloques: Record<string, string> = {};
  const pendientes: number[] = [];
  const avisos: string[] = [];
  for (const c of CARTAS) {
    if (tieneMarcador(c)) pendientes.push(c.dia);
    bloques[String(c.dia)] = sellar(lista(c, avisos));
  }

  if (!avisado) {
    avisado = true;
    if (pendientes.length > 0) {
      console.warn(
        `[adviento] Cartas con texto por escribir (${MARCADOR}): ${pendientes.length === CARTAS.length ? `las ${CARTAS.length}` : 'días ' + pendientes.join(', ')}.`,
      );
    }
    const generales = { SALUDO, DESPEDIDA, FIRMA };
    const sinEscribir = Object.entries(generales)
      .filter(([, valor]) => valor.includes(MARCADOR))
      .map(([nombre]) => nombre);
    if (sinEscribir.length > 0) {
      console.warn(`[adviento] Falta escribir en cartas.ts: ${sinEscribir.join(', ')}.`);
    }
    for (const aviso of avisos) console.warn(`[adviento] Sorpresa sin publicar, ${aviso}.`);
    const sinDibujo = diasSinGarabato();
    if (sinDibujo.length > 0) {
      console.warn(`[adviento] Viñetas sin garabato: días ${sinDibujo.join(', ')}.`);
    }
  }
  return bloques;
}
