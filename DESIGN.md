---
name: Calendario de Adviento para Daniela
description: Una página dominical de historietas que se imprime una viñeta al día, del lápiz azul a la cuatricromía.
colors:
  papel: "#e7e1cf"
  papel-claro: "#f2eee2"
  papel-hondo: "#d3c9ad"
  tinta: "#141414"
  tinta-suave: "#4a443a"
  cian: "#1ba3dc"
  amarillo: "#f5d223"
  rojo: "#e4372c"
  rojo-tinta: "#ad271d"
  naranja: "#ec8a2a"
  verde: "#3d9a46"
  azul-noche: "#16507f"
  boceto: "#9dc3ee"
  lapiz: "#4a7cc0"
typography:
  display:
    fontFamily: "Knewave, Segoe Print, cursive"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "Knewave, Segoe Print, cursive"
    fontSize: "clamp(2.25rem, 1.6rem + 2.6vw, 3.5rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Knewave, Segoe Print, cursive"
    fontSize: "2rem"
    fontWeight: 400
    lineHeight: 1.05
  body:
    fontFamily: "Patrick Hand, Segoe Print, Bradley Hand, cursive"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.5
  body-carta:
    fontFamily: "Patrick Hand, Segoe Print, Bradley Hand, cursive"
    fontSize: "clamp(1.3rem, 1.2rem + 0.35vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.62
  label:
    fontFamily: "Patrick Hand SC, Patrick Hand, Segoe Print, cursive"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.03em"
rounded:
  radio: "0"
spacing:
  e-1: "0.25rem"
  e-2: "0.5rem"
  e-3: "0.75rem"
  e-4: "1rem"
  e-5: "1.5rem"
  e-6: "2rem"
  e-7: "3rem"
  e-8: "4rem"
  canal: "0.75rem"
  canal-tira: "0.875rem"
components:
  boton-estallido:
    backgroundColor: "{colors.amarillo}"
    textColor: "{colors.tinta}"
    typography: "{typography.title}"
    rounded: "{rounded.radio}"
    padding: "1rem 3rem"
    height: "4.75rem"
  boton-estallido-hover:
    backgroundColor: "{colors.naranja}"
  boton-estallido-disabled:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta-suave}"
  boton-cartela:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.radio}"
    padding: "0.5rem 1.5rem"
    height: "3rem"
  boton-cartela-active:
    backgroundColor: "{colors.amarillo}"
  boton-cartela-disabled:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta-suave}"
  cartela:
    backgroundColor: "{colors.amarillo}"
    textColor: "{colors.tinta}"
    typography: "{typography.body}"
    rounded: "{rounded.radio}"
    padding: "0.75rem 1rem"
  globo:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    padding: "2rem 12%"
  vineta:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.radio}"
---

# Design System: Calendario de Adviento para Daniela

## Overview

**Creative North Star: "La página dominical"**

Diciembre es una página de historietas de domingo, de los años cincuenta y sesenta, impresa en papel periódico. La plana no se construye con cajitas iguales: es una página de tiras con viñetas de anchos distintos, una por día, y el estado de cada día es la fase de imprenta en la que está su viñeta. Lo que aún no llega está a lápiz azul; lo que ya llegó está entintado en negro; hoy grita «¡HOY!» con un estallido negro; lo leído sale a todo color, con trama Ben-Day y un poco fuera de registro.

Todo lo que se ve es papel, tinta y planchas. El fondo es papel con grano y manchas de envejecido; los bordes son trazos de pincel que tiemblan (un filtro de desplazamiento sobre un borde recto, nunca una caja limpia); el color llega en planchas planas de cian, amarillo y rojo que se multiplican entre sí, y los tonos intermedios salen de la mezcla de trama sobre plano, como en la rotativa. No hay imágenes rasterizadas: todo es SVG, CSS o lienzo dibujado con la misma caja de tinta.

El movimiento es mecánica de imprenta: las planchas se deslizan y caen en registro, la tinta estampa, el papel no rebota. El momento de firma es la impresión plancha por plancha al abrir el día: se retira el estallido, entran amarilla, roja y cian una tras otra desde fuera de registro, y asientan.

Antes de la plana, una pantalla de clave sella la edición; puede taparse un cierre por obras con cuenta atrás. El reto empieza en ruleta (el sorteo ya está hecho antes de que gire el disco) y, en adelantos, lleva un marcador de serie en la cabecera. En la plana, la cartela amarilla explica los bocetos y ofrece «¡Adelantarlo!». En cada carta, hasta siete tipos de sorpresa impresa; en el pie, un enlace de respaldo.

**Excepciones explícitas:** el embed de Spotify (y el código escaneable) es contenido raster de terceros con esquinas redondeadas propias, enmarcado con tinta recta para que no rompa la página. En pantallas estrechas o apaisadas bajas, el bocadillo de reglas del reto deja el óvalo irregular y pasa a un rectángulo de esquinas muy redondeadas (30–38px), solo donde el texto largo no cabe en el óvalo.

**Key Characteristics:**
- Papel periódico con grano como único fondo; nada de blanco puro.
- Cuatro estados de viñeta que son fases de imprenta: boceto, entintada, hoy, leída.
- Color solo en planchas de proceso, planas o en trama de puntos a 45°, multiplicadas.
- Fuera de registro como firma: capas de color desplazadas unos píxeles de la tinta.
- Bordes de tinta temblorosos, esquinas rectas, ni un radio.
- Rotulación de pincel (Knewave) para gritar; letra de bocadillo (Patrick Hand) para hablar.

## Colors

Un papel cálido, una tinta casi negra y tres planchas de proceso; todo lo demás es mezcla de esas planchas o lápiz que la imprenta no reproduce.

### Primary
- **Rojo de plancha** (`rojo`): la plancha magenta del proceso, rojiza como en el papel barato. Sombra fuera de registro de los rótulos (mancheta, título del reto, título de la carta), estado urgente del cronómetro, caret de texto.
- **Rojo para letra** (`rojo-tinta`): el mismo rojo apretado para texto pequeño sobre papel (5:1). La fecha cuando no hay hora verificada, el tiempo del reto dentro del bocadillo.

### Secondary
- **Cian de plancha** (`cian`): segunda plancha. Segunda sombra fuera de registro de la mancheta y del foco, `accent-color` nativo, plano y trama de las viñetas leídas.
- **Amarillo de plancha** (`amarillo`): tercera plancha y el único color de superficie activa. Relleno del botón estallido, fondo de cartelas de narración y de la posdata, selección de texto, trama del vistazo al pasar por una viñeta entintada.

### Tertiary
- **Naranja de sobreimpresión** (`naranja`): amarillo con trama roja. Estado hover del botón estallido y planos de viñetas leídas.
- **Verde de sobreimpresión** (`verde`): amarillo con trama cian. Solo en planos y dibujos de viñetas leídas.
- **Azul noche** (`azul-noche`): cian con trama negra. Planos nocturnos y el pulgar de la barra de desplazamiento al pasar.

### Neutral
- **Papel periódico** (`papel`): el fondo de todo, siempre con `--grano` (y `--mancha` en la plana). También el papel de la lámina del reto y de la carta.
- **Papel claro** (`papel-claro`): superficie levantada sobre el papel: botón cartela, bocadillos, barra del cronómetro.
- **Papel hondo** (`papel-hondo`): el carril de la barra de desplazamiento.
- **Tinta de pincel** (`tinta`): texto, marcos, filetes, estallidos, anillo de foco.
- **Tinta gastada** (`tinta-suave`): texto secundario (7:1 sobre papel): pie de plana, botones desactivados.
- **Lápiz azul no reproducible** (`boceto`): marcos y dibujos de las viñetas en boceto, líneas de construcción, cronómetro en reposo.
- **Lápiz apretado** (`lapiz`): contorno de los numerales en boceto (3.2:1), repaso del marco al pasar o al señalar, bordes desactivados.

### Named Rules
**La Regla de las Tres Planchas.** El color de la página es cian, amarillo y rojo de proceso, y sus sobreimpresiones (`naranja`, `verde`, `azul-noche`). No entra ningún matiz que la rotativa no pudiera imprimir con esas planchas y la negra.

**La Regla del Lápiz que no se Imprime.** El azul `boceto` es materia de lo que todavía no existe. Nunca se usa para algo activo ni para algo ya impreso; cuando un boceto necesita leerse con más fuerza, se repasa en `lapiz`, no en tinta.

**La Regla del Rojo Apretado.** Texto rojo de cuerpo pequeño va en `rojo-tinta`; el `rojo` de plancha queda para planos, sombras de registro y rótulos grandes.

## Typography

**Display Font:** Knewave (con Segoe Print, cursive)
**Body Font:** Patrick Hand (con Segoe Print, Bradley Hand, cursive)
**Label Font:** Patrick Hand SC (versalitas de la misma mano)

**Character:** Knewave es rotulación de pincel, gorda e inclinada: grita la mancheta, los numerales y las onomatopeyas. Patrick Hand es la letra a mano del rotulista de bocadillos: habla, cuenta y firma las cartas. Las versalitas de Patrick Hand hacen de rótulo pequeño de periódico (línea de fecha, botones cartela, pie). Las tres se sirven desde `public/fuentes/`.

### Hierarchy
- **Display** (Knewave 400, a lo ancho de la plana, 1): la mancheta «Calendario de Adviento para Daniela», compuesta en SVG con capas roja y cian fuera de registro; en móvil, versión estrecha en dos líneas. También los numerales de viñeta (43cqh, -0.02em, con halo de papel) y las onomatopeyas (clamp 3rem a 5.5rem, giradas -5°).
- **Headline** (Knewave 400, clamp 2.25rem a 3.5rem, 1.05): título de la carta, con sombra roja fuera de registro.
- **Title** (Knewave 400, 2rem, 1.05): título del reto, texto del botón estallido, avisos del reto, firma de la carta.
- **Body** (Patrick Hand 400, 1.25rem, 1.5): texto corriente, cartelas, instrucciones. En la carta sube a clamp 1.3rem a 1.5rem con interlineado 1.62 y medida de 36em.
- **Label** (Patrick Hand SC 400, 1.0625rem, 0.02 a 0.04em): línea de fecha, botones cartela, etiqueta del reto, pie de plana.

La escala `--t-1` a `--t-7` (0.9375, 1.0625, 1.25, 1.5, 2, 2.75, 3.75 rem) es la única fuente de tamaños fijos; los numerales y estallidos se miden en unidades de contenedor.

### Named Rules
**La Regla del Pincel que Grita.** Knewave solo para lo que se gritaría en una historieta: mancheta, numerales, títulos, onomatopeyas, el botón principal. Nunca para párrafos ni etiquetas.

**La Regla de la Sombra de Registro.** Un rótulo Knewave sobre papel lleva su sombra de color desplazada (`0.05em 0.045em 0 rojo` o rojo más cian en la mancheta), nunca una sombra difusa.

## Layout

La plana es una página de periódico de hasta 1680px, centrada, con margen `--margen-plana` (clamp 0.75rem a 2rem). Arriba, la mancheta a todo el ancho; debajo, la línea de fecha entre filetes dobles (grueso de 3px más fino de 1.25px) con número de edición a la izquierda, fecha de Bogotá al centro y cartas leídas a la derecha.

Las 24 viñetas son una sola lista en orden de lectura sobre una rejilla de 60 columnas; cada celda declara su ancho en móvil, tableta y escritorio (`--sp-m`, `--sp-t`, `--sp-d`), así que las tiras se componen con anchos variados y nunca en cuadrícula de puertas iguales. Escritorio (≥1100px): cuatro tiras, alto clamp 8.5rem a 11.75rem. Tableta (≥600px): alto clamp 9rem a 11rem. Móvil (<600px): dos por fila con viñetas dobles a todo el ancho, alto 9.25rem, calles de 0.625rem. La calle entre viñetas es `--canal` y entre tiras `--canal-tira`.

Bajo 900px la línea de fecha se reordena en dos filas y aparece el bocadillo «¡HOY!» como atajo («pasa a la viñeta N»), al estilo del salto de página de periódico.

El reto es un diálogo de hasta 46rem; la carta, una viñeta a toda plana de hasta 62rem con banda de arte arriba y texto de 41rem. En móvil (<700px) la carta ocupa la pantalla con un margen de 0.5rem.

El espaciado sigue un único ritmo de 4px (`e-1` a `e-8`).

## Elevation & Depth

Plano. La profundidad no viene de sombras sino de la imprenta: capas de tinta superpuestas en `mix-blend-mode: multiply`, planchas desplazadas fuera de registro, el halo de papel alrededor de los numerales (`-webkit-text-stroke` en `papel` pintado bajo el relleno) y el grano del papel encima del color. Los modales se separan del fondo con una trama de pantalla (puntos de tinta al 55% en malla de 6px) sobre un velo de papel, no con desenfoque.

### Shadow Vocabulary
- **Registro de rótulo** (`text-shadow: 0.05em 0.045em 0 var(--rojo)`): títulos Knewave sobre papel.
- **Registro de onomatopeya** (`text-shadow: 0.05em 0.05em 0 var(--tinta)`): onomatopeyas en color con su negra desplazada.
- **Foco que salta** (`filter: drop-shadow(5px 5px 0 var(--tinta)) drop-shadow(-3px -3px 0 var(--cian))`): foco del botón estallido y del bocadillo atajo; la pieza se gira y crece y deja tinta y cian fuera de registro detrás.
- **Marco del lienzo** (`box-shadow: 0 0 0 4px var(--tinta)`): borde de tinta sin desenfoque del lienzo del reto, que no ocupa caja.

### Named Rules
**La Regla del Fuera de Registro.** Toda "sombra" es una plancha mal registrada: sólida, sin desenfoque, en un color de proceso o en tinta. Una sombra difusa no existe en este mundo.

## Shapes

Esquinas rectas siempre (`--radio: 0`) en piezas del sistema. Las curvas de historieta son el óvalo irregular de los bocadillos (`46% 54% 50% 50% / 56% 50% 50% 44%`) con rabillo, el estallido de puntas y los rayos de acción. **Excepción:** bajo `max-width: 30rem` (y en apaisado bajo), el bocadillo de reglas del reto usa `border-radius` grande (30–38px) para dar sitio a reglas largas. Otra excepción aceptada: esquinas redondeadas del iframe de Spotify, neutralizadas visualmente con marco de tinta recto. Los bordes del sistema son trazos de pincel en tres grosores (`--trazo-fino` 1.5px, `--trazo-medio` 2.5px, `--trazo-grueso` 4px), temblados con `#pulso-1` a `#pulso-4`. Los bocetos llevan marco de lápiz azul dibujado a mano, con repasos, sin filtro.

## Components

### Buttons
Dos tipos, ninguno genérico.
- **Estallido** (acción principal: «¡Empezar!», «Otro reto»): rótulo Knewave sobre un estallido SVG amarillo con contorno de tinta de 3px, mínimo 11.5rem por 4.75rem. Hover: el estallido gira -2°, crece al 103% y se vuelve `naranja`. Pulsado: baja 2px. Foco: ver «Foco que salta». Desactivado: estallido en `papel-claro` con contorno `lapiz`.
- **Cartela** (todo lo demás: «Ahora no», «Abandonar», «Volver a la plana»): caja de `papel-claro` con borde de tinta medio temblado, versalitas, mínimo 3rem de alto. Hover: trama amarilla sobre el papel. Pulsado: amarillo pleno. Desactivado: borde `lapiz` discontinuo. Variante chica de 2.75rem.
- Foco general: anillo de tinta de 4px separado 3px con margen de papel, legible sobre papel y sobre color.

### Cartelas de narración
Caja amarilla con borde de tinta temblado: la voz del narrador. Explica una viñeta en boceto («todavía no»), lleva la posdata de la carta y la etiqueta del tipo de reto (girada -2°).

### Bocadillos
Óvalo de `papel-claro` con contorno de 3px y rabillo que tapa el contorno donde nace. Contiene las reglas del reto antes de empezar; el «¡HOY!» de la viñeta de hoy y del atajo es el mismo bocadillo en SVG.

### La viñeta (componente firma)
Botón a tamaño de su celda, con consultas de contenedor que recomponen estallido, bocadillo, numeral y dibujo según la proporción (estrecha, media ≥5/4, ancha ≥19/10; escena panorámica ≥9/5).
- **Boceto:** marco y dibujo a lápiz azul, numeral relleno de boceto al 38% con contorno `lapiz`, líneas de construcción. Hover o señalada: el marco se repasa en `lapiz`.
- **Entintada:** marco de tinta de 4px temblado, dibujo en negro sobre papel. Hover: vistazo de trama amarilla.
- **Hoy:** rayos de acción, estallido negro con el numeral en papel y bocadillo «¡HOY!». Hover: el estallido gira -5° y crece. Es la acción principal de la plana.
- **Leída:** planchas de fondo (plano o trama) desplazadas entre 0.5 y 1.5px, color del dibujo desplazado 2px de su negra, grano encima. Hover: todo cae en registro.

### Impresión de la viñeta (movimiento firma)
Al superar el reto, el estallido se retira (200ms, ease-in) y entran las planchas amarilla, roja y cian, cada una desde 12 a 22px fuera de sitio, en 520ms con salida exponencial `cubic-bezier(0.16, 1, 0.3, 1)` y 280ms entre pasadas, hasta asentarse en registro. Con movimiento reducido, cada plancha solo aparece por fundido.

### El reto
Diálogo con lámina de papel granulado y marco de tinta temblado; entra estampando (220ms, desde 10px abajo y 98.5% de escala). Fases visibles: `ruleta` → `antesala` → `curso` → `aviso` o `exito` (celda única `cuerpo`). Rótulo con numeral Knewave grande, título con sombra roja y etiqueta cartela; en series de adelanto el título dice «Adelantar el día N». Cronómetro: cifra Knewave tabular y barra de `papel-claro` que se vacía de tinta; en reposo, lápiz azul; urgente, rojo. Lienzo 4:3 con marco de tinta. Los avisos y el éxito son onomatopeyas que estampan como un sello (420ms, desde 135% de escala, sin rebote). La antesala usa el mismo bocadillo óvalo de reglas (variante de esquinas redondeadas en estrecho; ver arriba).

### Ruleta y marcador de serie
- **Ruleta (fase inicial):** rueda SVG de siete gajos (≈51,4° cada uno, uno por tipo de reto; radio 100, marco de tinta con `#pulso-2`); orden fijo: Matemáticas (`amarillo`), Cultura (`naranja`), Memoria (`cian`), Estrellas (`rojo`), La tira (`verde`), Parejas (`azul-noche`), Puntos (trama de tinta a 45° sobre `amarillo`: ya no quedan planchas sin usar, así que el séptimo gajo es una trama, no un color nuevo). Aguja negra con sombra roja fuera de registro; al cruzar clavijas se inclina 13° unos 130ms. En reposo apunta al centro de un gajo, no a una frontera. Toca la rueda o «Girar»: primero se sortea el reto en código, luego la animación solo exhibe ese gajo (≈3800ms y 4 vueltas; en ronda 2+ de una serie, ≈2200ms y 2 vueltas). Easing de giro `1 - (1-t)^3.4`; tocar durante el giro acorta el resto a 400ms. Al parar, el gajo elegido sube al frente, estampa su rótulo Knewave (`ruleta-gajo-salta`, escala 1.04 al 50%, 220ms) y los demás gajos pasan a relleno `papel` y trazo `boceto`, rotulado en `lapiz` — nunca quedan en plancha de color. El resultado sale en Knewave con color del tipo y trazo de tinta (`sello`, `--d-lenta`).
- **Layout ruleta:** columna centrada; rueda `min(19rem, 72vw, calc(100dvh - 23rem))` con `min-width: 11rem`. Apaisado bajo: fila rueda + textos. Rotulitos del aro en Patrick Hand SC, 12px (11px &lt;30rem).
- **Marcador de serie:** solo si `rondas > 1` (adelanto). Versalitas «Reto X de Y» o, si se perdió, «Llegaste al reto X de Y» con clase `reto__serie--perdida` que devuelve las casillas ganadas a lápiz. Casillas 2rem×1.5rem tembladas (`#pulso-2`): pendiente (borde `boceto`, número `lapiz`), actual (`papel-claro`, trazo grueso), ganada (fondo `amarillo`, sombra sólida `2px 1.5px 0 rojo`, sello de visto SVG). Al ganar una ronda, la casilla correspondiente lleva `reto__serie-casilla--imprime` (`sello`). Factor de tiempo de la serie escala el cronómetro (mínimo 5s). Pierder o abandonar en serie reinicia en ronda 1 y hace girar de nuevo.

### Cartela de boceto en la plana
Cartela amarilla flotante (`z-index: 30`) junto a la viñeta señalada: marco de tinta medio temblado, texto Patrick Hand a `--t-3`, `max-width: min(21rem, calc(100vw - 2×margen))`. Línea de plazo en versalitas; oferta opcional separada por filete discontinuo (p. ej. «Gana **N** retos» con destaque Knewave rojo). Sin acción, se cierra a los 5,2s, con Escape, clic fuera o al redimensionar; con acción interactiva (`cartela--activa`) no caduca y recibe eventos — típicamente el estallido «¡Adelantarlo!» (más chico que el del diálogo: 8,75rem×3,25rem). Entrada 200ms desde 6px abajo (120ms fundido si movimiento reducido). La viñeta anfitriona lleva `data-senalada` y repaso de marco en `lapiz`.

### Sorpresas de la carta
Bloque `section.sorpresa.sorpresa--{tipo}` entre cuerpo y despedida; rótulo amarillo versalita girado -2°, mismo marco temblado que las cartelas narrativas. Siete variantes:
- **cancion:** iframe Spotify (152px alto ≤600px, 352px en escritorio) dentro de marco de tinta gruesa; enlace externo; figura con imagen SVG escaneable de Spotify sobre `papel` (sin `#pulso` en las barras).
- **vale** (cupón): recorte de periódico con contorno discontinuo, título Knewave; canje en dos toques (confirmación 3s) y sello rojo rotado al canjear.
- **lista:** ítems numerados con tapa de tinta («¡Toca!»); cuenta `aria-live` «N de total».
- **rasca:** mensaje bajo capa de lienzo amarillo trama roja Knewave «¡RASCA AQUÍ!»; rasca horizontal o tras 120ms; &gt;50% revelado o botón «Destapar»; progreso en almacenamiento local.
- **cita:** boleto con cabeza cian «Admite a dos» y datos en lista; mapa.
- **pista:** acertijo y ayuda opcional bajo «Dame una ayudita».
- **pregunta:** textarea con borrador en `sessionStorage` del día y enlace WhatsApp deshabilitado hasta que haya texto.

### Pantalla de la clave
Cubre la plana (`z-index: 100`, `data-acceso` en `html`) hasta validar la respuesta una vez por dispositivo. Hoja centrada hasta 28rem: filete doble de mancheta, rótulo Knewave con sombras roja y cian, sello «SOLO PARA DANIELA» rojo inclinado -11° con trama roja. Bocadillo de pregunta con rabillo SVG; campo y «¡Entrar!» estallido. Error: onomatopeya «¡NOP!»; acierto: «¡SÍ!» que estampa y la hoja sale hacia arriba (220ms) o funde si movimiento reducido. Con teclado virtual, la pantalla sube (`acceso--teclado`). Esquina con trama cian tenue.

### Cierre por obras
Pantalla fija `z-index: 1000` por encima de clave y plana (`data-bloqueo="activo"`); inerte el contenido debajo. Hoja hasta 36rem con título Knewave bicromático, cuenta atrás en cajas de tinta tabular con sombra roja sólida; si no hay hora de red verificada, aviso de conexión y reintento. Al llegar a cero con hora fiable se abre; si el reloj local iba adelantado, vuelve a cerrar. Mensaje en bocadillo, botón «¡Está bien!» que recuerda aceptación en `localStorage`; onomatopeya «¡Y no haga esa cara!» con sello. Salida de toda la pantalla hacia arriba (`bloqueo-se-va`, `--d-lenta`). Inactivo en desarrollo salvo `?bloqueo=1`.

### Respaldo de progreso
Cartela en el pie (`respaldo--cartela`, marco temblado): botón cartela chico «Guardar mi progreso». Comparte o copia URL con hash `#respaldo=…`; si falla, campo de texto seleccionable. Aviso bajo el botón con sello «OK» al copiar. Al abrir enlace válido: banner amarillo pegajoso bajo la clave (`respaldo-tope`, `z-index: 40`, sombra 4px tinta), texto + «¡CRAC!» si error, cierre a 6s, entrada desde -8px (420ms). No se muestra con `data-acceso='cerrado'`.

### La carta
Viñeta a toda plana: banda de arte con la escena del día impresa en grande, cortada por el marco; texto en medida de lectura con título Knewave, saludo, cuerpo, despedida y firma Knewave girada -2°, posdata en cartela amarilla.

## Do's and Don'ts

### Do:
- **Do** poner cada superficie sobre `papel` con `--grano`; el papel claro solo para lo que se levanta (botón cartela, bocadillo).
- **Do** dibujar todo borde como tinta (`trazo-fino`, `trazo-medio` o `trazo-grueso`) temblada con un filtro `#pulso-N`, con esquinas rectas.
- **Do** expresar el color como planchas de proceso en `mix-blend-mode: multiply`, planas o en trama de 8px a 45°, desplazadas unos píxeles de la tinta.
- **Do** dar a cada rótulo Knewave su sombra de registro sólida en rojo (y cian en la mancheta).
- **Do** mover las cosas como una prensa: deslizar y asentar con `cubic-bezier(0.16, 1, 0.3, 1)` en 120, 220 o 420ms; ofrecer fundido con movimiento reducido.
- **Do** usar el estallido amarillo para la única acción principal de cada pantalla y la cartela para las demás.
- **Do** decidir el reto antes de animar la ruleta: el giro solo muestra el resultado ya sorteado.
- **Do** enmarcar embeds de terceros (Spotify) con tinta recta aunque el contenido traiga esquinas redondeadas propias.

### Don't:
- **Don't** componer los días como una cuadrícula de 24 puertas iguales y numeradas; las viñetas varían de ancho y van en tiras.
- **Don't** usar colores fuera de las tres planchas, sus sobreimpresiones, la tinta y el papel.
- **Don't** usar sombras difusas, desenfoques, degradados suaves o esquinas redondeadas.
- **Don't** usar el azul `boceto` para algo activo o ya impreso.
- **Don't** hacer rebotar nada: sin overshoot ni muelles; el papel no rebota.
- **Don't** usar imágenes rasterizadas para los dibujos del calendario; todo se dibuja en SVG o en lienzo con la caja de tinta (salvo el embed y el código de Spotify en sorpresas tipo canción).
- **Don't** dejar gajos no elegidos en color de plancha tras un giro: vuelven a lápiz y papel, nunca a tonos pastel ni planchas activas.
- **Don't** tratar el bocadillo redondeado del reto en móvil como invitación a redondear el resto del sistema: es una excepción de lectura, no el radio por defecto.
