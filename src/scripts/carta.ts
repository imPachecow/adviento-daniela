/**
 * Lector de cartas. Abre (descifra) solo la carta que se acaba de ganar o
 * una ya leída, la pinta con textContent y la despliega desde su viñeta
 * como una viñeta a toda plana.
 */
import { abrir as abrirSellada, type CartaLista } from '../lib/cifrado';
import { estadoSorpresa, leerProgreso, tieneHito } from '../lib/progreso';
import { ahoraVerificado } from '../lib/tiempo';
import { CARTAS_NUEVAS_CUANDO, CARTAS_NUEVAS_DESDE_MS } from '../data/secretos';
import { cuenta } from './regalos';
import { movimientoReducido, tomarAperturaTrasImprimir } from './imprenta';
import { pintarSorpresa } from './sorpresas';
import { vigilarAcertijo, type VigilanciaAcertijo } from './guardia-acertijo';
import { sonar } from './sonido';

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const DESPLIEGUE_MS = 520;

function diasLeidos(dia: number): boolean {
  const dias = new Set(leerProgreso().abiertos);
  if (import.meta.env.DEV) {
    for (const d of new URLSearchParams(location.search).get('leidas')?.split(',') ?? []) {
      const [a, b] = d.split('-').map((x) => Number(x.trim()));
      if (!Number.isInteger(a)) continue;
      const fin = Number.isInteger(b) ? b! : a!;
      for (let n = Math.max(1, a!); n <= Math.min(31, fin); n++) dias.add(n);
    }
  }
  return dias.has(dia);
}

/** Las cartas con acertijo se leen con la guardia puesta. */
function esAcertijo(carta: CartaLista): boolean {
  return carta.sorpresa?.tipo === 'pista' || carta.sorpresa?.tipo === 'criptico';
}

function esReleyendo(dia: number): boolean {
  if (tomarAperturaTrasImprimir(dia)) return false;
  return diasLeidos(dia);
}

function esperar(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function animar(elemento: Element, fotogramas: Keyframe[], opciones: KeyframeEffectOptions): Promise<void> {
  if (typeof elemento.animate !== 'function') return;
  await elemento.animate(fotogramas, opciones).finished.catch(() => undefined);
}

export interface LectorCartas {
  /** Devuelve false si la carta no se pudo abrir. */
  abrir(dia: number, desde: HTMLElement | null): boolean;
  /** Cierra la carta abierta (con su animación) y devuelve el foco. */
  cerrar(): Promise<void>;
  readonly abierta: boolean;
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

export function crearLectorCartas(dialogo: HTMLDialogElement, alCerrar: (dia: number) => void): LectorCartas {
  const bloques = leerBloques();
  const q = <T extends Element>(sel: string): T => dialogo.querySelector<T>(sel)!;
  const plana = q<HTMLElement>('[data-carta-plana]');
  const arte = q<HTMLElement>('[data-carta-arte]');
  const titulo = q<HTMLElement>('[data-carta-titulo]');
  const saludo = q<HTMLElement>('[data-carta-saludo]');
  const cuerpo = q<HTMLElement>('[data-carta-cuerpo]');
  const nueva = q<HTMLElement>('[data-carta-nueva]');
  const sorpresa = q<HTMLElement>('[data-carta-sorpresa]');
  const despedida = q<HTMLElement>('[data-carta-despedida]');
  const firma = q<HTMLElement>('[data-carta-firma]');
  const posdata = q<HTMLElement>('[data-carta-posdata]');
  const volver = q<HTMLButtonElement>('[data-carta-volver]');
  const guardar = q<HTMLButtonElement>('[data-carta-guardar]');
  const guardarTexto = q<HTMLElement>('[data-carta-guardar-texto]');
  const aviso = q<HTMLElement>('[data-carta-aviso]');

  let diaAbierto = 0;
  /** La carta ya descifrada y en pantalla: lo único que puede volverse postal. */
  let cartaAbierta: CartaLista | null = null;
  /** Postal impresa cuyo «compartir» pidió otro toque (el gesto caducó mientras se imprimía). */
  let postalPendiente: { carta: CartaLista; png: Blob } | null = null;
  let origen: HTMLElement | null = null;
  let cerrando = false;
  let genEntintar = 0;
  /** Guardia del acertijo de la carta abierta, si lo tiene. */
  let vigilancia: VigilanciaAcertijo | null = null;

  function restablecerTextoEntintado(): void {
    titulo.style.removeProperty('transform');
    firma.style.removeProperty('clip-path');
    firma.style.removeProperty('opacity');
    sorpresa.style.removeProperty('opacity');
    sorpresa.style.removeProperty('transform');
    for (const p of cuerpo.querySelectorAll('p')) {
      p.classList.remove('carta__parrafo--boceto');
      p.style.removeProperty('color');
      p.style.removeProperty('transform');
    }
  }

  function prepararEntintado(): void {
    restablecerTextoEntintado();
    for (const p of cuerpo.querySelectorAll('p')) p.classList.add('carta__parrafo--boceto');
    if (!sorpresa.hidden) {
      sorpresa.style.opacity = '0';
    }
    firma.style.clipPath = 'inset(0 100% 0 0)';
  }

  async function entintarTexto(releyendo: boolean): Promise<void> {
    const gen = ++genEntintar;
    const f = releyendo ? 0.5 : 1;
    if (movimientoReducido()) {
      restablecerTextoEntintado();
      return;
    }

    prepararEntintado();

    const tituloMs = 220 * f;
    titulo.style.transformOrigin = 'left top';
    await animar(titulo, [{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
      duration: tituloMs,
      easing: SALIDA,
      fill: 'forwards',
    });
    if (gen !== genEntintar) return;

    const escalon = 140 * f;
    const parrafoMs = 420 * f;
    const parrafos = [...cuerpo.querySelectorAll<HTMLElement>('p')];
    const anims = parrafos.map((p, i) => {
      const retrazo = i * escalon;
      if (typeof p.animate !== 'function') {
        p.classList.remove('carta__parrafo--boceto');
        return Promise.resolve();
      }
      return p
        .animate(
          [
            { color: 'var(--boceto)', transform: 'translate(1px, 1px)' },
            { color: 'var(--tinta)', transform: 'translate(0, 0)' },
          ],
          { duration: parrafoMs, delay: retrazo, easing: SALIDA, fill: 'forwards' },
        )
        .finished.then(() => {
          p.classList.remove('carta__parrafo--boceto');
        })
        .catch(() => undefined);
    });
    const finCuerpo =
      parrafos.length > 0 ? escalon * (parrafos.length - 1) + parrafoMs : 0;
    await Promise.all([...anims, esperar(finCuerpo)]);
    if (gen !== genEntintar) return;

    if (!sorpresa.hidden) {
      await animar(
        sorpresa,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 220 * f, easing: SALIDA, fill: 'forwards' },
      );
      if (gen !== genEntintar) return;
    }

    const firmaMs = 500 * f;
    await animar(
      firma,
      [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
      { duration: firmaMs, easing: SALIDA, fill: 'forwards' },
    );
    if (gen !== genEntintar) return;
    restablecerTextoEntintado();
  }

  /**
   * Carta nueva del abrazo: antes del 12 de diciembre a las 12:12 a. m. dice cuándo
   * se abre; después pide volver a ganar la ruleta del día; ganada, se lee (o, si
   * todavía no está escrita, dice que se está escribiendo).
   */
  function pintarNueva(carta: CartaLista): void {
    const parrafo = (texto: string, clase = ''): HTMLParagraphElement => {
      const p = document.createElement('p');
      p.textContent = texto;
      if (clase) p.className = clase;
      return p;
    };
    nueva.append(parrafo('Carta nueva', 'carta__nueva-rotulo'));
    const ahora = ahoraVerificado();
    if (ahora === null || ahora < CARTAS_NUEVAS_DESDE_MS) {
      // Carta bloqueada: el mismo contador del abrazo, hasta que empiecen las novenas.
      nueva.dataset.bloqueada = '';
      const sobre = document.createElement('div');
      sobre.className = 'carta__sobre';
      sobre.innerHTML =
        '<svg class="carta__sobre-dibujo" viewBox="0 0 120 80" aria-hidden="true">' +
        '<rect x="3" y="3" width="114" height="74"/><path d="M3 77 48 38M117 77 72 38"/><path d="M3 3 60 46 117 3"/>' +
        '<circle cx="60" cy="46" r="11"/><path class="carta__sobre-corazon" d="M60 52C54 48 55 42 60 44.5C65 42 66 48 60 52Z"/></svg>';
      sobre.append(
        ...cuenta({ tipo: 'cuenta', rotulo: '', hastaMs: CARTAS_NUEVAS_DESDE_MS, pie: CARTAS_NUEVAS_CUANDO, listo: '¡Ya se abrió! Cierra y vuelve a abrir este día.' }).slice(1),
      );
      nueva.append(sobre, parrafo('Esta carta sigue cerrada. Cuando empiecen las novenas, vuelve a jugar la ruleta de este día para abrirla.', 'carta__nueva-pendiente'));
      return;
    }
    delete nueva.dataset.bloqueada;
    if (carta.nueva === 'pendiente') {
      nueva.append(parrafo('Esta carta se está escribiendo. Muy pronto podrás leerla aquí.', 'carta__nueva-pendiente'));
      return;
    }
    if (!estadoSorpresa(carta.dia).nueva) {
      nueva.append(parrafo('Para leerla, vuelve a jugar la ruleta de este día y gana el reto.', 'carta__nueva-pendiente'));
      const jugar = document.createElement('button');
      jugar.type = 'button';
      jugar.className = 'boton boton--cartela';
      jugar.textContent = '¡Jugar la ruleta!';
      jugar.addEventListener('click', () => {
        const dia = carta.dia;
        void cerrar().then(() => document.dispatchEvent(new CustomEvent('jugar-carta-nueva', { detail: dia })));
      });
      nueva.append(jugar);
      return;
    }
    for (const texto of carta.nueva ?? []) nueva.append(parrafo(texto));
  }

  function pintar(carta: CartaLista, desde: HTMLElement | null): void {
    titulo.textContent = carta.titulo;
    saludo.textContent = carta.saludo;
    cuerpo.replaceChildren(
      ...carta.parrafos.map((texto) => {
        const p = document.createElement('p');
        p.textContent = texto;
        return p;
      }),
    );
    // Tras el abrazo, los días que solo traían sorpresa traen también su carta nueva.
    const conNueva = carta.nueva !== undefined && tieneHito('abrazo');
    nueva.hidden = !conNueva;
    nueva.replaceChildren();
    if (conNueva) pintarNueva(carta);
    sorpresa.hidden = !carta.sorpresa;
    sorpresa.replaceChildren(...(carta.sorpresa ? [pintarSorpresa(carta.sorpresa, carta.dia)] : []));
    // Un acertijo no se guarda como imagen (sería una captura); un regalo secreto, tampoco.
    guardar.hidden = esAcertijo(carta) || carta.dia > 32;
    despedida.textContent = carta.despedida;
    firma.textContent = carta.firma;
    posdata.hidden = !carta.posdata;
    posdata.textContent = carta.posdata ?? '';

    // El arte es la lámina de la propia viñeta, impresa en grande.
    const vineta = desde ?? document.querySelector<HTMLElement>(`.vineta[data-dia="${carta.dia}"]`);
    const lamina = vineta?.querySelector('.vineta__lamina');
    if (lamina) {
      const copia = lamina.cloneNode(true) as HTMLElement;
      copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
      arte.replaceChildren(copia);
      arte.setAttribute('style', vineta?.getAttribute('style') ?? '');
    } else {
      arte.replaceChildren();
    }
  }

  /** Recorte que coincide con la viñeta de origen, relativo al diálogo. */
  function recorteDesde(desde: HTMLElement | null): string | null {
    if (!desde) return null;
    const v = desde.getBoundingClientRect();
    const d = dialogo.getBoundingClientRect();
    if (v.width === 0 || d.width === 0) return null;
    const arriba = Math.max(0, v.top - d.top);
    const derecha = Math.max(0, d.right - v.right);
    const abajo = Math.max(0, d.bottom - v.bottom);
    const izquierda = Math.max(0, v.left - d.left);
    return `inset(${arriba}px ${derecha}px ${abajo}px ${izquierda}px)`;
  }

  function abrir(dia: number, desde: HTMLElement | null): boolean {
    const bloque = bloques[String(dia)];
    if (!bloque) return false;
    const carta = abrirSellada(bloque, dia);
    if (!carta) return false;

    diaAbierto = dia;
    cartaAbierta = carta;
    origen = desde;
    cerrando = false;
    pintar(carta, desde);
    plana.scrollTop = 0;
    dialogo.showModal();
    titulo.focus({ preventScroll: true });
    vigilancia?.desactivar();
    vigilancia = null;
    const seccion = sorpresa.querySelector<HTMLElement>('section.sorpresa');
    if (esAcertijo(carta) && seccion) vigilancia = vigilarAcertijo(seccion);

    sonar('papel');
    prepararEntintado();

    const reducido = movimientoReducido();
    const recorte = reducido ? null : recorteDesde(desde);
    let despliegue: Promise<void> = Promise.resolve();
    if (recorte && typeof dialogo.animate === 'function') {
      const a = dialogo.animate([{ clipPath: recorte }, { clipPath: 'inset(0px 0px 0px 0px)' }], {
        duration: DESPLIEGUE_MS,
        easing: SALIDA,
      });
      // El papel es opaco desde el primer cuadro; solo el contenido aparece después.
      for (const hijo of Array.from(plana.children)) {
        hijo.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], {
          duration: DESPLIEGUE_MS,
          easing: 'linear',
        });
      }
      despliegue = a.finished.then(() => undefined).catch(() => undefined);
    } else if (typeof dialogo.animate === 'function') {
      despliegue = dialogo
        .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'linear' })
        .finished.then(() => undefined)
        .catch(() => undefined);
    } else if (!reducido) {
      despliegue = esperar(DESPLIEGUE_MS);
    }

    const releyendo = esReleyendo(dia);
    void despliegue.then(() => void entintarTexto(releyendo));
    return true;
  }

  async function cerrar(): Promise<void> {
    if (cerrando || !dialogo.open) return;
    cerrando = true;
    genEntintar++;
    restablecerTextoEntintado();
    sonar('papel');
    const reducido = movimientoReducido();
    const recorte = reducido ? null : recorteDesde(origen);
    if (typeof dialogo.animate === 'function') {
      const salida = recorte
        ? dialogo.animate([{ clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: recorte }], {
            duration: 320,
            easing: 'cubic-bezier(0.7, 0, 0.84, 0)',
            fill: 'forwards',
          })
        : dialogo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'linear', fill: 'forwards' });
      await salida.finished.catch(() => undefined);
      dialogo.close();
      salida.cancel();
    } else {
      dialogo.close();
    }
  }

  async function guardarComoImagen(): Promise<void> {
    const carta = cartaAbierta;
    if (!carta || guardar.getAttribute('aria-busy') === 'true') return;
    aviso.textContent = '';
    guardar.setAttribute('aria-busy', 'true');
    guardarTexto.textContent = 'Imprimiendo…';
    try {
      const postal = await import('./postal');
      const png = postalPendiente?.carta === carta ? postalPendiente.png : await postal.imprimirPostal(carta, arte);
      postalPendiente = null;
      if (cartaAbierta !== carta) return;
      if (!(await postal.entregarPostal(png, carta.dia))) {
        postalPendiente = { carta, png };
        aviso.textContent = '¡Ya salió de la prensa! Toca otra vez para guardarla.';
      }
    } catch {
      aviso.textContent = '¡Se atascó la prensa! Inténtalo otra vez.';
    } finally {
      guardar.removeAttribute('aria-busy');
      guardarTexto.textContent = 'Guardar como imagen';
    }
  }

  guardar.addEventListener('click', () => void guardarComoImagen());
  volver.addEventListener('click', () => void cerrar());
  dialogo.addEventListener('cancel', (e) => {
    e.preventDefault();
    void cerrar();
  });
  dialogo.addEventListener('close', () => {
    cerrando = false;
    vigilancia?.desactivar();
    vigilancia = null;
    // Un reproductor oculto seguiría sonando: la sorpresa se desmonta al cerrar.
    sorpresa.replaceChildren();
    cartaAbierta = null;
    postalPendiente = null;
    aviso.textContent = '';
    const dia = diaAbierto;
    diaAbierto = 0;
    origen?.focus({ preventScroll: true });
    alCerrar(dia);
  });

  return {
    abrir,
    cerrar,
    get abierta() {
      return dialogo.open;
    },
  };
}
