/**
 * Las sorpresas que solo traen los regalos secretos (src/data/regalos-secretos.ts):
 * los once deseos (faroles que se encienden, el undécimo con su propia función y
 * los deseos de ella para mandar como imagen), la canción de medianoche y el
 * certificado de estrella con su cifra del día 24. Todo el texto entra con
 * textContent, nunca como HTML.
 */
import type { SorpresaLista } from '../lib/cifrado';
import { estadoSorpresa, marcarSorpresa } from '../lib/progreso';
import { ahoraVerificado } from '../lib/tiempo';
import { lanzarCorazones } from './confeti';
import { movimientoReducido } from './imprenta';
import { sonar, tocarMelodia } from './sonido';

type De<T extends SorpresaLista['tipo']> = Extract<SorpresaLista, { tipo: T }>;

const SVG = 'http://www.w3.org/2000/svg';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
const CLAVE_DESEOS = 'adviento-daniela:deseos-de-ella:v1';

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

function svg(clase: string, caja: string, ...hijos: SVGElement[]): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', clase);
  s.setAttribute('viewBox', caja);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.append(...hijos);
  return s;
}

function trazo(tag: string, attrs: Record<string, string>): SVGElement {
  const n = document.createElementNS(SVG, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

const rotulo = (texto: string): HTMLElement => el('p', 'sorpresa__rotulo', texto);
const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function animar(nodo: Element | null | undefined, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> {
  if (!nodo || movimientoReducido() || typeof nodo.animate !== 'function') return Promise.resolve();
  return nodo.animate(kf, op).finished.then(
    () => undefined,
    () => undefined,
  );
}

// ── Once deseos ───────────────────────────────────────────────────────

/** Un farolito de papel: tapa, cuerpo con costillas, base e hilo. */
function farol(mayor: boolean): SVGSVGElement {
  const hijos: SVGElement[] = [
    trazo('circle', { cx: '20', cy: '30', r: '19', class: 'farol__halo' }),
    trazo('path', { d: 'M20 0 V7', class: 'farol__hilo' }),
    trazo('rect', { x: '13', y: '7', width: '14', height: '5', class: 'farol__tapa' }),
    trazo('path', { d: 'M13 12 C2 20 2 40 13 48 H27 C38 40 38 20 27 12 Z', class: 'farol__papel' }),
    trazo('path', { d: 'M20 12 V48 M14 13 C9 22 9 38 14 47 M26 13 C31 22 31 38 26 47', class: 'farol__costilla' }),
    trazo('rect', { x: '14', y: '48', width: '12', height: '4', class: 'farol__tapa' }),
  ];
  if (mayor) hijos.push(trazo('path', { d: 'M20 36 C13 31 14.5 25.5 20 28.6 C25.5 25.5 27 31 20 36 Z', class: 'farol__corazon' }));
  return svg(`farol${mayor ? ' farol--mayor' : ''}`, '0 0 40 56', ...hijos);
}

function leerDeseosDeElla(n: number): string[] {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE_DESEOS) ?? '[]');
    if (Array.isArray(guardado)) return Array.from({ length: n }, (_, i) => (typeof guardado[i] === 'string' ? guardado[i] : ''));
  } catch {
    /* sin almacenamiento o dañado */
  }
  return Array.from({ length: n }, () => '');
}

function guardarDeseosDeElla(deseos: string[]): void {
  try {
    localStorage.setItem(CLAVE_DESEOS, JSON.stringify(deseos));
  } catch {
    /* sin almacenamiento: quedan solo en pantalla */
  }
}

/** La función del deseo más importante: el farol sube, prende y el deseo se imprime. */
async function funcionDelDeseoMayor(deseo: string, numero: number, alTerminar: () => void): Promise<void> {
  const reducido = movimientoReducido();
  const telon = el('div', 'deseo-mayor');
  telon.setAttribute('role', 'dialog');
  telon.setAttribute('aria-label', `Deseo número ${numero}: ${deseo}`);
  const resplandor = el('span', 'deseo-mayor__resplandor');
  const rayos = svg('deseo-mayor__rayos', '-460 -460 920 920', trazo('use', { href: '#rayos' }));
  const elFarol = farol(true);
  elFarol.classList.add('deseo-mayor__farol', 'farol--encendido');
  const etiqueta = el('p', 'deseo-mayor__etiqueta', `Deseo n.º ${numero}`);
  const titular = el('p', 'deseo-mayor__deseo');
  const palabras = deseo.split(/\s+/).map((p) => el('span', 'deseo-mayor__palabra', p));
  palabras.forEach((p, i) => titular.append(...(i ? [' ', p] : [p])));
  const casa = svg(
    'deseo-mayor__casa',
    '0 0 120 100',
    trazo('path', { d: 'M22 52 H98 V94 H22 Z', class: 'casa__muro' }),
    trazo('path', { d: 'M12 56 L60 14 L108 56 Z', class: 'casa__techo' }),
    trazo('path', { d: 'M52 94 V70 H68 V94', class: 'casa__puerta' }),
    trazo('path', { d: 'M30 62 H44 V76 H30 Z M76 62 H90 V76 H76 Z', class: 'casa__ventana' }),
    trazo('path', {
      d: 'M22 52 H98 V94 H22 Z M12 56 L60 14 L108 56 M52 94 V70 H68 V94 M30 62 H44 V76 H30 Z M76 62 H90 V76 H76 Z M80 30 V18 H90 V38',
      class: 'casa__tinta',
      pathLength: '1',
    }),
  );
  const seguir = boton('Seguir', 'boton boton--cartela deseo-mayor__seguir');
  seguir.hidden = true;
  telon.append(resplandor, rayos, elFarol, etiqueta, titular, casa, seguir);
  // Dentro del diálogo de la carta (capa superior), por encima de todo lo demás.
  (document.querySelector('dialog[open]') ?? document.body).append(telon);

  const cerrar = (): void => {
    void animar(telon, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).then(() => {
      telon.remove();
      alTerminar();
    });
  };
  seguir.addEventListener('click', cerrar);
  telon.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    }
  });

  if (reducido) {
    telon.dataset.quieto = '';
    seguir.hidden = false;
    seguir.focus({ preventScroll: true });
    sonar('campana');
    return;
  }

  void animar(telon, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, fill: 'backwards' });
  sonar('papel');
  await animar(
    elFarol,
    [
      { transform: 'translateY(55vh) rotate(-6deg) scale(0.7)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: 'translateY(-4vh) rotate(3deg) scale(1)', offset: 0.85 },
      { transform: 'translateY(0) rotate(0deg) scale(1)', opacity: 1 },
    ],
    { duration: 1500, easing: SALIDA, fill: 'backwards' },
  );
  elFarol.animate([{ rotate: '-3deg' }, { rotate: '3deg' }], { duration: 2400, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });

  // Prende: resplandor, rayos y una frase de caja de música.
  sonar('campana');
  tocarMelodia([
    ['C5', 0.5],
    ['E5', 0.5],
    ['G5', 0.5],
    ['C6', 2],
  ]);
  void animar(resplandor, [{ transform: 'scale(0.2)', opacity: 1 }, { transform: 'scale(3.4)', opacity: 0 }], { duration: 1100, easing: SALIDA, fill: 'forwards' });
  void animar(rayos, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 700, easing: SALIDA, fill: 'forwards' });
  rayos.animate([{ rotate: '0deg' }, { rotate: '40deg' }], { duration: 9000, iterations: Infinity, easing: 'linear' });
  await esperar(500);

  sonar('sello');
  await animar(etiqueta, [{ opacity: 0, transform: 'scale(1.6) rotate(-8deg)' }, { opacity: 1, transform: 'rotate(-3deg)' }], { duration: 260, easing: GOLPE, fill: 'backwards' });
  for (const palabra of palabras) {
    sonar('clavija');
    void animar(palabra, [{ opacity: 0, transform: 'translateY(-0.6em) scale(1.4)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: GOLPE, fill: 'backwards' });
    await esperar(220);
  }
  await esperar(300);

  // La casa se imprime: las planchas entran fuera de registro y la tinta la dibuja.
  sonar('plancha');
  for (const [clase, dx, dy] of [
    ['.casa__muro', -16, 10],
    ['.casa__techo', 14, -12],
    ['.casa__ventana', -10, -14],
    ['.casa__puerta', 12, 12],
  ] as const) {
    void animar(casa.querySelector(clase), [{ opacity: 0, transform: `translate(${dx}px, ${dy}px)` }, { opacity: 1, transform: 'none' }], {
      duration: 520,
      easing: SALIDA,
      fill: 'backwards',
    });
    await esperar(140);
  }
  await animar(casa.querySelector('.casa__tinta'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'backwards' });
  lanzarCorazones();
  sonar('campana');
  seguir.hidden = false;
  void animar(seguir, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SALIDA });
  seguir.focus({ preventScroll: true });
}

/** Los deseos de ella: once renglones y un botón que manda la imagen. */
function deseosDeElla(n: number): HTMLElement {
  const deseos = leerDeseosDeElla(n);
  const lista = el('ol', 'deseos-tuyos__lista');
  const campos = deseos.map((valor, i) => {
    const campo = el('input', 'deseos-tuyos__campo');
    campo.type = 'text';
    campo.maxLength = 90;
    campo.value = valor;
    campo.autocomplete = 'off';
    campo.placeholder = i === n - 1 ? 'El más importante…' : 'Deseo…';
    campo.setAttribute('aria-label', `Tu deseo número ${i + 1}`);
    lista.append(el('li', 'deseos-tuyos__renglon', el('span', 'deseos-tuyos__numero', String(i + 1)), campo));
    return campo;
  });
  const cuenta = el('p', 'deseos-tuyos__cuenta');
  const mandar = boton('Mandarme tus deseos');
  const aviso = el('p', 'deseos-tuyos__aviso');
  aviso.setAttribute('role', 'status');

  let imagen: { texto: string; png: Blob } | null = null;
  const actuales = (): string[] => campos.map((c) => c.value.trim());
  const pintar = (): void => {
    const llenos = actuales().filter(Boolean).length;
    cuenta.textContent = llenos === n ? `¡Tus ${n} deseos están listos!` : `${llenos} de ${n} deseos`;
    mandar.disabled = llenos < n;
  };
  for (const campo of campos) {
    campo.addEventListener('input', () => {
      guardarDeseosDeElla(campos.map((c) => c.value));
      imagen = null;
      aviso.textContent = '';
      pintar();
    });
  }
  mandar.addEventListener('click', async () => {
    const mios = actuales();
    if (mios.some((d) => !d)) return;
    const clave = mios.join('\n');
    const whatsapp = `https://wa.me/?text=${encodeURIComponent('Mis once deseos ✨')}`;
    mandar.setAttribute('aria-busy', 'true');
    try {
      const postal = await import('./postal');
      if (!imagen || imagen.texto !== clave) imagen = { texto: clave, png: await postal.imprimirDeseos(mios) };
      const listo = await postal.compartirDeseos(imagen.png, 'Mis once deseos ✨', whatsapp);
      aviso.textContent = listo ? '¡Enviados! Ya los tengo guardaditos.' : '¡Ya salió de la prensa! Toca otra vez para mandarlos.';
      if (listo) sonar('campana');
    } catch {
      aviso.textContent = '¡Se atascó la prensa! Inténtalo otra vez.';
    } finally {
      mandar.removeAttribute('aria-busy');
    }
  });
  pintar();
  return el(
    'div',
    'deseos-tuyos',
    el('p', 'deseos-tuyos__titulo', 'Ahora tú'),
    el('p', 'deseos-tuyos__texto', `Escribe tus ${n} deseos conmigo. Cuando estén listos, mándamelos: te llegan como una página impresa.`),
    lista,
    cuenta,
    el('div', 'sorpresa__acciones', mandar),
    aviso,
  );
}

export function deseos(s: De<'deseos'>, dia: number): HTMLElement[] {
  const total = s.mios.length;
  const cielo = el('div', 'deseos-cielo');
  const ayuda = el('p', 'deseos-cielo__ayuda', 'Toca un farol para encenderlo');
  const faroles = el('ol', 'deseos-faroles');
  const lista = el('ol', 'deseos-lista');
  const tuyos = deseosDeElla(s.pedir);
  // Si ya los había encendido todos, se ven encendidos al volver.
  const yaVistos = Boolean(estadoSorpresa(dia).rascado);
  tuyos.hidden = !yaVistos;
  let encendidos = 0;

  const renglones = s.mios.map((deseo, i) => {
    const renglon = el('li', `deseos-lista__renglon${i === total - 1 ? ' deseos-lista__renglon--mayor' : ''}`, el('span', 'deseos-lista__numero', String(i + 1)), el('span', 'deseos-lista__texto', deseo));
    renglon.hidden = true;
    lista.append(renglon);
    return renglon;
  });

  const botones = s.mios.map((deseo, i) => {
    const mayor = i === total - 1;
    const b = boton('', `deseos-faroles__farol${mayor ? ' deseos-faroles__farol--mayor' : ''}`);
    b.append(farol(mayor), el('span', 'deseos-faroles__numero', String(i + 1)));
    b.setAttribute('aria-label', mayor ? `Deseo ${i + 1}, el más importante` : `Deseo ${i + 1}`);
    b.style.setProperty('--retraso', `${(i * 0.37) % 2.4}s`);
    const li = el('li', 'deseos-faroles__lugar', b);
    faroles.append(li);
    return b;
  });

  function encender(i: number, conFuncion: boolean): void {
    const b = botones[i]!;
    if (b.dataset.encendido !== undefined) return;
    b.dataset.encendido = '';
    b.querySelector('svg')?.classList.add('farol--encendido');
    encendidos++;
    const renglon = renglones[i]!;
    renglon.hidden = false;
    if (conFuncion) {
      sonar('clavija');
      void animar(b, [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 520, easing: SALIDA });
      void animar(renglon, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: SALIDA });
    }
    // El undécimo espera a los demás.
    if (encendidos === total - 1) botones[total - 1]!.disabled = false;
    if (encendidos === total) {
      ayuda.textContent = 'Todos encendidos';
      tuyos.hidden = false;
      marcarSorpresa(dia, { rascado: true });
    }
  }

  botones.forEach((b, i) => {
    const mayor = i === total - 1;
    if (mayor) b.disabled = true;
    b.addEventListener('click', () => {
      if (b.dataset.encendido !== undefined) {
        renglones[i]!.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      if (!mayor) {
        encender(i, true);
        if (encendidos === total - 1) ayuda.textContent = 'Falta el último, el más importante';
        return;
      }
      void funcionDelDeseoMayor(s.mios[i]!, i + 1, () => {
        encender(i, false);
        renglones[i]!.scrollIntoView({ block: 'center', behavior: movimientoReducido() ? 'auto' : 'smooth' });
        void animar(renglones[i], [{ opacity: 0, transform: 'scale(1.15)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: GOLPE });
      });
    });
  });
  if (yaVistos) botones.forEach((_, i) => encender(i, false));

  cielo.append(
    svg(
      'deseos-cielo__estrellas',
      '0 0 300 60',
      ...[
        [14, 12],
        [62, 30],
        [120, 8],
        [176, 26],
        [232, 10],
        [284, 34],
      ].map(([x, y]) => trazo('circle', { cx: String(x), cy: String(y), r: '1.6' })),
    ),
    faroles,
    ayuda,
  );
  return [rotulo(`${total} deseos contigo`), cielo, lista, tuyos];
}

// ── Cuenta atrás (regalo del abrazo) ──────────────────────────────────

/** Contador hasta `hastaMs` con la hora verificada; al llegar, dice `listo`. */
export function cuenta(s: De<'cuenta'>): HTMLElement[] {
  const caja = el('div', 'cuenta-atras');
  const reloj = el('p', 'cuenta-atras__reloj');
  reloj.setAttribute('role', 'timer');
  const pie = el('p', 'cuenta-atras__pie');
  const unidades = (['días', 'horas', 'min', 'seg'] as const).map((nombre) => {
    const numero = el('span', 'cuenta-atras__numero', '--');
    reloj.append(el('span', 'cuenta-atras__unidad', numero, el('span', 'cuenta-atras__nombre', nombre)));
    return numero;
  });
  caja.append(reloj, pie);
  const base = ahoraVerificado();
  const t0 = performance.now();
  const pintar = (): boolean => {
    if (base === null) {
      pie.textContent = 'Conéctate a internet para ver cuánto falta.';
      return false;
    }
    const falta = Math.max(0, s.hastaMs - (base + performance.now() - t0));
    const seg = Math.floor(falta / 1000);
    const partes = [Math.floor(seg / 86400), Math.floor((seg % 86400) / 3600), Math.floor((seg % 3600) / 60), seg % 60];
    partes.forEach((n, i) => (unidades[i]!.textContent = String(n).padStart(2, '0')));
    if (falta === 0) {
      caja.dataset.listo = '';
      pie.textContent = s.listo;
      return false;
    }
    pie.textContent = s.pie;
    return true;
  };
  if (pintar()) {
    const intervalo = setInterval(() => {
      if (!caja.isConnected && performance.now() - t0 > 2000) {
        clearInterval(intervalo);
        return;
      }
      if (!pintar()) clearInterval(intervalo);
    }, 1000);
  }
  return [rotulo(s.rotulo), caja];
}

// ── Canción de medianoche ─────────────────────────────────────────────

/** Id de un video de YouTube a partir de su enlace (watch?v=, youtu.be/ o /embed/). */
function idYoutube(url: string): string | null {
  const m = /(?:v=|youtu\.be\/|\/embed\/)([A-Za-z0-9_-]{11})/.exec(url);
  return m ? m[1]! : null;
}

export function nana(s: De<'nana'>): HTMLElement[] {
  const estrellas = (
    [
      [18, 22, 2.2],
      [44, 12, 1.6],
      [78, 26, 2],
      [96, 10, 1.4],
      [140, 18, 2.4],
      [154, 44, 1.6],
      [30, 50, 1.4],
    ] as const
  ).map(([x, y, r]) =>
    trazo('path', {
      d: `M${x} ${y - r * 2}L${x + r * 0.6} ${y - r * 0.6}L${x + r * 2} ${y}L${x + r * 0.6} ${y + r * 0.6}L${x} ${y + r * 2}L${x - r * 0.6} ${y + r * 0.6}L${x - r * 2} ${y}L${x - r * 0.6} ${y - r * 0.6}Z`,
      class: 'nana__estrella',
    }),
  );
  const cielo = svg('nana__cielo', '0 0 170 70', ...estrellas, trazo('path', { d: 'M112 14a22 22 0 1 0 22 30a18 18 0 1 1 -22 -30Z', class: 'nana__luna' }));
  const panel = el('div', 'nana', cielo, el('p', 'nana__mensaje', s.mensaje));
  const partes: HTMLElement[] = [rotulo('Una canción para ti'), panel];
  const id = idYoutube(s.youtube);
  if (id) {
    const video = el('iframe', 'nana__video');
    video.src = `https://www.youtube-nocookie.com/embed/${id}`;
    video.title = 'Video de YouTube';
    video.loading = 'lazy';
    video.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    video.referrerPolicy = 'strict-origin-when-cross-origin';
    video.allowFullscreen = true;
    partes.push(el('div', 'nana__reproductor', video));
  }
  const enlace = el('a', 'boton boton--cartela', 'Verla en YouTube');
  enlace.href = s.youtube;
  enlace.target = '_blank';
  enlace.rel = 'noopener noreferrer';
  partes.push(el('div', 'sorpresa__acciones', enlace));
  return partes;
}

// ── Certificado de estrella con su cifra del día 24 ───────────────────

export function estrella(s: De<'estrella'>, dia: number): HTMLElement[] {
  const puntos = [
    [60, 30],
    [40, 14],
    [18, 22],
    [16, 44],
    [36, 66],
    [60, 84],
    [84, 66],
    [104, 44],
    [102, 22],
    [80, 14],
  ] as const;
  const camino = `M${puntos.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;
  const linea = trazo('path', { d: camino, class: 'certificado__linea', pathLength: '1' });
  const astros = puntos.map(([x, y], i) => trazo('circle', { cx: String(x), cy: String(y), r: i === 5 ? '4.2' : '2.4', class: 'certificado__astro' }));
  const certificado = el(
    'div',
    'certificado',
    el('p', 'certificado__cabeza', 'Certificado de estrella'),
    svg('certificado__mapa', '0 0 120 96', linea, ...astros),
    el('p', 'certificado__texto', `Por la presente se hace constar que la estrella más brillante de la ${s.constelacion} lleva, desde hoy y para siempre, el nombre de`),
    el('p', 'certificado__nombre', s.nombre),
    el('p', 'certificado__coordenadas', s.coordenadas),
    el('p', 'certificado__sello', 'Observatorio de Adviento · Bogotá, diciembre de 2026'),
  );
  void animar(linea, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1800, delay: 500, easing: 'ease-in-out', fill: 'backwards' });

  return [rotulo('Una estrella para ti'), certificado, rotulo('Y un cupón'), cuponCifra(s.cifra.valor, dia, 'la estrella')];
}

/**
 * El cupón con una cifra del código del día 24 (una sola, siempre la misma).
 * Se destapa con un toque y queda destapado (`rascado` en el progreso de esa carta).
 */
export function cuponCifra(valor: string, dia: number, quien: string): HTMLElement {
  const lista = !valor.includes('✎');
  const cifra = el('p', 'cupon-cifra__cifra', lista ? valor : '…');
  const revelado = el(
    'div',
    'cupon-cifra__revelado',
    el('p', 'cupon-cifra__linea', 'Una de las cifras del código del día 24 es'),
    cifra,
    el('p', 'cupon-cifra__nota', lista ? `Guárdala bien: es la única que te da ${quien}.` : 'Tu cifra se está imprimiendo. Vuelve pronto.'),
  );
  const revelar = boton('Revelar mi cifra');
  const cupon = el('div', 'cupon-cifra', el('p', 'vale__rotulo', 'Cupón'), el('p', 'cupon-cifra__titulo', 'Una cifra del código del día 24'), revelado, el('div', 'sorpresa__acciones', revelar));
  const mostrar = (conFuncion: boolean): void => {
    revelado.hidden = false;
    revelar.hidden = true;
    if (conFuncion) {
      sonar('sello');
      void animar(cifra, [{ opacity: 0, transform: 'scale(2) rotate(-10deg)' }, { opacity: 1, transform: 'rotate(-4deg)' }], { duration: 340, easing: GOLPE, fill: 'backwards' });
    }
  };
  revelado.hidden = true;
  revelar.addEventListener('click', () => {
    marcarSorpresa(dia, { rascado: true });
    mostrar(true);
  });
  if (estadoSorpresa(dia).rascado && lista) mostrar(false);
  return cupon;
}
