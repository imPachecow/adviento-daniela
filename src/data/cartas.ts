/**
 * ════════════════════════════════════════════════════════════════════
 *  LAS 24 CARTAS PARA DANIELA
 * ════════════════════════════════════════════════════════════════════
 *
 *  Este es el único archivo que necesitas editar para escribir el regalo.
 *
 *  CÓMO ESCRIBIR UNA CARTA
 *  1. Busca el día que quieras (dia: 1 … dia: 24).
 *  2. Cambia `titulo` por una frase corta: es el encabezado de la carta.
 *  3. Escribe la carta dentro de `texto`, entre las comillas invertidas (`).
 *     Deja una línea en blanco para separar párrafos. Un salto de línea
 *     simple se respeta tal cual (útil para versos o listas).
 *  4. Si quieres, añade `posdata: 'P. D. …'`.
 *
 *  Todo lo que todavía empiece por ✎ es un marcador sin escribir: al
 *  compilar (`npm run build`) verás un aviso con los días pendientes.
 *
 *  SALUDO, DESPEDIDA y FIRMA valen para todas las cartas. Si una carta
 *  necesita los suyos, añade `saludo`, `despedida` o `firma` a esa carta.
 *
 *  Ojo: si usas una comilla invertida (`) o los caracteres ${ dentro del
 *  texto, escríbelos como \` y \${ para que no se rompa el archivo.
 *
 *  SORPRESAS (opcional, una por día)
 *  Además del texto, un día puede traer una sorpresa. Añade `sorpresa: { … }`
 *  dentro del día. El `texto` pasa a ser opcional: puedes dejar solo la
 *  sorpresa o acompañarla con unas líneas. Copia el ejemplo que quieras:
 *
 *  Canción de Spotify (reproductor, código para escanear y enlace).
 *  El enlace se copia en Spotify con Compartir → Copiar enlace:
 *    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/track/…' },
 *
 *  Vale canjeable (ella pulsa «Canjear» y queda sellado):
 *    sorpresa: { tipo: 'vale', titulo: 'Vale por una cena', detalle: 'Tú eliges el sitio.' },
 *
 *  Lista que se destapa una por una:
 *    sorpresa: { tipo: 'lista', titulo: 'Cosas que me encantan de ti', elementos: ['Tu risa', 'Tus ojos', 'Cómo bailas'] },
 *
 *  Rasca y gana (un mensaje escondido que ella raspa con el dedo):
 *    sorpresa: { tipo: 'rasca', mensaje: 'Hoy te invito a un helado' },
 *
 *  Invitación a una cita (con botón para ver el sitio en el mapa):
 *    sorpresa: { tipo: 'cita', plan: 'Cine y crispetas', cuando: 'Sábado 13, 7:00 p. m.', donde: 'Cine Colombia Andino, Bogotá' },
 *    Si el mapa no encuentra el sitio, añade `mapa: 'https://maps.app.goo.gl/…'`.
 *
 *  Pista de un regalo escondido (la ayuda es opcional):
 *    sorpresa: { tipo: 'pista', acertijo: 'Busca donde duermen los libros', ayuda: 'Segundo cajón' },
 *
 *  Pregunta para los dos (ella responde y te la envía por WhatsApp):
 *    sorpresa: { tipo: 'pregunta', pregunta: '¿Cuál ha sido nuestro mejor día?' },
 *
 *  `vale` y `pregunta` aceptan `telefono: '573001234567'` para que WhatsApp
 *  te escriba directamente. Ojo: el repositorio es público y el número se
 *  vería en GitHub. Sin `telefono`, WhatsApp se abre y ella elige tu chat.
 */

/** Sorpresa opcional de un día. Mira los ejemplos de arriba. */
export type Sorpresa =
  | { tipo: 'cancion'; spotify: string }
  | { tipo: 'vale'; titulo: string; detalle?: string; telefono?: string }
  | { tipo: 'lista'; titulo?: string; elementos: string[] }
  | { tipo: 'rasca'; mensaje: string }
  | { tipo: 'cita'; plan: string; cuando: string; donde: string; mapa?: string }
  | { tipo: 'pista'; acertijo: string; ayuda?: string }
  | { tipo: 'pregunta'; pregunta: string; telefono?: string };

export interface Carta {
  /** Día de diciembre al que pertenece (1–24). No lo cambies. */
  dia: number;
  /** Encabezado corto de la carta. */
  titulo: string;
  /** Cuerpo de la carta. Línea en blanco = párrafo nuevo. Opcional si hay sorpresa. */
  texto?: string;
  /** Sorpresa opcional: canción, vale, lista, rasca, cita, pista o pregunta. */
  sorpresa?: Sorpresa;
  /** Posdata opcional. */
  posdata?: string;
  /** Solo si esta carta necesita un saludo distinto del general. */
  saludo?: string;
  /** Solo si esta carta necesita una despedida distinta de la general. */
  despedida?: string;
  /** Solo si esta carta se firma distinto. */
  firma?: string;
}

/** Marca que distingue un texto todavía sin escribir. */
export const MARCADOR = '✎';

/** Con qué empieza cada carta. */
export const SALUDO = 'Daniela:';

/** Con qué termina cada carta, justo antes de la firma. */
export const DESPEDIDA = 'Te amo mucho demasido vida mia';

/** Tu nombre, o como ella te diga. */
export const FIRMA = 'Tu amorcitow';

export const CARTAS: Carta[] = [
  {
    dia: 1,
    titulo: 'Para el amor mio',
    texto: ` Daniela, en este primer dia, quiero que sepas que primero, no importa que momento sea, te quiero oler la barriga, jeje, pero que, amor, te amo demasiado, te amo mucho demasiado, si pudiera volver a vivir mil vidad, en cada una de ellas le pediria al destino, vivir cada una contigo, porque no quiero un mundo en el que seas un recuerdo, quiero una eternidad en la que sigas siendo mi presente.
`,
  },
  {
    dia: 2,
    titulo: 'Esa mirada tuya...',
    texto: `
Tus ojos me tienen muy enamorado amor mio, no solo porque son lindos, si no porquue cada vez que los miro, me pierdo en ellos, y me siento muy feliz, si algun dia alguien me pregunta donde encontré mi lugar, diria que lo encontré en ti, y tus ojos me guiaron a el..
`,
  },
  {
    dia: 3,
    titulo: 'Ojitos de Miel',
    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/intl-es/track/3V1jBnDI3zCn25ONFiqwN8?si=39dfcfc652b040fd' },
  },
  {
    // Día con vale canjeable. Rellena los ✎.
    dia: 4,
    titulo: '✎ Título del día 4',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'vale', titulo: '✎ Vale por …', detalle: '✎ Detalle o condiciones (o borra este campo)' },
  },
  {
    // Día con invitación a una cita. Rellena los ✎.
    dia: 5,
    titulo: '✎ Título del día 5',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'cita', plan: '✎ Qué haremos', cuando: '✎ Día y hora', donde: '✎ Lugar (nombre y ciudad)' },
  },
  {
    dia: 6,
    titulo: '✎ Título de la carta del día 6',
    texto: `
✎ Escribe aquí la carta del día 6.
`,
  },
  {
    dia: 7,
    titulo: '✎ Título de la carta del día 7',
    texto: `
✎ Escribe aquí la carta del día 7.
`,
  },
  {
    // Día con lista que se destapa (agrega o quita elementos). Rellena los ✎.
    dia: 8,
    titulo: '✎ Título del día 8',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'lista', titulo: '✎ Título de la lista', elementos: ['✎ Primera cosa', '✎ Segunda cosa', '✎ Tercera cosa'] },
  },
  {
    // Día con pista de un regalo escondido. Rellena los ✎.
    dia: 9,
    titulo: '✎ Título del día 9',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'pista', acertijo: '✎ El acertijo', ayuda: '✎ Una ayudita (o borra este campo)' },
  },
  {
    // Día con pregunta para los dos. Rellena los ✎.
    dia: 10,
    titulo: '✎ Título del día 10',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'pregunta', pregunta: '✎ La pregunta para los dos' },
  },
  {
    // Día con canción: pega el enlace de Spotify. Rellena los ✎.
    dia: 11,
    titulo: '✎ Título del día 11',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'cancion', spotify: '✎ Pega aquí el enlace de Spotify' },
  },
  {
    // Día con pista de un regalo escondido. Rellena los ✎.
    dia: 12,
    titulo: '✎ Título del día 12',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'pista', acertijo: '✎ El acertijo', ayuda: '✎ Una ayudita (o borra este campo)' },
  },
  {
    // Día con canción: pega el enlace de Spotify. Rellena los ✎.
    dia: 13,
    titulo: '✎ Título del día 13',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'cancion', spotify: '✎ Pega aquí el enlace de Spotify' },
  },
  {
    // Día con rasca y gana. Rellena los ✎.
    dia: 14,
    titulo: '✎ Título del día 14',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'rasca', mensaje: '✎ El mensaje escondido' },
  },
  {
    dia: 15,
    titulo: '✎ Título de la carta del día 15',
    texto: `
✎ Escribe aquí la carta del día 15.
`,
  },
  {
    // Día con vale canjeable. Rellena los ✎.
    dia: 16,
    titulo: '✎ Título del día 16',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'vale', titulo: '✎ Vale por …', detalle: '✎ Detalle o condiciones (o borra este campo)' },
  },
  {
    // Día con lista que se destapa (agrega o quita elementos). Rellena los ✎.
    dia: 17,
    titulo: '✎ Título del día 17',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'lista', titulo: '✎ Título de la lista', elementos: ['✎ Primera cosa', '✎ Segunda cosa', '✎ Tercera cosa'] },
  },
  {
    dia: 18,
    titulo: '✎ Título de la carta del día 18',
    texto: `
✎ Escribe aquí la carta del día 18.
`,
  },
  {
    dia: 19,
    titulo: '✎ Título de la carta del día 19',
    texto: `
✎ Escribe aquí la carta del día 19.
`,
  },
  {
    dia: 20,
    titulo: '✎ Título de la carta del día 20',
    texto: `
✎ Escribe aquí la carta del día 20.
`,
  },
  {
    dia: 21,
    titulo: '✎ Título de la carta del día 21',
    texto: `
✎ Escribe aquí la carta del día 21.
`,
  },
  {
    // Día con invitación a una cita. Rellena los ✎.
    dia: 22,
    titulo: '✎ Título del día 22',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'cita', plan: '✎ Qué haremos', cuando: '✎ Día y hora', donde: '✎ Lugar (nombre y ciudad)' },
  },
  {
    // Día con pregunta para los dos. Rellena los ✎.
    dia: 23,
    titulo: '✎ Título del día 23',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'pregunta', pregunta: '✎ La pregunta para los dos' },
  },
  {
    // Día con rasca y gana. Rellena los ✎.
    dia: 24,
    titulo: '✎ Título del día 24',
    texto: `
✎ Unas líneas para acompañar la sorpresa (o borra este texto entero, desde «texto:» hasta la coma).
`,
    sorpresa: { tipo: 'rasca', mensaje: '✎ El mensaje escondido' },
  },
];
