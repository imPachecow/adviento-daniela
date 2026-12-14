/**
 * Los regalos secretos que se abren como carta (mismo formato que src/data/cartas.ts),
 * con sorpresas que solo existen aquí: los once deseos, la canción de medianoche,
 * el certificado de estrella y los objetos de Navidad en 3D. La cápsula del tiempo no es carta: es un modal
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
  // Tanda 3: los secretos de Navidad. Cada uno trae un objeto en 3D (src/scripts/navidad/).
  {
    dia: 45,
    titulo: 'Una bola de nieve',
    texto: `
Sacudiste la viñeta 18 y se puso a nevar. En Colombia no nieva, así que te hice una bola de nieve para que nuestra primera Navidad nieve cuando tú quieras. Deslízala con el dedo y mira.
`,
    sorpresa: { tipo: 'bola-nieve', grabado: 'Nuestra primera Navidad · 2026' },
  },
  {
    dia: 47,
    titulo: 'Veinte luces',
    texto: `
Le diste la vuelta a la viñeta 20 y prendiste sus veinte luces: se encendió el alumbrado. Esta tarjeta es para ti, ábrela.
`,
    sorpresa: {
      tipo: 'postal-luces',
      portada: 'Feliz Navidad',
      frase: 'Contigo, diciembre brilla más que cualquier alumbrado.',
    },
  },
  {
    dia: 48,
    titulo: 'Bajo el muérdago',
    texto: `
Uniste el 10 con el 2 y en medio colgó un muérdago. Dice la tradición que debajo del muérdago hay que darse un beso, y ese te lo cobro en persona. Mientras tanto, este cupón es tuyo.
`,
    sorpresa: {
      tipo: 'muerdago',
      vale: { titulo: 'Un Colibrí morado de Cosechas', detalle: 'Canjéalo cuando quieras: yo invito.' },
    },
  },
  {
    dia: 49,
    titulo: 'Se le cayó al trineo',
    texto: `
Atrapaste el trineo justo a tiempo y se le cayó este regalo. Adentro hay un boleto para una comida hecha por nosotros, junticos. Canjéalo cuando quieras.
`,
    sorpresa: {
      tipo: 'trineo',
      vale: { titulo: 'Una comida hecha por nosotros, junticos', detalle: 'Tú escoges el día y el menú; cocinamos los dos.' },
    },
  },
  {
    dia: 50,
    titulo: 'La caja de música',
    texto: `
Le diste cuerda a la viñeta 7 y se abrió esta cajita.

Esta playlist es para que, junto a mí, recuerdes algunas de las canciones que creo que son de nosotros. Algunas te las he dedicado, e independientemente, todas me recuerdan a nosotros. Tienen todos los géneros, así que no te asustes si pasa de reggaetón a vallenato, aksjdkajsdk.

Cuando descubras esto, pídeme que te convierta en colaboradora para que tú también agregues canciones que te recuerden a nosotros. Te amo muchow, amorcitow.
`,
    sorpresa: {
      tipo: 'caja-musica',
      nombre: 'Nosotros',
      // Spotify → Compartir → Copiar enlace (sin lo que va después de «?»).
      playlist: 'https://open.spotify.com/playlist/6kmt4LlM3spFcKDhiqduwo',
    },
  },
  {
    dia: 51,
    titulo: 'Nuestra primera Navidad',
    texto: `
Encontraste el arbolito escondido. Es nuestra primera Navidad juntos y quería que tuviera su bolita de Navidad. Gírala, píntala del color que quieras y queda colgada del título.
`,
    sorpresa: { tipo: 'esfera', leyenda: 'Nuestra primera Navidad', anio: '2026' },
  },
  {
    dia: 52,
    titulo: 'La media de Navidad',
    texto: `
Jalaste la mancheta y se descolgó una media. Mete la mano: hay tres cosas adentro.
`,
    sorpresa: {
      tipo: 'media',
      baston: 'Te amo mucho demasiado, mi amorcitow',
      carbon: 'Un carbón, por portarte mal… de vez en cuando.',
      vale: { titulo: 'Una tocada de nalga gratis', detalle: 'Válido una vez. Canjéalo cuando quieras.' },
      advertencia: 'Sin abusar, señorita, que te conozco',
    },
  },
  {
    dia: 53,
    titulo: 'Un chocolate caliente',
    texto: `
Perdiste un reto, pero de este calendario nadie se va triste: te preparé un chocolate caliente. Léele la espuma.
`,
    sorpresa: {
      tipo: 'chocolate',
      espuma: 'Jeje, mala, perdiste',
      despues: 'Mentiras, mi amorcitow preciosa, perder te sirvió',
      // La cifra que regala el chocolate (una sola, siempre la misma).
      cifra: { valor: '1' },
    },
  },
];
