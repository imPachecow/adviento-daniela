# Pruebas de regresión

Un solo comando antes de cada publicación:

```bash
npm run prueba
```

Compila el sitio (`astro build`), abre Chrome sin ventana y recorre los flujos que no pueden romperse. Al final imprime una tabla **PASA / FALLA / OMITIDA**. Si algo falla, el comando termina con código 1 y dice **«NO PUBLIQUES»**.

## Qué comprueba

Todas corren en un perfil de incógnito nuevo (sin `localStorage` previo) con pantalla de móvil de 390×844 y táctil. La 2 corre también en escritorio, a 1280×800. **Cualquier prueba falla si la página lanza un error o una promesa rechazada sin capturar.**

| # | Prueba | Dónde |
|---|---|---|
| 1 | Un progreso guardado con el formato antiguo (sin `sorpresas`) se lee igual: 1–2 leídas, 3 «hoy», y se crea la copia `…:v1:copia`. | desarrollo |
| 2 | Cinco giros de la ruleta: el gajo bajo la aguja (calculado con el ángulo de `.ruleta__gira`) es el elegido y el anunciado. Luego gana el reto y se abre la carta 3. | desarrollo |
| 3 | Adelantar el día 4 el 3 de diciembre: marcador «Reto 1 de 2», dos victorias, «¡ADELANTADO!» y día 4 leído. Otra serie abandonada en el reto 2: «Llegaste al reto 2 de 2», «La serie empieza de nuevo» y vuelta a «Reto 1 de 2». | desarrollo |
| 4 | El 3 de diciembre, un día por escribir (o, si ya no queda ninguno, el 6) ofrece «¡Adelantarlo!»; los retenidos (ahora ninguno) no. | desarrollo |
| 5 | Un enlace `#respaldo=…` abierto en un navegador limpio restaura los días, se quita de la barra y muestra el aviso. | desarrollo |
| 6 | Antes del fin del cierre por obras: la pantalla tapa todo, la cuenta atrás cuadra, y adelantar `Date.now()` no la abre. Después: fecha equivocada rechazada, `dd/mm` aceptada, y al recargar entra directo. La fila dice qué rama corrió. | `dist/` |
| 7 | En producción no existen `__ganarReto`, `__pasarMedianoche`, `__abrirDia24ConResumen` ni `__evolucionar` (ni en la ventana ni en ningún archivo de `dist/`), y `?carta=` / `?abrir=` no hacen nada. | `dist/` |
| 8 | Día retenido (se omite si `DIAS_RETENIDOS` está vacía; la última vez, el 21): el 21 de diciembre está «hoy», pero al tocarlo sale la cartela «se está dibujando» y no se abre el reto; el 19 no ofrece «¡Adelantarlo!» aunque se quite `data-por-escribir`; `?abrir=21` y `?adelantar=21` no abren nada. | desarrollo |
| 9 | El 24 lleva candado y nunca ofrece «¡Adelantarlo!»; tocarlo abre el diálogo de la contraseña, una equivocada muestra «¡NOP!» y no lo abre, y el resumen correcto (vía `__abrirDia24ConResumen`, sin la contraseña en el repositorio) lo imprime y abre la carta. `?abrir=24` y `?adelantar=24` piden la contraseña en vez de abrir el reto. | desarrollo |
| 10 | Recorre un flujo secreto descrito en `SECRETOS.md` (guía local, fuera del repositorio). No escribe en claro nada de lo que protege: lo deduce de los resúmenes publicados. | desarrollo |
| 11 | Un regalo secreto (`src/data/secretos.ts`) se abre como carta con su secuencia, queda guardado y no se guarda como imagen. | desarrollo |
| 12 | La carta del día 9 abre su acertijo con la guardia puesta: sin «Guardar como imagen», copiar no lleva el acertijo, perder el foco lo tapa y «Volver a mirarlo» lo destapa; al cerrar la carta, la guardia se quita. | desarrollo |
| 13 | La luna y la cápsula: la luna sale a las 00:20 (`&hora=`) y no a mediodía, y romper la viñeta 29 a golpes saca la cápsula a la cabecera, queda guardada y abre su modal con el críptico. | desarrollo |
| 14 | Los secretos de Navidad (guía local `SECRETOS.md`): cada uno se encuentra con su gesto, pasa su cinemática, abre su carta con la sorpresa y queda guardado. **14a** con el dedo en móvil y **14b** con el ratón en escritorio. Toma las constantes de `src/data/secretos.ts`. | desarrollo |
| 15 | Los gestos de Navidad no estorban: un toque rápido abre la viñeta como siempre (sin sacar nada) y deslizar el dedo sobre esas viñetas desplaza la página. | desarrollo |

La prueba 6 no escribe la clave en el repositorio, porque el repositorio es público: la deduce del resumen SHA-256 publicado en `dist/index.html`.

## Servidores que usa

- **Desarrollo** (pruebas 1–5 y 8–15, que necesitan `?hoy=…` y `__ganarReto`): usa el `astro dev` que Astro tiene registrado en `.astro/dev.json`. Si no hay ninguno, arranca uno en el puerto 4325 y lo cierra al terminar. Se puede forzar otra dirección con `PRUEBA_DEV=http://127.0.0.1:4321/adviento-daniela/`.
- **Producción** (pruebas 6–7): Astro admite un solo `astro preview` por proyecto. Si ya hay uno (`.astro/preview.json`), lo reutiliza, porque relee `dist/` en cada petición. Si no, arranca uno en el puerto 4347 y lo cierra al terminar.
- **Chrome**: `C:/Program Files/Google/Chrome/Application/chrome.exe`. Para otra ruta, usa `CHROME_PATH=...`.
- **Astro**: se lanza `node_modules/astro/bin/astro.mjs` con el Node del sistema. Si ese Node es más viejo de lo que pide Astro, indica otro lanzador del CLI con `PRUEBA_ASTRO=...`.

## Si algo falla

- Cada fila FALLA explica qué se esperaba y en qué estado quedó la página (fase del reto, marcador, URL).
- Si alguien está editando `src/` mientras corren las pruebas, Vite puede recargar la página a medias y producir un fallo que no es real. Vuelve a correrlas con el código quieto.
- **OMITIDA** no bloquea la publicación. Sale cuando no hay hora de red (prueba 6) o cuando faltaba menos de un minuto para el fin del cierre.
- Tarda unos 2 minutos. La ruleta gira a velocidad real: unos 5 s por giro.
