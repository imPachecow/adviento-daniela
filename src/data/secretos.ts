/**
 * Secretos de la plana. No salen en «¡Novedades!»: se descubren.
 * La guía completa está en SECRETOS.md, que vive solo en tu computador:
 * el repositorio es público.
 *
 * Lo que trae cada regalo secreto (su carta y su sorpresa) está en
 * src/data/regalos-secretos.ts, que se sella como las cartas.
 */

import type { PistaCriptica } from '../lib/criptico';

/**
 * Días de la edición extraordinaria. Se ven después de la evolución; los que ya tienen
 * carta en src/data/cartas.ts se abren por fecha como cualquier día (src/lib/tiempo.ts
 * llega hasta el 31) y los que no, siguen «dibujándose».
 */
export const DIAS_SUPLEMENTO: readonly number[] = [25, 26, 27, 28, 29, 30, 31];

/** El día oculto se guarda con este número; en la plana se rotula «?». */
export const DIA_OCULTO = 32;

/** Mayor número de día que existe en el calendario (24 de Adviento + suplemento + oculto). */
export const DIA_MAXIMO = DIA_OCULTO;

/** Resumen de la secuencia de viñetas que despierta la evolución (no se guarda en claro). */
export const RESUMEN_EVOLUCION = 0x7a9e0b4c;

/** Los secretos de Navidad (tanda 3): cada uno se encuentra con un gesto y trae un objeto en 3D. */
export type IdNavidad = 'bola-nieve' | 'guirnalda' | 'muerdago' | 'trineo' | 'caja-musica' | 'esfera' | 'media' | 'chocolate';
export type IdRegalo = 'deseo' | 'abrazo' | 'medianoche' | 'estrella' | 'siete-meses' | IdNavidad;
export type IdHito = 'evolucion' | IdRegalo;
/** Los regalos que se abren como una carta (la cápsula del tiempo tiene su propio modal). */
export type IdRegaloCarta = Exclude<IdRegalo, 'siete-meses'>;

/** Número interno de la carta de cada regalo en src/data/regalos-secretos.ts. */
export const CARTA_REGALO: Readonly<Record<IdRegaloCarta, number>> = {
  deseo: 41,
  abrazo: 42,
  medianoche: 43,
  estrella: 44,
  'bola-nieve': 45,
  // El 46 es el estado de la cápsula del tiempo (CAPSULA.estado).
  guirnalda: 47,
  muerdago: 48,
  trineo: 49,
  'caja-musica': 50,
  esfera: 51,
  media: 52,
  chocolate: 53,
};

/** Número interno más alto de las cartas de los regalos (para validar su estado en el progreso). */
export const CARTA_SECRETA_MAXIMA = 60;

/** Los regalos que se abren con una secuencia de viñetas. */
export interface Regalo {
  id: IdRegaloCarta;
  secuencia: readonly number[];
  carta: number;
  /** Solo existe tras la evolución (usa viñetas de la edición extraordinaria). */
  conEvolucion?: true;
}

export const REGALOS: readonly Regalo[] = [
  // 11:11, la hora de los deseos: tocar la viñeta 11 dos veces seguidas.
  { id: 'deseo', secuencia: [11, 11], carta: CARTA_REGALO.deseo },
];

/**
 * Cartas nuevas del abrazo: se abren cuando empiezan las novenas (16 de diciembre,
 * 00:00 de Bogotá = 05:00 UTC), y cada una pide volver a ganar la ruleta de su día.
 */
export const CARTAS_NUEVAS_DESDE_MS = Date.UTC(2026, 11, 16, 5, 0);

/** Lo que dicen las cartas nuevas mientras siguen cerradas. */
export const CARTAS_NUEVAS_CUANDO = 'Se abren cuando empiecen las novenas · 16 de diciembre';

/** Abrazo: mantener apretado el título de la plana este tiempo (siete segundos, siete meses). */
export const ABRAZO_MS = 7000;

/** El contador del abrazo sigue subiendo mientras no se suelte, hasta este número; solo vale soltar en el 7. */
export const ABRAZO_TOPE = 100;

/** Estrella fugaz: cruza el cielo tras este tiempo con la plana a la vista (y vuelve a cruzar cada tanto). */
export const ESTRELLA_FUGAZ_CADA_MS = 120_000;

/** Medianoche: la luna sale en la línea de fecha durante esta hora de Bogotá (00:00–00:59). */
export const HORA_MEDIANOCHE = 0;

/** Bola de nieve: copos que tienen que caer dentro de la viñeta al sacudirla. */
export const VINETA_NIEVE = 18;
export const COPOS_BOLA = 18;

/** Guirnalda: bombillos que se encienden al repasar el borde de la viñeta. */
export const VINETA_GUIRNALDA = 20;
export const LUCES_GUIRNALDA = 20;

/** Muérdago: un hilo de una viñeta a la otra. */
export const MUERDAGO_DESDE = 10;
export const MUERDAGO_HASTA = 2;

/** Trineo: pasa por la línea de fecha desde las 12:27 de Bogotá, durante 27 minutos. */
export const TRINEO_HORA = 12;
export const TRINEO_MINUTO = 27;
export const TRINEO_MINUTOS = 27;

/** Caja de música: vueltas de cuerda sobre la viñeta. */
export const VINETA_CUERDA = 7;
export const VUELTAS_CUERDA = 7;

/** Media: cuánto hay que jalar la mancheta hacia abajo (px). */
export const JALON_MEDIA = 110;

/** Golpes a la viñeta 29 que hacen falta para romperla y sacar la cápsula del tiempo. */
export const GOLPES_CAPSULA = 12;

/**
 * Lo que guarda la viñeta 29 (sus siete meses), a lápiz: solo se ve tras romperla
 * y sigue retenida. Trazos sueltos (viewBox 0 0 120 120) para dibujarlos uno a uno.
 */
const VELAS = [40, 47, 53, 60, 67, 73, 80];
export const BOCETO_29 =
  '<g class="g-tinta">' +
  [
    'M12 101Q60 107 108 101',
    'M24 74Q60 70 96 74V97Q60 101 24 97Z',
    'M24 81Q30 87 36 81Q42 88 48 81Q54 87 60 81Q66 88 72 81Q78 87 84 81Q90 88 96 81',
    'M36 73V58Q60 55 84 58V73',
    'M54 61H66L58 72',
    VELAS.map((x) => `M${x} 56V45`).join(''),
    VELAS.map((x) => `M${x} 42Q${x - 2.5} 39 ${x} 35Q${x + 2.5} 39 ${x} 42Z`).join(''),
    'M20 40C11 33 14 25 20 29C26 25 29 33 20 40Z',
    'M101 36C93 30 95 23 101 27C107 23 109 30 101 36Z',
    'M28 54V60M25 57H31M94 48V54M91 51H97',
  ]
    .map((d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`)
    .join('') +
  '</g>';

/**
 * La cápsula del tiempo: un modal con su críptico. Al descifrarlo, ella sella la
 * cápsula y deja su correo; la carta le llega por correo el día `abre` (la
 * programas tú desde tu correo).
 */
export const CAPSULA: { abre: string; estado: number; criptico: PistaCriptica } = {
  abre: '2027-05-29',
  /** Número interno con el que se guarda su estado en el progreso. */
  estado: 46,
  criptico: {
    frase: 'Lo que falta para abrirla se esconde en un atún añoso.',
    respuesta: 'Un año',
    enumeracion: '2,3',
    tipo: 'escondida',
    definicion: 'Lo que falta para abrirla',
    indicador: 'se esconde en',
    relleno: 'atún añoso',
    explicacion: '«Se esconde en» avisa: está dentro de «atÚN AÑOso» → UN AÑO.',
    dificultad: 'facil',
  },
};

export interface InfoHito {
  id: IdHito;
  /** Nombre del secreto, ya descubierto. */
  nombre: string;
  /** Qué desbloqueó, ya descubierto. */
  premio: string;
  /** Pista mientras sigue escondido (se lee en el álbum). */
  pista: string;
}

export const HITOS: readonly InfoHito[] = [
  {
    id: 'evolucion',
    nombre: 'Edición extraordinaria',
    premio: 'La plana evolucionó: siete viñetas nuevas y una que no sale en ningún calendario.',
    pista: 'Nuestra fecha, escrita como en inglés, despierta algo más grande.',
  },
  {
    id: 'deseo',
    nombre: 'Once deseos',
    premio: 'Mis once deseos contigo, y los tuyos para mandármelos.',
    pista: 'A las once y once se pide un deseo. Aquí también, con viñetas.',
  },
  {
    id: 'abrazo',
    nombre: 'Me pulsaste 7 segundos',
    premio: 'Desde ahora, todos los días del calendario tienen carta. Se abren cuando empiecen las novenas.',
    pista: 'Abraza tu nombre en la cabecera y suéltalo en el número justo.',
  },
  {
    id: 'medianoche',
    nombre: 'Una canción de medianoche',
    premio: 'Una canción para volar un ratico antes de dormir.',
    pista: 'Algunas cosas solo salen a medianoche.',
  },
  {
    id: 'estrella',
    nombre: 'Una estrella con tu nombre',
    premio: 'Tu certificado de estrella y una cifra del código del día 24.',
    pista: 'Si te quedas un rato mirando la plana, algo cruza el cielo. Atrápalo.',
  },
  {
    id: 'siete-meses',
    nombre: 'Cápsula del tiempo',
    premio: 'Rompiste la viñeta 29: una carta que te llegará al correo cuando cumplamos un año. Está en la cabecera.',
    pista: 'La viñeta 29 guarda algo. Insiste hasta que se rompa.',
  },
  {
    id: 'bola-nieve',
    nombre: 'Una bola de nieve',
    premio: 'Nuestra primera Navidad, guardada en una bola de nieve. Deslízala y vuelve a nevar.',
    pista: 'Hay una viñeta que se vuelve nieve si la sacudes. Cuenta los copos: dieciocho.',
  },
  {
    id: 'guirnalda',
    nombre: 'Veinte luces',
    premio: 'Prendiste el alumbrado: una tarjeta de Navidad que se abre en tus manos.',
    pista: 'La viñeta 20 quiere luces. Dale la vuelta completa con el dedo, por todo el borde.',
  },
  {
    id: 'muerdago',
    nombre: 'Bajo el muérdago',
    premio: 'Un cupón por un Colibrí morado de Cosechas.',
    pista: 'Diez y dos: tiende un hilo de la una a la otra y mira qué cuelga en medio.',
  },
  {
    id: 'trineo',
    nombre: 'Se le cayó al trineo',
    premio: 'Un boleto para una comida hecha por nosotros, junticos.',
    pista: 'A las doce y veintisiete el trineo pasa por la fecha. Tienes veintisiete minutos.',
  },
  {
    id: 'caja-musica',
    nombre: 'La caja de música',
    premio: 'Una caja de música y nuestra playlist: «Nosotros».',
    pista: 'La viñeta 7 se puede dar cuerda: siete vueltas con el dedo.',
  },
  {
    id: 'esfera',
    nombre: 'Nuestra primera Navidad',
    premio: 'Una bolita de Navidad para el árbol, pintada por ti. Cuelga del título.',
    pista: 'En la letra menuda del pie de página se escondió un arbolito.',
  },
  {
    id: 'media',
    nombre: 'La media de Navidad',
    premio: 'Una media con tres cosas adentro: un bastón, un carbón y un boleto.',
    pista: 'La mancheta tiene algo colgado. Jálala hacia abajo.',
  },
  {
    id: 'chocolate',
    nombre: 'Un chocolate caliente',
    premio: 'Una taza de chocolate y otra cifra del código del día 24.',
    pista: 'Perder también tiene premio.',
  },
];
