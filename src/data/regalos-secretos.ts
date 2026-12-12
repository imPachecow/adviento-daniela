/**
 * Los regalos secretos que se abren como carta (mismo formato que src/data/cartas.ts),
 * con sorpresas que solo existen aquí: los once deseos, la canción de medianoche y
 * el certificado de estrella. La cápsula del tiempo no es carta: es un modal
 * (CAPSULA en src/data/secretos.ts). Se sellan como las cartas: no llegan en claro al HTML.
 *
 * El número `dia` es interno (CARTA_REGALO en src/data/secretos.ts); no lo cambies.
 */
import type { Carta } from './cartas';
import { CARTAS_NUEVAS_CUANDO, CARTAS_NUEVAS_DESDE_MS } from './secretos';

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
    titulo: 'Me pulsaste 7 segundos',
    texto: `
Amorcitow, presionaste 7 segundos, y no sé si adivinaste o qué, pero eran 7 segundos, uno por cada mes. A cambio de encontrar este easter egg, desde ahora todos los días del calendario tienen carta, pero para leerlas debes jugar de nuevo la ruleta cada día y esperar a que empiecen las novenas, el 16 de diciembre.
`,
    sorpresa: {
      tipo: 'cuenta',
      rotulo: 'Las cartas nuevas se abren en',
      hastaMs: CARTAS_NUEVAS_DESDE_MS,
      pie: CARTAS_NUEVAS_CUANDO,
      listo: '¡Ya puedes leerlas! Abre cualquier día y vuelve a jugar la ruleta.',
    },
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
      youtube: 'https://www.youtube.com/watch?v=E5wN3voc1us',
    },
  },
  {
    dia: 44,
    titulo: 'Una estrella con tu nombre',
    texto: `
Daniela, atrapaste esta estrellita y ahora es tuya, y como las estrellas guían, esta te trae una ayudita para el código del día 24.
`,
    sorpresa: {
      tipo: 'estrella',
      nombre: 'Daniela',
      constelacion: 'Constelación del Calendario',
      coordenadas: 'Ascensión recta 05 h 29 min · Declinación +29°',
      // La cifra que regala la estrella (una sola, siempre la misma).
      cifra: { valor: '9' },
    },
  },
];
