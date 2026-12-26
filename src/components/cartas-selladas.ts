/**
 * Prepara las 24 cartas al compilar: las convierte en CartaLista y las sella.
 * Nunca llegan en claro al HTML; el navegador abre solo la que se ganó.
 */
import { CARTAS, DESPEDIDA, FIRMA, MARCADOR, SALUDO, type Carta, type Sorpresa } from '../data/cartas';
import { sellar, type CartaLista, type ClaseSpotify, type SorpresaLista } from '../lib/cifrado';
import { REGALOS_SECRETOS } from '../data/regalos-secretos';
import { validarPista } from '../lib/criptico';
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
  if (s.tipo === 'caja-musica') {
    const m = SPOTIFY.exec(s.playlist.trim());
    if (m) return { tipo: 'caja-musica', nombre: s.nombre, playlist: { clase: m[1] as ClaseSpotify, id: m[2]! } };
    if (!s.playlist.includes(MARCADOR)) avisos.push(`carta ${dia}: el enlace de la playlist no es válido (Compartir → Copiar enlace)`);
    return { tipo: 'caja-musica', nombre: s.nombre };
  }
  if (s.tipo === 'pastel') {
    const { spotify, ...resto } = s;
    const m = SPOTIFY.exec(spotify.trim());
    if (m) return { ...resto, cancion: { clase: m[1] as ClaseSpotify, id: m[2]! } };
    if (!spotify.includes(MARCADOR)) avisos.push(`día ${dia}: el enlace de Spotify del pastel no es válido (Compartir → Copiar enlace)`);
    return resto;
  }
  if (s.tipo === 'uvas' && s.cosas.length !== 12) throw new Error(`[adviento] Las uvas del día ${dia} tienen que ser 12 (hay ${s.cosas.length}).`);
  if (s.tipo === 'criptico') {
    const errores = validarPista(s.criptico);
    if (errores.length > 0) throw new Error(`[adviento] El críptico del día ${dia} no cuadra: ${errores.join('; ')}`);
    return s;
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
  if (c.cartaNueva !== undefined) {
    carta.nueva = c.cartaNueva.includes(MARCADOR) ? 'pendiente' : parrafos(c.cartaNueva);
  }
  return carta;
}

/**
 * ¿Algo propio de esta carta (título, texto, posdata, sorpresa o sus propios saludo/despedida/firma) sigue sin escribir?
 * La carta nueva del abrazo no cuenta: se avisa aparte y puede esperar.
 */
function tieneMarcador(c: Carta): boolean {
  const sorpresa = c.sorpresa ? JSON.stringify(c.sorpresa) : '';
  const propios = [c.titulo, c.texto, c.posdata, c.saludo, c.despedida, c.firma, sorpresa];
  return propios.some((t) => typeof t === 'string' && t.includes(MARCADOR));
}

/** Días que todavía tienen algo por escribir (✎). */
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
  // Los regalos secretos se sellan igual; su número es interno (src/data/secretos.ts).
  const regalosPorEscribir: string[] = [];
  for (const c of REGALOS_SECRETOS) {
    bloques[String(c.dia)] = sellar(lista(c, avisos));
    if (tieneMarcador(c)) regalosPorEscribir.push(`«${c.titulo}»`);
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
    const nuevasPendientes = CARTAS.filter((c) => c.cartaNueva?.includes(MARCADOR)).map((c) => c.dia);
    if (nuevasPendientes.length > 0) {
      console.warn(`[adviento] Cartas nuevas del abrazo por escribir: días ${nuevasPendientes.join(', ')}.`);
    }
    if (regalosPorEscribir.length > 0) {
      console.warn(`[adviento] Regalos secretos con texto por escribir (${MARCADOR}): ${regalosPorEscribir.join(', ')}.`);
    }
    const sinDibujo = diasSinGarabato();
    if (sinDibujo.length > 0) {
      console.warn(`[adviento] Viñetas sin garabato: días ${sinDibujo.join(', ')}.`);
    }
  }
  return bloques;
}
