/**
 * Sorpresas de la carta: canción, vale, lista, rasca y gana, cita, pista y
 * pregunta. Todo el texto del autor entra con textContent o append de
 * cadenas, nunca como HTML.
 */
import type { SorpresaLista } from '../lib/cifrado';
import { estadoSorpresa, marcarSorpresa } from '../lib/progreso';
import { movimientoReducido } from './imprenta';

type De<T extends SorpresaLista['tipo']> = Extract<SorpresaLista, { tipo: T }>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  nodo.append(...hijos);
  return nodo;
}

function boton(texto: string, clase = 'boton boton--cartela'): HTMLButtonElement {
  const b = el('button', clase, texto);
  b.type = 'button';
  return b;
}

function enlace(texto: string, href: string): HTMLAnchorElement {
  const a = el('a', 'boton boton--cartela', texto);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

const rotulo = (texto: string): HTMLElement => el('p', 'sorpresa__rotulo', texto);
const acciones = (...hijos: HTMLElement[]): HTMLElement => el('div', 'sorpresa__acciones', ...hijos);

/** Sin teléfono, WhatsApp se abre y ella elige el chat. */
function whatsapp(texto: string, telefono?: string): string {
  return `https://wa.me/${telefono?.replace(/\D/g, '') ?? ''}?text=${encodeURIComponent(texto)}`;
}

const QUE_SUENA: Record<De<'cancion'>['clase'], string> = {
  track: 'Una canción para ti',
  album: 'Un álbum para ti',
  playlist: 'Una playlist para ti',
  episode: 'Un episodio para ti',
};

function cancion(s: De<'cancion'>): HTMLElement[] {
  const reproductor = document.createElement('iframe');
  reproductor.src = `https://open.spotify.com/embed/${s.clase}/${s.id}`;
  reproductor.title = 'Reproductor de Spotify';
  reproductor.loading = 'lazy';
  reproductor.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  reproductor.height = '352';

  const imagen = el('img', '');
  imagen.src = `https://scannables.scdn.co/uri/plain/svg/e7e1cf/black/640/spotify:${s.clase}:${s.id}`;
  imagen.alt = 'Código de Spotify para escanear';
  imagen.width = 640;
  imagen.height = 160;
  imagen.decoding = 'async';
  const codigo = el('figure', 'cancion__codigo', imagen, el('figcaption', '', 'Escanéalo en Spotify: Buscar → icono de la cámara.'));
  imagen.addEventListener('error', () => (codigo.hidden = true));

  return [
    rotulo(QUE_SUENA[s.clase]),
    el('div', 'cancion__reproductor', reproductor),
    codigo,
    acciones(enlace('Escuchar en Spotify', `https://open.spotify.com/${s.clase}/${s.id}`)),
  ];
}

function vale(s: De<'vale'>, dia: number): HTMLElement[] {
  const sello = el('p', 'vale__sello');
  const recorte = el('div', 'vale', el('p', 'vale__rotulo', 'Vale'), el('h3', 'vale__titulo', s.titulo));
  if (s.detalle) recorte.append(el('p', 'vale__detalle', s.detalle));
  recorte.append(sello);

  const canjear = boton('Canjear');
  const avisar = enlace('Avisarle por WhatsApp', whatsapp(`¡Quiero canjear mi vale: ${s.titulo}!`, s.telefono));

  function pintar(fecha: string | undefined): void {
    sello.hidden = fecha === undefined;
    sello.replaceChildren(...(fecha === undefined ? [] : [el('span', '', '¡Canjeado!'), el('span', 'vale__fecha', fecha)]));
    canjear.hidden = fecha !== undefined;
    avisar.hidden = fecha === undefined;
  }
  pintar(estadoSorpresa(dia).canjeado);

  canjear.addEventListener('click', () => {
    // Solo se muestra: la fecha del dispositivo basta aquí, no desbloquea nada.
    const fecha = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
    marcarSorpresa(dia, { canjeado: fecha });
    pintar(fecha);
    avisar.focus({ preventScroll: true });
  });

  return [rotulo('Recórtalo y canjéalo'), recorte, acciones(canjear, avisar)];
}

function lista(s: De<'lista'>): HTMLElement[] {
  const total = s.elementos.length;
  let destapadas = 0;
  const cuenta = el('p', 'lista__cuenta', `0 de ${total}`);
  cuenta.setAttribute('aria-live', 'polite');
  const tapas: HTMLButtonElement[] = [];

  const items = s.elementos.map((texto, i) => {
    const contenido = el('span', 'lista__texto', texto);
    contenido.hidden = true;
    contenido.tabIndex = -1;
    const tapa = boton('¡Toca!', 'lista__tapa');
    tapa.setAttribute('aria-label', `Destapar la número ${i + 1}`);
    tapa.addEventListener('click', () => {
      tapa.hidden = true;
      contenido.hidden = false;
      cuenta.textContent = `${++destapadas} de ${total}`;
      (tapas.find((t) => !t.hidden) ?? contenido).focus({ preventScroll: true });
    });
    tapas.push(tapa);
    return el('li', 'lista__item', el('span', 'lista__numero', String(i + 1)), tapa, contenido);
  });

  const partes = [rotulo('Destápalas una por una')];
  if (s.titulo) partes.push(el('h3', 'sorpresa__titulo', s.titulo));
  return [...partes, el('ol', 'lista', ...items), cuenta];
}

function rasca(s: De<'rasca'>, dia: number): HTMLElement[] {
  const capa = el('canvas', 'rasca__capa');
  capa.setAttribute('aria-hidden', 'true');
  const caja = el('div', 'rasca', el('p', 'rasca__mensaje', s.mensaje), capa);
  const destapar = boton('Destapar', 'boton boton--cartela boton--chico');
  const pie = acciones(destapar);
  const partes = [rotulo('Rasca con el dedo'), caja, pie];
  const ctx = capa.getContext('2d', { willReadFrequently: true });
  let listo = estadoSorpresa(dia).rascado === true;

  function quitarCapa(): void {
    capa.hidden = true;
    pie.hidden = true;
  }
  if (listo || !ctx) {
    quitarCapa();
    return partes;
  }

  function revelar(): void {
    if (listo) return;
    listo = true;
    observador.disconnect();
    marcarSorpresa(dia, { rascado: true });
    pie.hidden = true;
    if (movimientoReducido() || typeof capa.animate !== 'function') return quitarCapa();
    capa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
      .finished.catch(() => undefined)
      .then(quitarCapa);
  }

  // shortcut: al cambiar de tamaño la capa se vuelve a pintar entera; lo rascado se pierde.
  function cubrir(): void {
    const r = capa.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    capa.width = Math.round(r.width * dpr);
    capa.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const color = (nombre: string): string => css.getPropertyValue(nombre).trim();
    ctx.fillStyle = color('--amarillo');
    ctx.fillRect(0, 0, r.width, r.height);
    // Trama roja a 45° sobre el amarillo: el naranja de sobreimpresión.
    ctx.fillStyle = color('--rojo');
    for (let y = 0; y < r.height + 8; y += 8) {
      for (let x = (y / 8) % 2 ? 4 : 0; x < r.width + 8; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.font = `${Math.round(Math.min(44, r.height * 0.3, r.width * 0.11))}px Knewave, "Segoe Print", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = color('--papel-claro');
    ctx.strokeText('¡RASCA AQUÍ!', r.width / 2, r.height / 2);
    ctx.fillStyle = color('--tinta');
    ctx.fillText('¡RASCA AQUÍ!', r.width / 2, r.height / 2);
  }
  const observador = new ResizeObserver(cubrir);
  observador.observe(capa);

  function rascado(): number {
    if (!ctx) return 1;
    const datos = ctx.getImageData(0, 0, capa.width, capa.height).data;
    let claros = 0;
    let total = 0;
    for (let i = 3; i < datos.length; i += 64) {
      total++;
      if (datos[i]! < 128) claros++;
    }
    return total ? claros / total : 0;
  }

  let anterior: { x: number; y: number } | null = null;
  let movimientos = 0;
  const punto = (e: PointerEvent) => {
    const r = capa.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function trazar(a: { x: number; y: number }, b: { x: number; y: number }): void {
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x + 0.01, b.y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  capa.addEventListener('pointerdown', (e) => {
    if (listo) return;
    capa.setPointerCapture(e.pointerId);
    anterior = punto(e);
    trazar(anterior, anterior);
  });
  capa.addEventListener('pointermove', (e) => {
    if (!anterior || listo) return;
    const p = punto(e);
    trazar(anterior, p);
    anterior = p;
    if (++movimientos % 12 === 0 && rascado() > 0.5) revelar();
  });
  const soltar = (): void => {
    if (!anterior) return;
    anterior = null;
    if (rascado() > 0.5) revelar();
  };
  capa.addEventListener('pointerup', soltar);
  capa.addEventListener('pointercancel', soltar);
  destapar.addEventListener('click', revelar);

  return partes;
}

function cita(s: De<'cita'>): HTMLElement[] {
  const datos = el('dl', 'boleto__datos');
  for (const [nombre, valor] of [
    ['Plan', s.plan],
    ['Cuándo', s.cuando],
    ['Dónde', s.donde],
  ] as const) {
    datos.append(el('div', 'boleto__dato', el('dt', '', nombre), el('dd', '', valor)));
  }
  const propio = s.mapa?.trim() ?? '';
  const mapa = /^https?:\/\//.test(propio)
    ? propio
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.donde)}`;
  return [
    rotulo('Tienes una cita'),
    el('div', 'boleto', el('p', 'boleto__cabeza', 'Admite a dos'), datos),
    acciones(enlace('Ver en el mapa', mapa)),
  ];
}

function pista(s: De<'pista'>): HTMLElement[] {
  const partes = [rotulo('Una pista'), el('p', 'pista__acertijo', s.acertijo)];
  if (!s.ayuda) return partes;
  const ayuda = el('p', 'pista__ayuda', s.ayuda);
  ayuda.hidden = true;
  ayuda.tabIndex = -1;
  const pedir = boton('Dame una ayudita');
  pedir.addEventListener('click', () => {
    ayuda.hidden = false;
    pedir.hidden = true;
    ayuda.focus({ preventScroll: true });
  });
  return [...partes, ayuda, acciones(pedir)];
}

function pregunta(s: De<'pregunta'>, dia: number): HTMLElement[] {
  const campo = el('textarea', 'pregunta__campo');
  campo.id = `respuesta-${dia}`;
  campo.rows = 4;
  const etiqueta = el('label', 'pregunta__etiqueta', 'Tu respuesta');
  etiqueta.htmlFor = campo.id;
  const enviar = enlace('Enviarle mi respuesta por WhatsApp', '');
  const actualizar = (): void => {
    enviar.href = whatsapp(`Pregunta: ${s.pregunta}\nMi respuesta: ${campo.value.trim()}`, s.telefono);
  };
  campo.addEventListener('input', actualizar);
  actualizar();
  return [rotulo('Una pregunta para los dos'), el('p', 'pregunta__texto', s.pregunta), etiqueta, campo, acciones(enviar)];
}

export function pintarSorpresa(s: SorpresaLista, dia: number): HTMLElement {
  const partes = (() => {
    switch (s.tipo) {
      case 'cancion':
        return cancion(s);
      case 'vale':
        return vale(s, dia);
      case 'lista':
        return lista(s);
      case 'rasca':
        return rasca(s, dia);
      case 'cita':
        return cita(s);
      case 'pista':
        return pista(s);
      case 'pregunta':
        return pregunta(s, dia);
    }
  })();
  return el('section', `sorpresa sorpresa--${s.tipo}`, ...(partes ?? []));
}
