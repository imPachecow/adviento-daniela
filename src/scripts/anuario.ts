/**
 * Anuario imprimible: portada con sumario, una plana por carta ya abierta y colofón.
 * Las cartas se descifran al vuelo desde #cartas-selladas y solo entran los días ya
 * abiertos (el 24, solo si ya se abrió con su contraseña). Todo el texto del autor
 * entra con textContent o append de cadenas, nunca como HTML.
 *
 * La vista previa vive en el diálogo; una copia idéntica, fuera de la capa superior y
 * en el flujo del documento, es la que sale al imprimir: un diálogo modal no pasa de
 * página en todos los navegadores (Safari en el iPhone).
 */
import { ROTULO_FIN_DE_ANO } from './navidad/cartas/comun';
import qrcode from 'qrcode-generator';
import { abrir as abrirSellada, type CartaLista, type SorpresaLista } from '../lib/cifrado';
import { estadoSorpresa, leerProgreso, tieneHito } from '../lib/progreso';
import { sonar } from './sonido';

type De<T extends SorpresaLista['tipo']> = Extract<SorpresaLista, { tipo: T }>;

const TOTAL = 24;
const TEXTO_SIN_CARTAS =
  'Todavía no tienes cartas abiertas; cuando abras alguna, podrás imprimir tu anuario.';
const TEXTO_CON_CARTAS = 'Imprimir mi anuario';
/** Título de la pestaña mientras el anuario está abierto: es el nombre que el navegador propone al guardar el PDF. */
const TITULO_PDF = 'Anuario 2026 · Calendario de Adviento para Daniela';

const QUE_SUENA: Record<De<'cancion'>['clase'], string> = {
  track: 'Una canción para ti',
  album: 'Un álbum para ti',
  playlist: 'Una playlist para ti',
  episode: 'Un episodio para ti',
};

const SVG = 'http://www.w3.org/2000/svg';
const TRAZO_FLECHA = 'M61 12H5M5 12 19 3M5 12l14 9';
const TRAZO_TIJERAS = 'M6 3.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9zM6 15.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9zM10 11l23 10M10 17 33 7';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  nodo.append(...hijos);
  return nodo;
}

/** Un dibujito de rotulista a pincel (flecha, tijeras): solo trazo, sin texto. */
function trazo(clase: string, caja: string, d: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', clase);
  svg.setAttribute('viewBox', caja);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const camino = document.createElementNS(SVG, 'path');
  camino.setAttribute('d', d);
  svg.append(camino);
  return svg;
}

function leerBloques(): Record<string, string> {
  const nodo = document.getElementById('cartas-selladas');
  try {
    const datos: unknown = JSON.parse(nodo?.textContent ?? '{}');
    return typeof datos === 'object' && datos !== null ? (datos as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function diasAbiertosOrdenados(): number[] {
  const dias = new Set(leerProgreso().abiertos);
  if (import.meta.env.DEV) {
    for (const parte of new URLSearchParams(location.search).get('leidas')?.split(',') ?? []) {
      const [a, b] = parte.split('-').map((x) => Number(x.trim()));
      if (!Number.isInteger(a)) continue;
      const fin = Number.isInteger(b) ? b! : a!;
      for (let n = Math.max(1, a!); n <= Math.min(TOTAL, fin); n++) dias.add(n);
    }
  }
  return [...dias].sort((a, b) => a - b);
}

function abrirDia(bloques: Record<string, string>, dia: number): CartaLista | null {
  const bloque = bloques[String(dia)];
  return bloque ? abrirSellada(bloque, dia) : null;
}

/** La lámina de la viñeta del día, ya leída y con su marco de tinta, como en la plana. */
function clonarArte(dia: number, clase: string): HTMLElement | null {
  const vineta = document.querySelector<HTMLElement>(`button.vineta[data-dia="${dia}"]`);
  const lamina = vineta?.querySelector('.vineta__lamina');
  if (!vineta || !lamina) return null;
  const copia = lamina.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
  copia
    .querySelectorAll('.vineta__lapiz, .vineta__vistazo, .vineta__rayos, .vineta__estallido, .vineta__bocadillo')
    .forEach((n) => n.remove());
  const arte = el('div', clase, copia, el('span', 'vineta__marco'));
  arte.dataset.estado = 'leida';
  arte.setAttribute('aria-hidden', 'true');
  const estilo = vineta.getAttribute('style');
  if (estilo) arte.setAttribute('style', estilo);
  return arte;
}

/** Línea de fecha de periódico entre filetes dobles. */
const filete = (texto: string): HTMLElement => el('p', 'anuario__filete', texto);
const rotulo = (texto: string): HTMLElement => el('p', 'sorpresa__rotulo', texto);

/** El código de la canción, a tinta y en vector. Solo geometría: ningún texto entra como HTML. */
function codigoQR(url: string): HTMLElement {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const caja = el('span', 'anuario__qr-codigo');
  caja.innerHTML = qr.createSvgTag({ cellSize: 1, margin: 4, scalable: true });
  return caja;
}

/** La sorpresa impresa, con las piezas de la carta (sorpresas.css) pero sin nada que tocar. */
function sorpresaImpresa(s: SorpresaLista, dia: number): HTMLElement {
  const partes = ((): HTMLElement[] => {
    switch (s.tipo) {
      case 'cancion': {
        const url = `https://open.spotify.com/${s.clase}/${s.id}`;
        const enlace = el(
          'a',
          'anuario__qr',
          codigoQR(url),
          el('span', 'anuario__qr-texto', trazo('anuario__flecha', '0 0 64 24', TRAZO_FLECHA), 'Escanéame para escucharla'),
        );
        enlace.href = url;
        enlace.target = '_blank';
        enlace.rel = 'noopener noreferrer';
        return [rotulo(QUE_SUENA[s.clase]), enlace];
      }
      case 'vale': {
        const recorte = el(
          'div',
          'vale',
          trazo('anuario__tijeras', '0 0 36 28', TRAZO_TIJERAS),
          el('p', 'vale__rotulo', 'Cupón'),
          el('h4', 'vale__titulo', s.titulo),
        );
        if (s.detalle) recorte.append(el('p', 'vale__detalle', s.detalle));
        const canjeado = estadoSorpresa(dia).canjeado;
        if (canjeado !== undefined) {
          recorte.append(el('p', 'vale__sello', el('span', '', '¡Canjeado!'), el('span', 'vale__fecha', canjeado)));
        }
        return [rotulo('Recórtalo y canjéalo'), recorte];
      }
      case 'lista': {
        const items = s.elementos.map((texto, i) =>
          el('li', 'lista__item', el('span', 'lista__numero', String(i + 1)), el('span', 'lista__texto', texto)),
        );
        return [
          rotulo('Una lista para ti'),
          ...(s.titulo ? [el('h4', 'sorpresa__titulo', s.titulo)] : []),
          el('ol', 'lista', ...items),
        ];
      }
      case 'cita': {
        const datos = (
          [
            ['Plan', s.plan],
            ['Cuándo', s.cuando],
            ['Dónde', s.donde],
          ] as const
        ).map(([nombre, valor]) => el('div', 'boleto__dato', el('dt', '', nombre), el('dd', '', valor)));
        return [rotulo('Tienes una cita'), el('div', 'boleto', el('p', 'boleto__cabeza', 'Admite a dos'), el('dl', 'boleto__datos', ...datos))];
      }
      case 'pista':
      case 'criptico':
        // Los acertijos solo se leen en la carta, con la guardia puesta: no se imprimen.
        return [rotulo(s.tipo === 'pista' ? 'Una pista' : 'Un acertijo'), el('p', 'pista__acertijo', 'Este acertijo solo se lee en la carta.')];
      case 'pregunta':
        return [rotulo('Una pregunta para los dos'), el('p', 'pregunta__texto', s.pregunta)];
      // Los regalos secretos no entran en el anuario (solo los días abiertos).
      case 'deseos':
      case 'cuenta':
      case 'nana':
      case 'estrella':
      case 'bola-nieve':
      case 'postal-luces':
      case 'muerdago':
      case 'trineo':
      case 'caja-musica':
      case 'esfera':
      case 'media':
      case 'chocolate':
        return [rotulo('Un regalo secreto')];
      // La edición extraordinaria se vive en la carta (3D, animaciones): aquí queda su rótulo.
      case 'ramo':
      case 'pastel':
      case 'inocentada':
      case 'meses':
      case 'metas':
      case 'uvas':
        return [rotulo(ROTULO_FIN_DE_ANO[s.tipo])];
      case 'rasca':
        // Sin rascar, el mensaje no se imprime: sale la capa, como en la postal.
        return [
          rotulo('Rasca y gana'),
          estadoSorpresa(dia).rascado
            ? el('div', 'rasca', el('p', 'rasca__mensaje', s.mensaje))
            : el('p', 'anuario__rasca-capa', '¡Rasca aquí!'),
        ];
    }
  })();
  return el('section', `sorpresa sorpresa--${s.tipo} carta__sorpresa`, ...partes);
}

function paginaCarta(carta: CartaLista): HTMLElement {
  const texto = el(
    'div',
    'carta__texto',
    el('h3', 'carta__titulo', carta.titulo),
    el('p', 'carta__saludo', carta.saludo),
    el('div', 'carta__cuerpo', ...carta.parrafos.map((parrafo) => el('p', '', parrafo))),
  );
  if (Array.isArray(carta.nueva) && tieneHito('abrazo')) {
    texto.append(el('section', 'carta__nueva', el('p', 'carta__nueva-rotulo', 'Carta nueva'), ...carta.nueva.map((p) => el('p', '', p))));
  }
  if (carta.sorpresa) texto.append(sorpresaImpresa(carta.sorpresa, carta.dia));
  texto.append(el('div', 'anuario__cierre', el('p', 'carta__despedida', carta.despedida), el('p', 'carta__firma', carta.firma)));
  if (carta.posdata) texto.append(el('p', 'carta__posdata', carta.posdata));

  const pagina = el('article', 'anuario__pagina anuario__carta', filete(`Día ${carta.dia} · diciembre de 2026 · Edición privada`));
  const arte = clonarArte(carta.dia, 'carta__arte anuario__panel');
  if (arte) pagina.append(arte);
  pagina.append(texto);
  return pagina;
}

function portada(cartas: CartaLista[]): HTMLElement {
  // La mancheta de la plana, con sus planchas fuera de registro (y su texto para lectores de pantalla).
  const titulo = document.querySelector('.cabecera__titulo');
  const mancheta = el('div', 'anuario__mancheta', ...(titulo ? [...titulo.cloneNode(true).childNodes] : ['Calendario de Adviento para Daniela']));

  const n = cartas.length;
  const cuenta = n === TOTAL ? `Las ${TOTAL} cartas, todas abiertas` : `${n} ${n === 1 ? 'carta abierta' : 'cartas abiertas'} de ${TOTAL}`;
  const entradas = cartas.map((c) => {
    const entrada = el('li', 'anuario__entrada');
    const mini = clonarArte(c.dia, 'anuario__mini');
    if (mini) entrada.append(mini);
    entrada.append(el('span', 'anuario__entrada-dia', `Día ${c.dia}`), ' ', el('span', 'anuario__entrada-titulo', c.titulo));
    return entrada;
  });

  return el(
    'section',
    'anuario__pagina anuario__portada',
    mancheta,
    filete('Edición privada · Bello, diciembre de 2026'),
    el('h3', 'anuario__titular', 'Anuario 2026'),
    el('p', 'anuario__cuenta', cuenta),
    el('p', 'sorpresa__rotulo anuario__sumario-rotulo', 'Sumario'),
    el('ol', 'anuario__sumario', ...entradas),
  );
}

function armarDocumento(cartas: CartaLista[]): HTMLElement {
  const colofon = el('footer', 'anuario__colofon', el('p', 'anuario__fin', 'Fin'), filete('Impreso con amor · Bello, diciembre de 2026'));
  return el('div', 'anuario__hoja', portada(cartas), ...cartas.map(paginaCarta), colofon);
}

export function iniciarAnuario(): void {
  const dialogo = document.querySelector<HTMLDialogElement>('[data-anuario]');
  const documento = document.querySelector<HTMLElement>('[data-anuario-documento]');
  const impreso = document.querySelector<HTMLElement>('[data-anuario-impreso]');
  const botonPie = document.querySelector<HTMLButtonElement>('[data-anuario-abrir]');
  const cerrar = document.querySelector<HTMLButtonElement>('[data-anuario-cerrar]');
  const imprimir = document.querySelector<HTMLButtonElement>('[data-anuario-imprimir]');
  const titulo = document.querySelector<HTMLElement>('#anuario-vista-titulo');
  if (!dialogo || !documento || !impreso || !botonPie || !cerrar || !imprimir || !titulo) return;

  const bloques = leerBloques();
  let tituloPagina = document.title;

  function actualizarBotonPie(): void {
    const hay = diasAbiertosOrdenados().some((d) => abrirDia(bloques, d) !== null);
    botonPie!.textContent = hay ? TEXTO_CON_CARTAS : TEXTO_SIN_CARTAS;
    botonPie!.disabled = !hay;
    if (hay) botonPie!.removeAttribute('aria-disabled');
    else botonPie!.setAttribute('aria-disabled', 'true');
  }

  function componer(): boolean {
    const cartas = diasAbiertosOrdenados().flatMap((d) => abrirDia(bloques, d) ?? []);
    if (cartas.length === 0) return false;
    const hoja = armarDocumento(cartas);
    documento!.replaceChildren(hoja);
    impreso!.replaceChildren(hoja.cloneNode(true));
    return true;
  }

  function abrirDialogo(): void {
    if (!componer()) return;
    tituloPagina = document.title;
    document.title = TITULO_PDF;
    dialogo!.showModal();
    dialogo!.scrollTop = 0;
    titulo!.focus({ preventScroll: true });
    sonar('papel');
  }

  async function imprimirAnuario(): Promise<void> {
    // Las letras de pincel tienen que estar cargadas antes de que el navegador componga las hojas.
    await Promise.race([document.fonts.ready, new Promise((listo) => setTimeout(listo, 1500))]);
    window.print();
  }

  actualizarBotonPie();
  // La primera carta se lee en otro diálogo: al cerrarlo, el pie ya puede ofrecer el anuario.
  document.addEventListener('close', actualizarBotonPie, true);
  botonPie.addEventListener('click', () => {
    if (!botonPie.disabled) abrirDialogo();
  });
  cerrar.addEventListener('click', () => dialogo.close());
  imprimir.addEventListener('click', () => void imprimirAnuario());
  dialogo.addEventListener('cancel', (e) => {
    e.preventDefault();
    dialogo.close();
  });
  dialogo.addEventListener('close', () => {
    documento.replaceChildren();
    impreso.replaceChildren();
    document.title = tituloPagina;
    botonPie.focus({ preventScroll: true });
  });
}
