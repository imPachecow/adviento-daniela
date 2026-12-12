/**
 * Los regalos secretos que se abren como carta (mismo formato que src/data/cartas.ts),
 * con sorpresas que solo existen aquí: los once deseos, la canción de medianoche y
 * el certificado de estrella. La cápsula del tiempo no es carta: es un modal
 * (CAPSULA en src/data/secretos.ts). Se sellan como las cartas: no llegan en claro al HTML.
 *
 * El número `dia` es interno (CARTA_REGALO en src/data/secretos.ts); no lo cambies.
 */
import type { Carta } from './cartas';

export const REGALOS_SECRETOS: Carta[] = [
  {
    dia: 41,
    titulo: 'Once deseos',
    texto: `
Pediste un deseo a las once y once. Yo tengo once, y todos son contigo. Enciende cada farol para leerlos: el último es el más importante.
`,
    sorpresa: {
      tipo: 'deseos',
      pedir: 11,
      mios: [
        'Ver una noche estrellada contigo',
        'Ir a Murillo en nuestro aniversario',
        'Pasar un día juntos, así románticos y bonitos, en un glamping',
        'Ir al Parque Explora juntos',
        'Un día de compras así full, tú y yo, yo y tú',
        'Estar juntos 24 horas',
        'Salir de fiesta junticos y bailar, tú y yo',
        'Hacer una cometa contigo y ponerla a volar',
        'Enseñarte a montar bicicleta',
        'Armar un Lego',
        'Irnos a vivir juntos',
      ],
    },
  },
  {
    dia: 42,
    titulo: 'Un abrazo de siete segundos',
    texto: `
Me abrazaste siete segundos, uno por cada mes. A cambio te regalo algo que el calendario no tenía: desde ahora, todos los días tienen carta.

Los días que solo traían una canción, un cupón o un rasca y gana ahora también traen una carta. Algunas todavía se están escribiendo; cuando una esté lista, la verás al volver a abrir su día.
`,
  },
  {
    dia: 43,
    titulo: 'Una canción de medianoche',
    texto: `
Si estás leyendo esto, ya pasó la medianoche y deberías estar dormida. Antes de cerrar esos ojitos, vuela, aletea y flota un ratico conmigo.
`,
    sorpresa: {
      tipo: 'nana',
      mensaje: 'Duérmete, mi vida. Mañana te espera otra viñeta.',
      youtube: 'https://www.youtube.com/watch?v=nLtqhfHhcAA',
    },
  },
  {
    dia: 44,
    titulo: 'Una estrella con tu nombre',
    texto: `
Atrapaste una estrella fugaz, y como casi nadie lo logra, desde hoy es tuya. Y como las estrellas guían, esta trae una pista para la última viñeta.
`,
    sorpresa: {
      tipo: 'estrella',
      nombre: 'Daniela',
      constelacion: 'Constelación del Calendario',
      coordenadas: 'Ascensión recta 05 h 29 min · Declinación +29°',
      // ✎ La cifra que regala la estrella: su posición en el código del día 24 (1 = la primera) y su valor.
      cifra: { posicion: 1, valor: '✎' },
    },
  },
];
