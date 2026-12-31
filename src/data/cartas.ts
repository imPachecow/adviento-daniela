/**
 * ════════════════════════════════════════════════════════════════════
 *  LAS 24 CARTAS PARA DANIELA
 * ════════════════════════════════════════════════════════════════════
 *
 *  Este es el único archivo que necesitas editar para escribir el regalo.
 *
 *  CÓMO ESCRIBIR UNA CARTA
 *  1. Busca el día que quieras (dia: 1 … dia: 24, y 25 … 31 en la edición extraordinaria).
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
    }
  // Solo en la edición extraordinaria (25–31):
  /** Un ramo en 3D que florece: lirios (blancos y rosados), rosas inglesas y peonías, con su tarjetica. */
  | { tipo: 'ramo'; tarjeta: string; firma: string }
  /**
   * Un pastel en 3D que se cuenta solo: las velas se prenden, se soplan solas y una nube lo
   * tapa todo; al disiparse queda la carta (su `texto`).
   */
  | { tipo: 'pastel'; velas: number }
  /**
   * La inocentada del 28, por fases: la broma con su animación → ganarle a la ruleta
   * `rondas` veces → el cupón de mentiras (`incienso`) → otra animación → el rasca y
   * gana de verdad (`picnic`), que se canjea como un cupón.
   */
  | { tipo: 'inocentada'; premio: string; detallePremio: string; revelacion: string; rondas: number; incienso: Vale; picnic: Vale }
  /** Los meses juntos, uno a uno, en una animación (el 29). */
  | { tipo: 'meses'; desde: string; meses: string[]; titular: string; frase: string }
  /** Las metas del año que viene: las mías, las que ella escribe y las de los dos; se mandan como una página. */
  | { tipo: 'metas'; anio: string; mias: string[]; juntos: string[]; pedir: number }
  /** Doce uvas en 3D: cada una que arranca suelta una cosa (exactamente 12). */
  | { tipo: 'uvas'; cosas: string[]; brindis: string };

/** Un cupón canjeable (como la sorpresa `vale`) dentro de un regalo secreto. */
export interface Vale {
  titulo: string;
  detalle?: string;
  telefono?: string;
}

export interface Carta {
  /** Día de diciembre al que pertenece (1–24, y 25–31 en la edición extraordinaria). No lo cambies. */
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
Mi amor:

¿Te has dado cuenta de que ya casi no puedo escuchar una canción sin pensar en ti?

Antes las canciones eran solo canciones, ahora muchas son nuestras, y eso es impresionante, no sé, es como, es que literal estoy escuchando una cancion y le pongo atencion a la letra y me acuerdo de ti, me recuerda un sentimiento contigo, me dan ganas como de akjsdfhiaus, como de explotar. Te quiero dedicar canciones durante toda mi vida, aunque, siendo sincero, dudo demasiado que haya una cancion que pueda explicar todo lo que siento por ti. Te amo demasiado, mi vida, te amo mucho demasiado.
`,
    titulo: 'Ojitos de Miel',
    sorpresa: { tipo: 'cancion', spotify: 'https://open.spotify.com/intl-es/track/3V1jBnDI3zCn25ONFiqwN8?si=39dfcfc652b040fd' },
  },
  {
    // Día con vale canjeable. Rellena los ✎.
    dia: 4,
    cartaNueva: `
Amor mío:

Te confieso algo: una de las cosas que más disfruto en la vida es consentirte, verte feliz por algo chiquito, un chocolatito, un mensaje, un detallito que ni te esperabas, cualquier cosa, esas reacciones que tienes son muy adictivas para mi.

Yo te quiero consentir toooda mi vida, en los días bonitos y en los días en que no tienes ganas de nada, cuando quieras una comidita, un chocolatito, cuando quieras un abrazo, o cuando solo quieras a tu hombre a tu lado, aquí voy a estar yo. Siempre estare, amor mio.
`,
    titulo: 'Un cupón para ti',
    texto: `
Te amo.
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
Mi vida:

Sé que te dejé con la intriga con el acertijo de este día yyyyyy que sepas que en esta carta no te dire nada, ¿o si? tendras que buscar, hay algo oculto entre las palabras y los numeros, entre el tiempo y el espacio, entre... KJASKJASJJASJK, en fin, pero quería aprovechar para decirte algo: gracias por confiar en mí, no solo en esto, sino en todo, en mis palabras, en mis planes, en lo que siento por ti.

Para mi es lindo saber que puedes simplemente solo confiar en mi, y quiero que sepas que esa confianza, la cuido y la cuidare como lo mas valioso que tengo, porque lo es. era eso, mi vida.

y respecto al acertijo: recuerdalo, mi amor, al FINAL todo Vale La PEna. confía en MI.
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
Señorita:

Ya rascaste y ya sabes lo que te ganaste. Peeeeeeeeeerooooo esos besos no son un premio para ti, son un premio para mí, ijijijijij.
`,
    titulo: 'Rasca y gana, amor',
    sorpresa: { tipo: 'rasca', mensaje: 'Te ganaste unos besotototototototes. Cóbralos cuando me veas' },
  },
  {
    dia: 15,
    titulo: 'También en tus días donde todo se vuelve mas pesado',
    texto: `
Mi amor:

Mi vida, mi amor, señorita, en esos dias en los que no te sale bien algo y todo se vuelve mas pesado, en los dias en los que estás cansada, triste o que simplemente no tienes ganas, recuerda una cosa.

Te amo, te amo demasiado, y no estás sola, simepre podrás contar conmigo, siempre estaré a tu lado, recuerdalo, te lo repito todo lo que necesites, "Siempre tu y yo", siempre. Conmigo puedes llorar, quejarte, quedarte callada o contarme todo, lo que necesites, y yo voy a estar ahí, a tu lado, así que si algun dia lees esta carta, en uno de esos dias, acuerdate de mi, tienes a tu lado un hombre que te ama con toda su existencia.
`,
  },
  {
    // Día con vale canjeable. Rellena los ✎.
    dia: 16,
    cartaNueva: `
Mi niña:

Hoy empiezan las novenas, de hecho, hoy cumple años tu mamá, aunque no se si abriras este dia el 16, espero que los estes abriendo bien. Aunque, mentira, yo creo que estos dias te los bloqueare hasta que llegue cada dia, no sé, estoy pensando mientras escribo, perdon, me distraje.

Mi vida, tu sabes que yo no soy creyente ni persigo mucho esto de dios y aja, pero si me gusta mucho la Navidad, e independientemente de cualquier cosa, al univers le pido que te cuide mucho, que te cuide siempre, que te llene de salud y cosas muy bonitas, porque tu te mereces todo mi amor, le pido que todo lo que te propongas salga de la mejor manera, que nunca te falte nada y que nunca se te olvide esa forma tan unica de ser tú, ah, y bueno, tambien pido poder estar muchas mas navidades junto a ti, haciendo natilla de Milo, KJSAKJSAK, gas, y pasando mas tiempo juntos, que cada diciembre sea mejor que el anterior.

Daniela, yo te amo demasiado, yo siempre voy a querer que todo te salga de la mejor manera, que estes bien, y siempre voy a querer acompañarte en todo lo que te propongas, en todo lo bueno y en todo lo malo, gracias por todo, mi vida, te amo, te amo te amo te amo te amooooooooooooooooooooo.
`,
    titulo: 'Otro cupón para ti',
    sorpresa: { tipo: 'vale', titulo: 'Cupón por una tarde de Skin Care', detalle: 'Yo me dejo hacer lo que sea (menos con mi culito, alejate que te conozco)' },
  },
  {
    // Día con lista que se destapa (agrega o quita elementos). Rellena los ✎.
    dia: 17,
    cartaNueva: `
Amor:

Esta lista de cosas que quiero vivir contigo me tiene muy ilusionado, pero, ¿te soy sincero? Cualquier plan junto a ti es increible.

Obvio que quiero ir a Murillo juntos, obio me encantaria que conozcamos pueblitos y obvio que me gustaria hacer toooodo lo de la lista, pero si un día no nos da para hacer nada de eso, igual voy a ser el hombre más feliz del mundo, siempre que estemos juntos.

Tu y yo.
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
    titulo: 'Antes de dormir',
    texto: `
Mi vida:

¿Sabes cuál es una de mis partes favoritas del día? La noche, cuando ya me voy a acostar, cuando ya nos despedimos, y nos dijimos nuestras buenas noches, no se, es muy lindo, en esos momentos me voy a dormir y eres mi ultimo pensamiento, no se, es increible.

Y es que, amor, tú eres lo primero en lo que pienso cuando me despierto y lo último antes de dormir, y eso no lo cambiaría por nada. Ojalá algún día no tenga que despedirme de ti con un mensaje de buenas noches, si no que nos demos un besito asi bonitos, tiernos, lindos, hermosos, jiji, te amo.
`,
  },
  {
    dia: 19,
    titulo: 'Nuestra felicidad',
    texto: `
Señorita:

Hay algo que me encanta demasiado y me llena nuestros dias y el tiempo que pasamos juntos, como de recuerdos hermosos y momentos bonitos, y es nuestra felicidad, esos momentos donde solamente nos estamos riendo como niños bobitos por alguna bobada, son increibles, esa risa tuya, me encanta, me encanta hacerte reir, aunque sea con alguna chiste maluco.

Pero son esos momentos donde, no sé como explicarlo, estoy tranquilo, estoy contento, somos nosotros, a ti como que se te ilumina la carita, esos ojitos tan hermosos te brillan, y somo nosotros, mi vida. Prometo hacer todo lo posible para que tengas muchas mas razones para ser feliz, tu y yo, toda la vida.
`,
  },
  {
    dia: 20,
    titulo: 'Cuando te extraño',
    texto: `
Amor mío:

Te extraño, te extraño mucho, aunque te haya visto hace nada, aunque hablamos hace cinco minutos, te extraño, es algo que, no sé, testraño, a veces estoy haciendo cualquier cosa y me entran como unas ganas de olerte la barriguita, de darte besitos, de traquearte el dedito chiquito y el pulgar.

Pero extrañarte en parte tambine es lindo, es lindo abrazarnos despues de mucho tiempo sin vernos, es abrazo se siente como llegando a mi hogar, eres demasiado especial para mi, Daniela. Demasiado...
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
Mi amor:

Este diciembre las luces se ven más bonitas, y no es por el lugar o un alumbrado en especifico, es porque este año podré verlas junto a ti.
`,
    titulo: 'Una noche de luces',
    sorpresa: { tipo: 'cita', plan: 'Ver los alumbrados y comer buñuelos', cuando: 'La noche que tú elijas', donde: 'Alumbrados juntitos jijijiji' },
  },
  {
    // Día con pregunta para los dos. Rellena los ✎.
    dia: 23,
    cartaNueva: `
Mi vida:

Hoy te pregunté qué fue lo primero que te gustó de mí, así que lo justo es que yo también te cuente.

Yo creo que te lo he dicho muchas veces, y nunca ha sido algo en especifico, obvio lo principal de lo que me enamore fueron de esos ojitos tan hermosos que tienes, eavemaria, te amo. Pero si, yo siempre te he dicho que lo primero que me atrajo fue que tu eres muy hermosa, desde que te vi en ig, me pareciste muy linda.

Ya cuando nos fuimos conociendo, fue que tu personalidad combinaba con la mia, tu forma de ser me gusto mucho, tu boquita me tenia loco por un beso, ese día en Alien simplemente no pude esperar más para ser claro con lo que yo queria, no podia esperar mas para decirte que te queria a ti.
`,
    titulo: 'Cuéntame, amor',
    sorpresa: { tipo: 'pregunta', pregunta: '¿Qué es lo primero que te gustó o te atrajo de mi? ' },
  },
  {
    // Día con rasca y gana. Rellena los ✎.
    dia: 24,
    cartaNueva: `
Mi amor hermoso:

Feliz Navidad, mi vida, nuestra primera Navidad juntos, y no sabes lo feliz que me hace escribir esto.

Este diciembre estuvo lleno de muchas cosas: cartas, retos, momentos, canciones, sorpresas, felicidad, tristeza, comida, salidas, y todo lo hicimos juntos. Hoy 24 tendremos regalos, comida, pasaremos juntos, aunque en el momento en que escribo esta carta no sé como pasaremos literalmente, si vendras a mi casa o si estaré yo en la tuya, espero que almenos podamos pasar parte de este 24 juntos.

Y no sé, es lindo finalizar este año junto a ti, para mi el regalo mas grande que me dio la vida este año fuiste tú, ya en unos dias cumplimos 7 meses y yo solo le pido a la vida que esta sea la primera de muuuuchas navidades juntos, que el proximo... mierda, ¿será que ya te habre dicho para este punto la idea de irnos a vivir juntos? Espero que si, aksjdakjs, y que no te des cuenta por esta carta. En fin, yo resuelvo, y asi mismo pasemos muchas mas navidades juntos, hasta que estemos viejitos y tu te enojes porque me comi tu buñuelo.

Te amo, Daniela, te amo con todo lo que soy, ayer, hoy, mañana y siempre, mi vida. Te amo. Feliz Navidad, amor mio.
`,
    titulo: 'El último regalito',
    sorpresa: { tipo: 'rasca', mensaje: '¡Feliz Navidad, mi vida! Cierra los ojos y no te muevas' },
  },

  // ════════════════════════════════════════════════════════════════════
  //  EDICIÓN EXTRAORDINARIA (25–31): solo se ven después del secreto de la
  //  evolución. Cada una se abre en su fecha, como las demás. Los textos son
  //  BORRADORES: cámbialos con tus palabras antes de publicar.
  // ════════════════════════════════════════════════════════════════════
  {
    // El 25 trae solo el ramo en 3D, sin carta.
    dia: 25,
    titulo: 'Flores para mi niña',
    sorpresa: { tipo: 'ramo', tarjeta: 'Para Daniela, mi vida entera · Navidad 2026', firma: 'Tu amorcitow' },
  },
  {
    dia: 26,
    titulo: 'Lo que no quiero olvidar',
    texto: `
Mi vida:

Este año ya se está acabando y me puse a pensar en todo lo que ya pasamos juntos, en todo el tiempo que compartimos, y desde que llegaste a mi vida hay cosas que voy a guardarme para toda mi vida, para acordarme por allá cuando estemos viejitos mientras estoy tomando tinto. Aquí abajo te dejo algunas: descúbrelas una por una.
`,
    sorpresa: {
      tipo: 'lista',
      titulo: 'Cosas de este año que no quiero olvidar',
      elementos: [
        'Esa noche donde fuimos a Alien, donde no pude esperar más para decirte todo lo que quería contigo',
        'El 29 de mayo, el día donde nuestra relación oficialmente comenzó',
        'La ida a San Félix: fue linda y catastrófica, pero aprendimos muchas cosas',
        'Todos esos días donde te veía llegando al parqueadero para saludarme y recibirme con un beso y un abrazo. Es hermoso',
        'Las veces que te olí la barriguita. Por un 2027 con más AaaPfffffff',
        'Tu carita abriendo cada día de este calendario',
        'Nuestra primera Navidad',
        'Esos ojitos hermosos preciosos, mua mua mua mua mua mua',
      ],
    },
  },
  {
    dia: 27,
    // Al abrirla solo se ve el pastel: se prende, se sopla solo y una nube lo tapa todo;
    // al disiparse queda este texto.
    titulo: 'Mi cumpleaños contigo',
    texto: `
Gracias por pasar este día junto a mí, mi vida, te amo mucho demasiado. Gracias por todo.
`,
    sorpresa: { tipo: 'pastel', velas: 5 },
  },
  {
    dia: 28,
    titulo: '¡Noticia de última hora!',
    texto: `
Mi amor:

Hoy no hay carta normal, porque hoy tengo una noticia gigante. Estuve guardando el secreto todo el mes y ya no aguanto más: mira lo que hay aquí abajo.
`,
    sorpresa: {
      tipo: 'inocentada',
      premio: 'Un viaje a París, con todo pago',
      detallePremio: 'Dos tiquetes, hotel frente a la torre Eiffel y croissants infinitos',
      revelacion: '¡Caíste, inocente!',
      rondas: 3,
      incienso: { titulo: 'Vale por una cajita de incienso de palo santo', detalle: 'Para que la casa huela rico. De verdad, de verdad.' },
      picnic: { titulo: 'Vale por una cita de picnic juntos', detalle: 'Una mantica, comida rica y tú y yo. Canjéalo cuando quieras.' },
    },
  },
  {
    dia: 29,
    titulo: 'Siete meses',
    texto: `
Hoy oficialmente cumplimos 7 meses. ¡Dios mío, Daniela! Ya llevamos 7 meses juntos y 9 de habernos conocido. Uno se pone a pensar y es que, Dios, es mucho tiempo, pero qué increíbles han sido todos esos momentos junto a ti. Te amo demasiado, mi vida. Muchas gracias por compartir todos y cada uno de esos días conmigo.

Todavía me acuerdo de lo ansioso que me sentía ese 29 de mayo cuando te pedí que fueras mi novia, de cómo los nervios se me aumentaron cuando fui a recoger las flores que te iba a entregar ese día.

En todos estos meses hemos aprendido a conocernos, a cuidarnos, a amarnos, a extrañarnos y a encontrarnos de nuevo. Claro, obvio hubo días tristes, días malos, días felices, días increíbles, pero sobre todo, en cada uno de esos días estuvimos juntos, y en todos amé haber estado junto a ti.

Te amo, mi vida. Felices 7 meses, amor mío.
`,
    sorpresa: {
      tipo: 'meses',
      desde: '29 de mayo de 2026',
      meses: ['Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
      titular: 'Siete meses contigo',
      frase: 'Y que vengan todos los que faltan',
    },
  },
  {
    dia: 30,
    titulo: 'Creemos nuestras metas',
    texto: `
Mi amor:

Hoy no te traigo unas metas ya escritas: te traigo una invitación. Me gustaría que nos tomáramos seriamente el tiempo de crear nuestras metas, tanto personales como de pareja, juntos, con calma y sin afán. Me parecería algo muy lindo, y es algo que me gustaría hacer junto a ti.

Así que estás invitada: tú escoges el día, y nos sentamos a pensar en todo lo que queremos para el 2027.
`,
  },
  {
    dia: 31,
    titulo: 'Doce uvas',
    texto: `
Mi vida:

Último día del año. Esta noche nos comemos las doce uvas, pero antes quiero darte las mías: cada una guarda algo que me gustó de pasar este año junto a ti. Arráncalas una por una, sin afán.

Gracias por este 2026, mi amor. Fue el año en que te encontré, y eso ya lo hace el mejor de todos.
`,
    sorpresa: {
      tipo: 'uvas',
      cosas: [
        'Las papitas y el palo santo del día que nos conocimos',
        'Nuestra primera salida, y todas las que vinieron después',
        'Que diciembre se sintiera distinto porque estabas tú',
        'Tus mensajes de buenos días',
        'Comimos mucha comida juntos, fue impresionante',
        'Fuimos con tu familia a distintos pueblos y fue lindo pasar eso juntos',
        'Que me cuidaras cuando lo necesité',
        'Aprendimos día a día a amarnos y quiero seguir haciéndolo',
        'Las canciones que ahora son nuestras',
        'Nuestra primera Navidad',
        'Celebrar mi cumpleaños contigo',
        'Terminar el año abrazado a ti',
      ],
      brindis: '¡Feliz 2027, mi amor!',
    },
  },
];
