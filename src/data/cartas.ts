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
 *  Cupón canjeable (ella pulsa «Canjear» y queda sellado):
 *    sorpresa: { tipo: 'vale', titulo: 'Cupón por una cena', detalle: 'Tú eliges el sitio.' },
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
 *  Acertijo con un críptico jugable debajo (una pista de crucigrama críptico:
 *  definición, indicador y relleno son trozos exactos de la frase; mira los
 *  ejemplos de src/data/cripticos.ts):
 *    sorpresa: { tipo: 'criptico', acertijo: '¿Qué soy?', criptico: { frase: 'Corriente de agua: oír, pero al revés.', respuesta: 'Río', tipo: 'reverso', definicion: 'Corriente de agua', indicador: 'al revés', relleno: 'oír', explicacion: '…', dificultad: 'facil' } },
 *
 *  Pregunta para los dos (ella responde y te la envía por WhatsApp):
 *    sorpresa: { tipo: 'pregunta', pregunta: '¿Cuál ha sido nuestro mejor día?' },
 *
 *  CARTAS NUEVAS (secreto del abrazo)
 *  Los días que solo traían sorpresa tienen `cartaNueva`: una carta que solo se
 *  ve después del abrazo. Mientras empiece por ✎, la carta dice que se está
 *  escribiendo; cuando la escribas y publiques, aparece al releer ese día.
 *
 *  `vale` y `pregunta` aceptan `telefono: '573001234567'` para que WhatsApp
 *  te escriba directamente. Ojo: el repositorio es público y el número se
 *  vería en GitHub. Sin `telefono`, WhatsApp se abre y ella elige tu chat.
 */

import type { PistaCriptica } from '../lib/criptico';

/** Sorpresa opcional de un día. Mira los ejemplos de arriba. */
export type Sorpresa =
  | { tipo: 'cancion'; spotify: string }
  | { tipo: 'vale'; titulo: string; detalle?: string; telefono?: string }
  | { tipo: 'lista'; titulo?: string; elementos: string[] }
  | { tipo: 'rasca'; mensaje: string }
  | { tipo: 'cita'; plan: string; cuando: string; donde: string; mapa?: string }
  | { tipo: 'pista'; acertijo: string; ayuda?: string }
  | { tipo: 'criptico'; acertijo: string; criptico: PistaCriptica }
  // Solo en los regalos secretos (src/data/regalos-secretos.ts):
  | { tipo: 'deseos'; mios: string[]; pedir: number }
  | { tipo: 'cuenta'; rotulo: string; hastaMs: number; pie: string; listo: string }
  | { tipo: 'nana'; mensaje: string; youtube: string }
  | {
      tipo: 'estrella';
      nombre: string;
      constelacion: string;
      coordenadas: string;
      /** Una cifra del código del día 24: siempre la misma. */
      cifra: { valor: string };
    }
  | { tipo: 'pregunta'; pregunta: string; telefono?: string }
  // Solo en los secretos de Navidad (tanda 3): cada uno trae su objeto en 3D.
  | { tipo: 'bola-nieve'; grabado: string }
  | { tipo: 'postal-luces'; portada: string; frase: string }
  | { tipo: 'muerdago'; vale: Vale }
  | { tipo: 'trineo'; vale: Vale }
  | { tipo: 'caja-musica'; nombre: string; playlist: string }
  | { tipo: 'esfera'; leyenda: string; anio: string }
  | { tipo: 'media'; baston: string; carbon: string; vale: Vale; advertencia: string }
  | {
      tipo: 'chocolate';
      espuma: string;
      despues: string;
      /** Otra cifra del código del día 24: siempre la misma. */
      cifra: { valor: string };
    };

/** Un cupón canjeable (como la sorpresa `vale`) dentro de un regalo secreto. */
export interface Vale {
  titulo: string;
  detalle?: string;
  telefono?: string;
}

export interface Carta {
  /** Día de diciembre al que pertenece (1–24). No lo cambies. */
  dia: number;
  /** Encabezado corto de la carta. */
  titulo: string;
  /** Cuerpo de la carta. Línea en blanco = párrafo nuevo. Opcional si hay sorpresa. */
  texto?: string;
  /** Sorpresa opcional: canción, vale, lista, rasca, cita, pista, críptico o pregunta. */
  sorpresa?: Sorpresa;
  /** Posdata opcional. */
  posdata?: string;
  /**
   * Carta nueva para un día que solo traía sorpresa. Solo se ve después del
   * secreto del abrazo; mientras empiece por ✎, la carta dice que se está escribiendo.
   */
  cartaNueva?: string;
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
export const DESPEDIDA = 'Te amo mucho demasiado, vida mía';

/** Tu nombre, o como ella te diga. */
export const FIRMA = 'Tu amorcitow';

export const CARTAS: Carta[] = [
  {
    dia: 1,
    titulo: 'Para el amor mio',
    texto: `En este primer día, quiero que sepas que primero, no importa qué momento sea, te quiero oler la barriga, jeje, pero que, amor, te amo demasiado, te amo mucho demasiado, si pudiera volver a vivir mil vidas, en cada una de ellas le pediría al destino, vivir cada una contigo, porque no quiero un mundo en el que seas un recuerdo, quiero una eternidad en la que sigas siendo mi presente.
`,
  },
  {
    dia: 2,
    titulo: 'Esa mirada tuya...',
    texto: `
Tus ojos me tienen muy enamorado, amor mío, no solo porque son lindos, sino porque cada vez que los miro, me pierdo en ellos, y me siento muy feliz. Si algún día alguien me pregunta dónde encontré mi lugar, diría que lo encontré en ti, y tus ojos me guiaron a él.
`,
  },
  {
    dia: 3,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 3.
`,
    titulo: 'Ojitos de Miel',
    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/intl-es/track/3V1jBnDI3zCn25ONFiqwN8?si=39dfcfc652b040fd' },
  },
  {
    // Día con vale canjeable. Rellena los ✎.
    dia: 4,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 4.
`,
    titulo: 'Un cupón para ti',
    texto: `

`,
    sorpresa: { tipo: 'vale', titulo: 'Cupón por muchos chocolatitos', detalle: 'Lo puedes canjear cuando quieras.' },
  },
  {
    // Día con invitación a una cita. Rellena los ✎.
    dia: 5,
    titulo: 'Nuestra primera cita',
    texto: `
Aqui te dejo esta invitación en donde iremos a donde tuvimos nuestra primera cita, tu solo ponte aun más linda, que yo resuelvo el resto mi vida.
`,
    sorpresa: { tipo: 'cita', plan: 'Cita en Arkadia', cuando: 'Domingo 20 de diciembre - 5:00PM', donde: 'Centro Comercial Arkadia' },
  },
  {
    dia: 6,
    titulo: 'Tus ojos',
    texto: `
Amor mio, como te he dicho muchisimas veces, tus ojos, son la cosa mas hermosa, que he podido ver, hay algo en esos ojitos que yo no sé, me cautiva, me pierdo en ellos, aveces me gustaria que pudieras verte a través de mis ojos, para que quizas, puedas entender, un poco, de lo mucho que yo te amo. Quiero seguir mirando esos ojitos que me encantan, durante tooooooooodaaa mi vida, amor mio, te amo mucho.
`,
  },
  {
    dia: 7,
    titulo: 'Nuestros recuerdos',
    texto: `
Ya son seis meses junto a ti, seis meses de tiempo compartido, seis meses de recuerdos que guardo con todo mi cariño, me encanta pensar en todo lo que hemos vivido, y en todo lo que nos falta por vivir, y en todas esas experiencias que poco a poco nos han forjado, y se han convertido en algo tan especial para nosotros. 

Nuestros recuerdos son demasiado hermosos, y los que aun no tenemos, me emocionan aún mas, todavia tenemos muchisimos recuerdos por crear, lugares por conocer, fotos que tomar y momentos que vivir juntos, y cada segundo, me encataria pasarlo junto a ti, Espero que algún día podamos mirar hacia atrás y sentirnos felices por todo lo que construimos. Gracias por formar parte de mis recuerdos favoritos, mi niña.
`,
  },
  
{
  dia: 8,
  titulo: '8 razones por las que te amo',
  texto: `
Señorita:

Hoy darte estas  razones de porque te amo, si algun dia piensas lo contrario puedes recordar estas  razones, y cuando algun dia dudes de eso, quiero que sepas que te lo podre recordar siempre, no solo con estas razones, sino con mis acciones, con mis palabras y con todo de mi Daniela.
`,
  sorpresa: {
    tipo: 'lista',
    titulo: '8 razones por las que te amo',
    elementos: [
      'Porque me encanta tu manera de ser, esa manera tan suya de valga la redundancia, ser tu. no sé, me encanta ',
      'Porque admiro lo creativa que eres, la facilidad que tienes para imaginar, crear. Es increible, desde que nos conocimos me di cuenta, solamente con el monton de horas que pasabamos hablando de escenarios que te inventabas.',
      'Porque me gusta mucho tu barriguita, tu carita, y tu dedito chiquito del pie',
      'Porque tienes pequeños detalles y gestos que quizás pasan desapercibidos para ti, pero que yo podría recordar durante toda mi vida',
      'Porque contigo aprendi a ser yo mismo y a querer siempre ser mejor hombre, por mi, por nosotros y por ti.',
      'Porque te admiro',
      'Porque me tienes enamorado de tus ojos jeje, perdon si lo repito mucho',
      'Porque te amo, te amo te amo, no puedo explicarte mi amor por ti porque es imposible, amo ser quien puede conocerte y llamarte mi amor.'
    ]
  },
},
{
  dia: 9,
  titulo: 'El misterio de Navidad',
  texto: `
Mi amor:

Tengo algo preparado para ti que no será tan fácil descubrir.

Uno de tus regalos de navidad está relacionado con un ALGO que pertenece más a los relatos que a los mapas, más a los sueños que a los registros y más a la imaginación que a la historia. No te apresures, porque la respuesta está escondida en las palabras. Quiero ver si eres capaz de resolver este pequeño misterio. 
`,
  sorpresa: {
    tipo: 'criptico',
    acertijo: 'Unos me buscaron en los márgenes de los mapas antiguos, justo donde el mundo conocido se terminaba. Nadie ha podido demostrar que existo y, sin embargo, cualquiera sabría describirme con los ojos cerrados. Inventaron para mí virtudes que ninguna cosa real habría podido sostener. Cuentan que solo me dejo encontrar por quien llega con el corazón limpio. Otros, menos pacientes, prefirieron venderme a pedazos y a precio de oro. Reyes y filósofos me desearon por igual, aunque cada uno por razones muy distintas. Nunca he tenido una sola forma, pero siempre he señalado en una sola dirección. Indomable para la fuerza, dócil para la ternura. Observa con calma: lo que soy te ha estado mirando desde el principio. ¿Qué soy?',
    criptico: {
      frase: 'Ningún mapa lo guarda: va oculto en el fruto piadoso.',
      respuesta: 'Utopía',
      tipo: 'escondida',
      definicion: 'Ningún mapa lo guarda',
      indicador: 'va oculto en',
      relleno: 'fruto piadoso',
      explicacion: '«Va oculto en» avisa: está dentro de «frUTO PIAdoso» → UTOPÍA.',
      dificultad: 'media',
    },
  },
},
{
  dia: 10,
  titulo: 'Un recuerdo para nosotros',
  texto: `
Mi vida:

Hoy quiero que hagamos una pequeña pausa para recordar lo bonito que ha sido este tiempo juntos
`,
  sorpresa: {
    tipo: 'pregunta',
    pregunta: 'Si pudieras volver a vivir un solo momento de nuestra relación exactamente como sucedió, sin cambiar absolutamente nada, ¿cuál elegirías y why, po que?'
  },
},

  {
    // Día con canción: pega el enlace de Spotify. Rellena los ✎.
    dia: 11,
    titulo: 'Jiji',
    texto: `
Está tambien te la dedico mi amorcitow
`,
    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/intl-es/track/6d3q0F9VNtdxQUTVlRcet6?si=0ffbab64c1924043' },
  },
  {
    // Día con pista de un regalo escondido. Rellena los ✎.
    dia: 12,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 12.
`,
    titulo: 'Adivina',
    sorpresa: {
      tipo: 'pista',
      acertijo: 'Cuando me veas en persona, dime que te haga el acertijo de este dia, ten en cuenta, durante 3 horas tendrás que... pero al final valdrá la pena confia en mí',
      ayuda: ' jeje',
    },
  },
  {
    // Día con canción: pega el enlace de Spotify. Rellena los ✎.
    dia: 13,
    titulo: 'Para tu',
    texto: `
Está cancion te la dedico desde mi lado mas nea jasjkdjaksj, TE AMOOOOO
`,
    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/intl-es/track/5aXQr1loaLB8hHuuz79Tv1?si=c7ebb4499c894990' },
  },
  {
    // Día con rasca y gana. Rellena los ✎.
    dia: 14,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 14.
`,
    titulo: 'Rasca y gana, amor',
    sorpresa: { tipo: 'rasca', mensaje: 'Te ganaste unos besotototototototes. Cóbralos cuando me veas' },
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
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 16.
`,
    titulo: 'Otro cupón para ti',
    sorpresa: { tipo: 'vale', titulo: 'Cupón por una tarde de Skin Care', detalle: 'Yo me dejo hacer lo que sea (menos con mi culito, alejate que te conozco)' },
  },
  {
    // Día con lista que se destapa (agrega o quita elementos). Rellena los ✎.
    dia: 17,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 17.
`,
    titulo: 'Lo que nos falta por vivir',
    sorpresa: {
      tipo: 'lista',
      titulo: 'Cosas que quiero vivir contigo',
      elementos: [
        'Ir a Murillo por nuestro aniversario',
        'Cocinar algo juntos, necesitamos que ese plan salga del chat y lo hagamos de verdad',
        'Bailar tu y yo yo y tu',
        'Una tarde de arrunchis, comida y una pelicula que si nos veamos y no la dejemos ahí',
        'Conocer un pueblito juntos solitos',
        'Maria Victoria',
        'Muchos diciembres más a tu lado',
      ],
    },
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
    titulo: 'Eres mi vida entera',
    texto: `
Mi vida, está es la ultima carta, dejé esta carta para el final porque quiero que sea la que tengo todoooo lo que estoy intentando expresarte, y la verdad ni se por donde empezar, te amo mucho mucho mucho demasiado, eres una persona impresionantemente importante para mi mi vida, y te agradezco toooodo lo que haces por mi, eres tu a quien quiero hacer sentir amada todos los dias, me siento muy muy afortunado de tenerte en mi vida y poder compartir contigo todo este amor.

cuando te digo que eres mi vida entera, en parte es por la canción que te dediqué, y ademas es porrque quiero que detras de esas palabras hay un amor inmenso, un hombre que se esfuerza demasiado, una ilusión increiblemente gigante por nuestro futuro, y unas ganas que no se agotan de seguir construyendo nuestra relación. Quiero que nunca dudes de lo especial que eres para mí, de lo mucho que te admiro, y de lo mucho que te amo. Muchisimas gracias por llegar a mi vida Daniela, de verdad, gracias por estos seis meses aunque cuando abras esto, si es que no te apresuraste, estaremos a dias de cumplir los siete meses, pero si amor, gracias por cada pedacito de felicidad que hemos compartido.

Te amo con todo mi ser, mi amor hermoso, mi mujer, mi princesa, mi vida entera..
`,
  },
  {
    // Día con invitación a una cita. Rellena los ✎.
    dia: 22,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 22.
`,
    titulo: 'Una noche de luces',
    sorpresa: { tipo: 'cita', plan: 'Ver los alumbrados y comer buñuelos', cuando: 'La noche que tú elijas', donde: 'Alumbrados juntitos jijijiji' },
  },
  {
    // Día con pregunta para los dos. Rellena los ✎.
    dia: 23,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 23.
`,
    titulo: 'Cuéntame, amor',
    sorpresa: { tipo: 'pregunta', pregunta: '¿Qué es lo primero que te gustó o te atrajo de mi? ' },
  },
  {
    // Día con rasca y gana. Rellena los ✎.
    dia: 24,
    cartaNueva: `
✎ Escribe aquí la carta nueva del día 24.
`,
    titulo: 'El último regalito',
    sorpresa: { tipo: 'rasca', mensaje: '¡Feliz Navidad, mi vida! Cierra los ojos y no te muevas' },
  },
];
