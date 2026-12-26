# Calendario de Adviento para Daniela

Calendario de adviento del 1 al 24 de diciembre de 2026, con forma de página dominical de historietas. Cada día se entinta una viñeta nueva, y para leer la carta de ese día hay que superar un reto breve contra reloj.

El sitio es estático (Astro) y se publica en GitHub Pages. No tiene servidor ni base de datos: todo corre en el navegador.

## Escribir las cartas

Todas las cartas viven en `src/data/cartas.ts`. Es el único archivo que hay que editar para escribir el contenido.

Cada carta es un objeto dentro del arreglo `CARTAS`:

```ts
{
  dia: 1,
  titulo: 'Tu título aquí',
  texto: `
Tu texto aquí.

Una línea en blanco separa un párrafo del siguiente.
`,
  posdata: 'P. D. Tu posdata aquí', // opcional
},
```

- `dia` identifica la carta (1 a 24). No lo cambies.
- `titulo` es el encabezado corto de la carta.
- `texto` es el cuerpo, entre comillas invertidas. Una línea en blanco crea un párrafo nuevo. Un salto de línea simple se respeta tal cual, útil para versos o listas.
- `posdata` es opcional.

Si una comilla invertida (`` ` ``) o la secuencia `${` aparecen dentro del texto, escríbelas como `` \` `` y `\${` para que el archivo no se rompa.

Los valores generales valen para todas las cartas:

```ts
export const SALUDO = 'Tu saludo:';            // primera línea de cada carta
export const DESPEDIDA = 'Tu despedida,';      // antes de la firma
export const FIRMA = 'Tu firma';               // firma final
```

Una carta concreta puede usar sus propios `saludo`, `despedida` o `firma` añadiéndolos a su objeto. Estos campos tienen prioridad sobre los generales solo en esa carta.

**Marcador de texto pendiente.** Todo lo que empiece por `✎` indica un texto sin escribir. Al compilar, la consola muestra un aviso con los días que todavía tienen marcadores, y otro si falta alguno de `SALUDO`, `DESPEDIDA` o `FIRMA`. Para dar una carta por terminada, sustituye todos los `✎` de ese objeto.

## Puesta en marcha

Requisitos:

- Node.js 22.22 o superior (el proyecto se desarrolló con 22.23).
- `astro` está fijado en la versión exacta 7.4.1, sin `^`, porque las versiones siguientes exigen Node 22.23.4 o más nuevo. Si actualizas Node, puedes actualizar Astro.
- En GitHub Actions se usa la versión de Node que indica `.github/workflows/deploy.yml` (actualmente 24).

Comandos, desde la carpeta del proyecto:

```bash
npm install      # instala las dependencias de package-lock.json
npm run dev      # servidor de desarrollo con recarga en caliente
npm run check    # comprueba tipos y errores de Astro y TypeScript
npm run build    # compila el sitio estático en dist/ y muestra los avisos de cartas
npm run preview  # sirve la carpeta dist/ tal como quedará publicada
```

## Probar cualquier día sin esperar

En desarrollo, la URL acepta parámetros de consulta que fuerzan estados concretos. Están implementados en `src/scripts/desarrollo.ts`, que solo se carga cuando `import.meta.env.DEV` es verdadero. **No existen en la versión publicada.**

| Parámetro | Valores | Efecto |
|---|---|---|
| `hoy` | `AAAA-MM-DD`, p. ej. `2026-12-09` | Fija la fecha de hoy (mediodía en Bogotá) como hora verificada. |
| `leidas` | números o rangos separados por comas, p. ej. `1-7,10` | Marca esos días como leídos, solo en esta sesión. No escribe en `localStorage`. |
| `abrir` | `1` a `24` | Abre el reto de ese día al cargar la página (salvo días retenidos; el 24 pide la contraseña). |
| `reto` | `matematicas`, `cultura`, `memoria`, `criptico`, `deslizante`, `parejas`, `puntos` | Fuerza el tipo de reto (en cada ronda de una serie). |
| `empezar` | `1` | Salta la ruleta (giro instantáneo) y la antesala. |
| `adelantar` | `1` a `24` | Abre la serie de retos para adelantar ese día, como el botón «¡Adelantarlo!». Necesita `hoy`. El 24 no se adelanta: pide la contraseña. |
| `acceso` | `1` | Muestra la pantalla de la clave (en desarrollo se salta si no está). |
| `carta` | `1` a `24` | Abre directamente esa carta. |
| `aviso` | `fallo`, `tiempo`, `trampa` | Muestra ese aviso de fallo. |
| `cartela` | `1` a `24` | Muestra la cartela de esa viñeta en boceto. |
| `singuardia` | `1` | Desactiva la guardia anti-trampas. |
| `reloj` | `ninguna`, `memoria` | Simula falta de hora de red (sin referencia, o la última fecha recordada). |

Los parámetros se combinan con `&`. Ejemplo con la base real del proyecto (`/adviento-daniela`) y el puerto por defecto de Astro, que `astro.config.mjs` no cambia:

```text
http://localhost:4321/adviento-daniela/?hoy=2026-12-09&abrir=9&reto=memoria
```

Si `npm run dev` muestra otro puerto, usa ese.

## Cómo funciona el candado de fechas

- **La hora sale de la red.** Al cargar, el sitio consulta en paralelo `timeapi.io`, `time.now`, `worldtimeapi.org` y la cabecera `Date` del propio sitio. Gana la primera respuesta válida. Cada consulta tiene un límite de 5 segundos.
- **Zona horaria fija.** La fecha se calcula en `America/Bogota` (UTC−5, sin horario de verano). Un día se puede abrir cuando la fecha en Bogotá es igual o posterior a su fecha.
- **El reloj del dispositivo nunca desbloquea nada.** `Date.now()` no se usa para decidir la fecha. Después de la consulta, la hora avanza con `performance.now()`, así que cambiar la hora del sistema no altera el resultado.
- **Sin conexión.** Si ninguna fuente responde, se usa la última hora verificada guardada. Esa hora se guarda como máximo visto, por lo que nunca retrocede. Si tampoco existe, ningún día nuevo se desbloquea.
- **Almacenamiento de la hora.** Clave `adviento-daniela:ultima-hora-verificada` en `localStorage`.
- **Progreso.** Clave `adviento-daniela:progreso:v1` en `localStorage`. Guarda los días abiertos, los retos ya presentados y el número de intentos fallidos por día.

Para reiniciar el progreso, abre las herramientas de desarrollador del navegador en la página del calendario, ve a la consola y ejecuta:

```js
localStorage.removeItem('adviento-daniela:progreso:v1');
localStorage.removeItem('adviento-daniela:ultima-hora-verificada');
```

Recarga la página después. El sitio no tiene botón de reinicio.

## Los retos

Antes de cada intento, Daniela gira una ruleta de siete gajos (Cuentas, Cultura, Memoria, Críptico, La tira, Parejas y Puntos). El reto se sortea primero y la rueda gira hasta caer en él (`src/scripts/ruleta.ts`); los siete tipos tienen la misma probabilidad. Las familias son:

- **Matemáticas.** Ocho variantes de cálculo mental: suma, resta, multiplicación, división, porcentajes, secuencias, operaciones combinadas y número faltante. Las operaciones usan números de dos y tres cifras y opciones con los errores típicos (llevarse mal una cifra, ±1, ±10). El tiempo es de 12 segundos para multiplicación, 13 para suma, resta, división y número faltante, y 15 para porcentajes, secuencias y operaciones combinadas.
- **Cultura general.** Preguntas de opción múltiple de un banco de 150 entradas en `src/data/trivia.ts`. Tiempo límite de 13 o 15 segundos según la longitud de la pregunta.
- **Minijuegos en canvas.** Tres juegos, cada uno con su ficha en `src/lib/retos/juegos/`:
  - **Memoria de viñetas** (`memoria.ts`, 10 segundos): mira en qué orden se encienden las viñetas y repítelo. Los 10 segundos corren en la fase de respuesta, después de ver la secuencia.
  - **Críptico del día** (`criptico.ts`; pistas en `src/data/cripticos.ts`; widget en `src/scripts/criptico.ts` y `src/styles/criptico.css`; lógica en `src/lib/criptico.ts`): una pista de crucigrama críptico, como las de minicriptico. Cada frase tiene una definición (al principio o al final) y un juego de palabras: un relleno y un indicador que dice qué hacer con él (anagrama, palabra escondida, reverso, contenedor, selector, sustracción, charada, doble definición, homófono o miscelánea). La respuesta se escribe en casillas agrupadas según la enumeración, con el abecedario de la hoja o el teclado físico (letras con Ñ, Retroceso, Supr, flechas e Intro para comprobar); las tildes no cuentan, la Ñ sí. Es el único reto en DOM: hay que escribir y leer marcas, y el teclado de la hoja evita el del sistema en el iPhone; la guardia lo vigila igual. La pista sale de la fecha de Bogotá de la última hora verificada (sin ella, del día que se abre): el mismo día es la misma pista en cada intento y cambia a medianoche. La dificultad rota cada día (fácil, media y difícil, 180, 240 y 300 segundos). Se parte de 100 puntos y el puntaje sale al resolverla. Ayudas: Definición (−20, la marca en amarillo), Indicador (−15, en cian, y dice el tipo de juego), Relleno (−15, en trama roja), una vez cada una, y Letra (−10, hasta 3). Las ayudas gastadas se recuerdan ese día en `localStorage` (`adviento-daniela:criptico:AAAA-MM-DD`) y siguen a la vista en los reintentos. Al compilar se comprueba el banco: definición, indicador y relleno tienen que estar en la frase, la respuesta cuadrar con la enumeración, y anagramas, escondidas y reversos usar de verdad esas letras.
  - **La tira desordenada** (`deslizante.ts`, 40 segundos): desliza las viñetas hasta que la tira quede en orden, del 1 al 8.

La ruleta es totalmente al azar: cada giro es independiente y cada gajo sale con probabilidad 1/7, así que el mismo tipo puede repetirse. Dentro de matemáticas no se repite la misma variante seguida, ni dentro de cultura el mismo tema. Si el reto falla, se agota el tiempo o se abandona, la carta sigue cerrada; se puede volver a girar cuantas veces haga falta.

## Ritual, colección y anticipación

- **Sonido de imprenta** (`src/scripts/sonido.ts`): efectos sintetizados con Web Audio, sin archivos (clavijas de la ruleta, sellos, planchas, papel, campana). Botón de altavoz en la cabecera; la preferencia se recuerda por dispositivo y en iPhone respeta el interruptor de silencio.
- **La carta se entinta** (`src/scripts/carta.ts`): los párrafos pasan de lápiz a tinta uno tras otro y la firma se escribe al final. Al ganar un día cae una **lluvia de trama** (`src/scripts/confeti.ts`).
- **Entintado en vivo**: si la página está abierta a medianoche, la viñeta del día nuevo se entinta y estampa su «¡HOY!» (`src/scripts/plana.ts`; en desarrollo, `__pasarMedianoche()` lo simula).
- **Mañana se entinta / Nochebuena / recordatorio** (`src/scripts/anticipacion.ts`): miniatura del boceto de mañana con su cuenta atrás, días que faltan para Nochebuena y un botón que descarga un `.ics` con un recordatorio diario a las 8:00.
- **Álbum de estampillas** (`src/components/Album.astro`): cada día abierto deja una estampilla; tocarla abre su carta.
- **¡Novedades!** (`src/components/Novedades.astro`): tira que explica lo nuevo una sola vez por dispositivo, cuando no hay otro diálogo abierto.
- **QR de respaldo** (`src/scripts/respaldo.ts`): «Mostrar código QR» muestra el enlace de respaldo para escanearlo desde el otro dispositivo.
- **Parejas** (`src/lib/retos/juegos/parejas.ts`): 6 parejas en 35 segundos.
- **Une los puntos** (`src/lib/retos/juegos/puntos.ts`): une 10–14 puntos en orden y aparece un dibujo navideño; 22 segundos.

## Cierre por obras (hasta el 3 de diciembre a las 00:00)

`src/components/Bloqueo.astro` tapa toda la página, por encima de la clave, con «Amor, estoy mejorando esto» y una cuenta atrás hasta `FIN_BLOQUEO_MS` (`src/lib/bloqueo.ts`: 00:00 del 3 de diciembre en Bogotá). Un script del `<head>` lo enciende antes de pintar y `src/scripts/bloqueo.ts` lo confirma con la hora de red, así que adelantar el reloj del dispositivo no lo abre. A esa hora se retira solo. En desarrollo no aparece salvo con `?bloqueo=1`. Para otro cierre, cambia `FIN_BLOQUEO_MS`.

Mientras hay un reto en curso, `src/lib/guardia.ts` vigila lo siguiente:

- **Salida de pantalla.** Si la pestaña se oculta, la app pasa a segundo plano o la página se congela, el intento se anula.
- **Pérdida de foco.** Si la ventana pierde el foco (otra app, otra ventana, herramientas de desarrollador), el intento se anula. Hay un margen de 400 ms al empezar.
- **Capturas e impresión.** Impr Pant, los atajos de captura de macOS (Cmd+Mayús+3, 4, 5 o S) y la impresión anulan el intento.
- **Bloqueo de atajos y menús.** Se bloquean el menú contextual, copiar, cortar, seleccionar, arrastrar, F12 y los atajos de copia e inspección habituales.

Al anular un intento, el contenido del reto se desenfoca de inmediato.

En desarrollo, `__ganarReto()` en la consola gana el reto en curso (sirve para probar series enteras). No existe en la versión publicada.

## Adelantar un día

El candado por fecha sigue igual: un día que ya llegó se abre con un solo reto. Un día que aún no llega se puede **adelantar**: al tocar su viñeta en boceto, la cartela ofrece «¡Adelantarlo!» y Daniela tiene que ganar una serie de retos seguidos (cada uno sale de la ruleta). Si pierde uno, abandona o sale de la pantalla, la serie vuelve a empezar desde el primero.

El coste depende de cuánto falta y de lo cerca que esté el día del último (`src/lib/adelanto.ts`). Se miran las dos tablas y se toma el **mayor** número de retos y el **menor** tiempo:

| Faltan | Retos seguidos | Tiempo de cada reto |
|---|---|---|
| 1 día | 2 | normal |
| 2–3 días | 3 | 90 % |
| 4–7 días | 4 | 85 % |
| 8 o más | 5 | 80 % |

| Día | Retos seguidos | Tiempo de cada reto |
|---|---|---|
| 1–4 | 2 | normal |
| 5–8 | 3 | normal |
| 9–12 | 4 | 90 % |
| 13–16 | 5 | 90 % |
| 17–20 | 6 | 85 % |
| 21–24 | 7 | 80 % |

Por ejemplo, el 15 de diciembre adelantar el 16 pide 5 retos al 90 %, y el 24, 7 retos al 80 %. Además, por cada 2 días ya adelantados que todavía no llegan, la serie suma un reto más (máximo +2, tope 9 retos). Sin hora de red verificada no se ofrece adelantar.

## Días retenidos

`src/data/retenidos.ts` guarda la lista `DIAS_RETENIDOS` (ahora `[26, 27, 28, 29, 30, 31]`). Un día retenido se ve igual que los demás (boceto antes de su fecha, entintado o «¡HOY!» desde su fecha), pero no se puede abrir: no ofrece «¡Adelantarlo!» y al tocarlo la cartela dice «Esta viñeta todavía se está dibujando. Muy pronto se podrá abrir.». Tampoco lo abren `?abrir=` ni `?adelantar=` en desarrollo. Si un día retenido ya estaba abierto, su carta se sigue releyendo.

Para liberar un día, quítalo de la lista y publica. Con la lista vacía (`[]`) no queda ningún día retenido.

## El día 24, sellado con contraseña

La última viñeta no se abre por fecha, ni con un reto, ni adelantándola: solo con una contraseña de cifras que se le dice de viva voz. La viñeta se ve como las demás según la fecha (boceto, entintada o «¡HOY!») y lleva un candado de tinta en la esquina. Al tocarla (en cualquier estado salvo leída) sale el diálogo «La última viñeta está sellada» (`src/components/DialogoSellado.astro`, `src/scripts/sellado.ts`, `src/styles/sellado.css`). Con la contraseña correcta el día queda abierto y se imprime y abre la carta igual que al ganar un reto; con otra, «¡NOP!». Una vez leída, se relee como cualquier carta. `?abrir=24` y `?adelantar=24` también piden la contraseña.

La contraseña no aparece en el código: `src/lib/clave24.ts` guarda solo el resumen SHA-256 de `adviento-daniela:dia24:` seguido de las cifras (se ignoran los espacios de los extremos). Para cambiarla, calcula el resumen nuevo en una terminal y sustituye `RESUMEN_DIA24`:

```bash
node -e "console.log(require('crypto').createHash('sha256').update('adviento-daniela:dia24:' + process.argv[1]).digest('hex'))" TUS_CIFRAS
```

Como la clave de entrada, es una cortina, no seguridad: el sitio es estático y el repositorio público. En desarrollo, `__abrirDia24ConResumen(resumen)` recorre el acierto sin escribir la contraseña (lo usa la prueba 9); no existe en la versión publicada.

## Sorpresas

Cada carta puede llevar una `sorpresa` además del texto (o en lugar de él). Los ejemplos para copiar están en la cabecera de `src/data/cartas.ts`:

- `cancion`: enlace de Spotify (`open.spotify.com/...`, no `spotify.link/...`). Se ve el reproductor, el código para escanear y un botón para abrirla en Spotify.
- `vale`: un cupón canjeable; al canjearlo queda sellado y ofrece avisarte por WhatsApp.
- `lista`: elementos que se destapan uno a uno.
- `rasca`: un mensaje que se raspa con el dedo.
- `cita`: plan, cuándo y dónde, con botón al mapa.
- `pista`: un acertijo con una ayuda opcional.
- `criptico`: un acertijo con un críptico jugable debajo (una pista de crucigrama críptico, como las del «Críptico del día»); al resolverlo queda guardado.
- `pregunta`: ella responde y te lo manda por WhatsApp.

Si pones `telefono` en un cupón o una pregunta, ese número queda en el repositorio público. Sin él, WhatsApp se abre y ella elige tu chat.

## Secretos

La plana tiene contenido que no se anuncia en «¡Novedades!». Qué lo activa, qué desbloquea y cómo se prueba está en `SECRETOS.md`, una guía que vive solo en el computador del autor: está en `.gitignore` porque el repositorio es público. Sus datos y textos editables están en `src/data/secretos.ts`. Lo que desbloquean se guarda en el campo aditivo `hitos` del progreso y viaja en el enlace de respaldo.

## Clave de entrada

Antes de ver el calendario, la página pide la fecha del aniversario (`src/lib/acceso.ts`, `src/components/Acceso.astro`). Acepta cualquier forma de escribirla («29 de mayo», «29/05», «mayo 29», con o sin año). Se pide una sola vez por navegador: al acertar se guarda la ficha `adviento-daniela:acceso:v2` en `localStorage` y desde entonces entra directo. Subir la versión de esa ficha (`CLAVE_ALMACENAMIENTO`) vuelve a pedir la clave a todos, también a quien ya había entrado; el progreso no se toca. Un script en el `<head>` decide antes de pintar, así que no hay parpadeo.

La fecha no aparece en el código: se guarda solo su resumen SHA-256. Aun así es una cortina de privacidad, no seguridad: el sitio es estático, el repositorio es público y solo hay 366 fechas posibles. Para volver a ver la pantalla en un navegador, borra esa clave de `localStorage`.

## Que Daniela no pierda su progreso

- La clave de guardado (`adviento-daniela:progreso:v1`) no cambia y todo campo nuevo es aditivo: las actualizaciones nunca borran lo ya abierto.
- Cada guardado escribe también una copia (`…:v1:copia`); si el guardado principal se daña, se usa la copia y el original dañado se conserva en `…:v1:rescate`.
- Los días abiertos solo crecen: al guardar se suman siempre los que ya estaban guardados.
- El pie de la página tiene **«Guardar mi progreso»**: genera un enlace `#respaldo=…` para mandárselo por WhatsApp. Abrirlo en cualquier navegador suma ese progreso al que ya haya ahí, sin quitar nada. Sirve para pasar el progreso entre su iPhone y su PC.
- El sitio pide al navegador almacenamiento persistente.

Lo que no se puede evitar sin un servidor: borrar los datos del navegador, el modo incógnito, cambiar de navegador o abrir el enlace dentro de Instagram o TikTok, que tienen su propio almacenamiento. En iPhone, Safari borra los datos de un sitio que no se visita en 7 días, y la versión «añadida a pantalla de inicio» guarda su progreso aparte. Para todos esos casos está el enlace de respaldo. Tampoco cambies el usuario de GitHub ni el nombre del repositorio: la dirección cambiaría y el navegador no vería el progreso guardado.

## Límites que conviene conocer

- **La guardia disuade, no protege.** Todo corre en el navegador, y quien quiera saltársela puede hacerlo. Su función es hacer el juego más justo, no impedir el acceso.
- **El repositorio es público.** `src/data/cartas.ts` se puede leer en GitHub. El sitio publicado guarda las cartas ofuscadas: al compilar, cada carta se convierte en un bloque ilegible y el navegador solo descifra la del día ganado. Esto evita verlas en el código fuente de la página, pero no oculta el contenido del repositorio. Si el contenido debe ser privado, el repositorio tendría que ser privado.
- **Las preguntas se pintan en `<canvas>` a propósito.** Así los enunciados no aparecen como texto del DOM. La consecuencia es que los lectores de pantalla no pueden leerlos.

## Publicar en GitHub Pages

El workflow `.github/workflows/deploy.yml` compila y publica en cada push a `main`. También se puede lanzar a mano desde la pestaña Actions.

Antes del primer despliegue, en el repositorio de GitHub ve a **Settings → Pages → Source** y elige **GitHub Actions**.

La URL del sitio depende de `astro.config.mjs`:

- `site`: `https://impachecow.github.io`
- `base`: `/adviento-daniela`

Si cambia el usuario de GitHub o el nombre del repositorio, actualiza estas dos constantes. Usa `base: '/'` si se publica en un dominio propio o en un repositorio `<usuario>.github.io`.

## Estructura del proyecto

- `src/data/`: contenido editable (`cartas.ts`), banco de cultura general (`trivia.ts`) y garabatos de las viñetas (`garabatos.ts`).
- `src/pages/`: página principal (`index.astro`).
- `src/layouts/`: plantilla de la página (`Plana.astro`).
- `src/components/`: piezas de la interfaz: cabecera, viñetas, diálogos de carta y de reto, cartas selladas.
- `src/lib/`: lógica sin interfaz: tiempo, progreso, guardia, cifrado y tipos.
- `src/lib/retos/`: generación de retos (matemáticas, cultura, sorteo) y su pintura en canvas.
- `src/lib/retos/juegos/`: los minijuegos (memoria, puzle deslizante, parejas, une los puntos y el críptico del día).
- `src/scripts/`: código del navegador que une la interfaz con la lógica, incluido `desarrollo.ts`.
- `src/styles/`: hojas de estilo (tokens, base, página, viñetas, reto y carta).
- `public/`: archivos estáticos: icono (`favicon.svg`) y fuentes tipográficas.
- `.github/workflows/`: despliegue automático a GitHub Pages.
