/**
 * La broma del 28: un boleto dorado premiado entra a la plana, sella
 * «¡GANADORA!» y brilla; «Reclamar mi premio» imprime el comprobante… y se
 * escapa del dedo o del ratón (al pointerdown, nunca al pasar por encima; con
 * teclado no huye: Enter avanza la broma). Al final el boleto da la vuelta y
 * por detrás dice la revelación con su sello rojo y una lluvia de «¡INOCENTE!».
 * Todo el texto del autor entra con textContent.
 */
import { sonar } from '../../sonido';
import { el } from '../cartas/comun';
import type { Guion } from './guion';

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Cada toque escapado imprime una línea del comprobante y el botón sale con otro rótulo. */
const PASOS = [
  { linea: 'Verificando el boleto… listo', rotulo: '¿Segura?', grito: '¡FIU!' },
  { linea: 'Leyendo la letra menuda… mmm', rotulo: 'Casi…', grito: '¡ZAS!' },
  { linea: 'Revisando la fecha… ¿28/12?', rotulo: '¡Ahora sí!', grito: '¡HOP!' },
] as const;
const LINEA_FINAL = 'Imprimiendo tu premio… 99 %';

const ESTRELLA =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" fill="#f2eee2" stroke="#141414" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export function estallido(texto: string, clase: string): HTMLButtonElement {
  const b = el('button', `boton boton--estallido ${clase}`);
  b.type = 'button';
  b.innerHTML = '<svg class="boton__fondo" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true" focusable="false"><use href="#estallido-boton"/></svg>';
  b.append(el('span', 'boton__texto', texto));
  return b;
}

export interface Broma {
  nodo: HTMLElement;
  /** La broma entera; resuelve cuando el boleto ya mostró la revelación (y la lluvia acabó). */
  jugar(g: Guion, reducido: boolean, alRevelar: () => void): Promise<void>;
}

export function crearBroma(s: { premio: string; detallePremio: string; revelacion: string }, volteado: boolean): Broma {
  // ── El frente: el boleto premiado ──
  const sello = el('p', 'inocentada-frente__sello', '¡GANADORA!');
  const brillo = el('span', 'inocentada-frente__brillo');
  const estrellas = [0, 1, 2].map((i) => {
    const e = el('span', `inocentada-estrella inocentada-estrella--${i}`);
    e.innerHTML = ESTRELLA;
    return e;
  });
  const lineas = [...PASOS.map((p) => p.linea), LINEA_FINAL].map((texto) => {
    const li = el('li', 'inocentada-comprobante__linea', el('span', 'inocentada-comprobante__hecho'), el('span', 'inocentada-comprobante__falta', texto));
    li.lastElementChild!.setAttribute('aria-hidden', 'true');
    return li;
  });
  const sombraFrente = el('span', 'inocentada-cara__sombra');
  const frente = el(
    'div',
    'inocentada-cara inocentada-cara--frente',
    el('p', 'inocentada-frente__cabeza', el('span', '', 'Boleto premiado'), el('span', '', 'Nº 2812')),
    el('div', 'inocentada-frente__cuerpo', el('p', 'inocentada-frente__premio', s.premio), el('p', 'inocentada-frente__detalle', s.detallePremio)),
    el(
      'div',
      'inocentada-comprobante',
      el('p', 'inocentada-comprobante__rotulo', 'Comprobante'),
      el('ol', 'inocentada-comprobante__lineas', ...lineas),
      el('p', 'inocentada-comprobante__menuda', 'Letra menuda: válido solo el 28 de diciembre.'),
    ),
    sello,
    el('span', 'inocentada-frente__luz', brillo, ...estrellas),
    sombraFrente,
  );

  // ── El dorso: la revelación ──
  const selloRojo = el('p', 'inocentada-dorso__sello', el('span', 'inocentada-dorso__fecha', '28 de diciembre'), el('span', 'inocentada-dorso__dia', 'Día de los Inocentes'));
  const sombraDorso = el('span', 'inocentada-cara__sombra');
  const dorso = el('div', 'inocentada-cara inocentada-cara--dorso', el('p', 'inocentada-dorso__revelacion', s.revelacion), selloRojo, sombraDorso);

  const giro = el('div', 'inocentada-giro', frente, dorso);
  const boleto = el('div', 'inocentada-boleto', giro);
  const pista = el('div', 'inocentada-pista');
  const reclamar = estallido('Reclamar mi premio', 'inocentada-reclamar');
  const huida = el('span', 'inocentada-huida', reclamar);
  const lluvia = el('div', 'inocentada-lluvia');
  lluvia.setAttribute('aria-hidden', 'true');
  const nodo = el('div', 'inocentada-escena', boleto, pista, huida, lluvia);
  nodo.tabIndex = -1;

  function voltear(si: boolean): void {
    boleto.classList.toggle('inocentada-boleto--volteado', si);
    frente.setAttribute('aria-hidden', String(si));
    dorso.setAttribute('aria-hidden', String(!si));
  }
  voltear(volteado);
  huida.hidden = true;
  pista.hidden = volteado;
  // Sin voltear, el boleto espera escondido a que ella llegue a verlo entrar.
  nodo.classList.toggle('inocentada-escena--espera', !volteado);

  // ── El botón que huye (se mueve la envoltura: el botón ya usa transform al pulsarse) ──
  let x = 0;
  let y = 0;
  let sitio = -1;
  const relativo = (r: DOMRect, base: DOMRect) => ({ l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top, w: r.width, h: r.height });
  /** Dónde va el botón: -1 en su sitio (bajo el boleto), 0–2 los escondites sobre el boleto. */
  function destino(i: number): { x: number; y: number } {
    const base = nodo.getBoundingClientRect();
    const b = relativo(boleto.getBoundingClientRect(), base);
    const p = relativo(pista.getBoundingClientRect(), base);
    const w = huida.offsetWidth;
    const h = huida.offsetHeight;
    const casa = { x: (base.width - w) / 2, y: p.t + (p.h - h) / 2 };
    const sitios = [casa, { x: b.r - w + 8, y: b.t - 12 }, { x: b.l - 8, y: b.t + b.h * 0.5 - h / 2 }, { x: base.width - w, y: casa.y }];
    const d = sitios[i + 1]!;
    // El estallido se sale 0,75rem de su caja: margen para que no toque el borde de la carta.
    return { x: Math.max(12, Math.min(base.width - w - 12, d.x)), y: Math.max(-16, Math.min(base.height - h, d.y)) };
  }
  function colocar(): void {
    ({ x, y } = destino(sitio));
    huida.style.transform = `translate(${x}px, ${y}px)`;
  }
  new ResizeObserver(() => {
    if (!huida.hidden) colocar();
  }).observe(nodo);

  function rotular(texto: string): void {
    reclamar.querySelector('.boton__texto')!.textContent = texto;
  }

  async function huir(g: Guion, i: number): Promise<void> {
    const paso = PASOS[i]!;
    const antes = { x: x + huida.offsetWidth / 2, y: y + huida.offsetHeight / 2 };
    const desde = `translate(${x}px, ${y}px)`;
    rotular(paso.rotulo);
    sitio = i;
    const a = destino(i);
    const lado = a.x > x ? 1 : -1;
    const medio = `translate(${(x + a.x) / 2}px, ${Math.min(y, a.y) - 46}px) rotate(${lado * 9}deg)`;
    ({ x, y } = a);
    const hasta = `translate(${x}px, ${y}px)`;
    huida.style.transform = hasta;
    sonar('papel');
    const grito = el('span', 'inocentada-grito', paso.grito);
    grito.style.left = `${antes.x}px`;
    grito.style.top = `${antes.y}px`;
    nodo.append(grito);
    void grito
      .animate(
        [
          { opacity: 0, transform: 'translate(-50%, -50%) rotate(-8deg) scale(0.6)' },
          { opacity: 1, transform: 'translate(-50%, -50%) rotate(-8deg) scale(1)', offset: 0.22 },
          { opacity: 1, transform: 'translate(-50%, -60%) rotate(-8deg) scale(1)', offset: 0.7 },
          { opacity: 0, transform: 'translate(-50%, -75%) rotate(-8deg) scale(1)' },
        ],
        { duration: 760, easing: 'linear' },
      )
      .finished.catch(() => undefined)
      .then(() => grito.remove());
    await g.animar(huida, [{ transform: desde }, { transform: medio, offset: 0.45 }, { transform: hasta }], { duration: 380, easing: 'cubic-bezier(0.3, 0.6, 0.35, 1)' });
  }

  async function teclear(g: Guion, i: number): Promise<void> {
    const li = lineas[i]!;
    const hecho = li.firstElementChild!;
    const falta = li.lastElementChild!;
    const texto = falta.textContent ?? '';
    li.classList.add('inocentada-comprobante__linea--viva');
    for (let n = 1; n <= texto.length; n++) {
      // Si ella ya tocó otra vez, la línea se termina de golpe.
      if (apurar) n = texto.length;
      hecho.textContent = texto.slice(0, n);
      falta.textContent = texto.slice(n);
      if (n % 3 === 0) sonar('rotativa');
      await g.esperar(26);
    }
  }

  // Un toque de ratón o dedo hace huir al botón en el pointerdown; el click que le sigue se ignora.
  // Enter o Espacio (click sin pointerdown, detail 0) avanzan sin huir.
  let alPulsar: ((huye: boolean) => void) | null = null;
  let apurar = false;
  let huidasQuedan = 0;
  let ignorarHasta = 0;
  reclamar.addEventListener('pointerdown', (e) => {
    if (!alPulsar || huidasQuedan === 0 || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    ignorarHasta = performance.now() + 700;
    const avisar = alPulsar;
    alPulsar = null;
    avisar(true);
  });
  reclamar.addEventListener('click', (e) => {
    if (e.detail !== 0 && performance.now() < ignorarHasta) return;
    if (!alPulsar) return;
    const avisar = alPulsar;
    alPulsar = null;
    avisar(false);
  });
  const pulsacion = (): Promise<boolean> => new Promise((ok) => (alPulsar = ok));

  async function entrada(g: Guion): Promise<void> {
    sonar('papel');
    await g.animar(
      boleto,
      [
        { opacity: 0, transform: 'translateY(-3rem) rotate(-7deg) scale(1.05)' },
        { opacity: 1, transform: 'translateY(0) rotate(-1.5deg) scale(1)' },
      ],
      { duration: 560, easing: SALIDA },
    );
    await g.esperar(160);
    sello.hidden = false;
    await g.animar(
      sello,
      [
        { opacity: 0, transform: 'rotate(-14deg) scale(1.7)' },
        { opacity: 1, transform: 'rotate(-12deg) scale(1)' },
      ],
      { duration: 240, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
    );
    sonar('sello');
    void boleto.animate([{ transform: 'rotate(-1.5deg) translateY(3px)' }, { transform: 'rotate(-1.5deg)' }], { duration: 220, easing: SALIDA });
    await g.esperar(260);
    sonar('misterio');
    void brillo.animate([{ opacity: 1, transform: 'translateX(0) skewX(-18deg)' }, { opacity: 1, transform: 'translateX(720%) skewX(-18deg)' }], { duration: 900, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' });
    for (const [i, e] of estrellas.entries()) {
      void e.animate(
        [
          { opacity: 0, transform: 'scale(0) rotate(0deg)' },
          { opacity: 1, transform: 'scale(1) rotate(45deg)', offset: 0.45 },
          { opacity: 0, transform: 'scale(0) rotate(90deg)' },
        ],
        { duration: 700, delay: 140 + i * 170, easing: 'ease-out' },
      );
    }
    await g.esperar(700);
    huida.hidden = false;
    colocar();
    await g.animar(huida.firstElementChild!, [{ opacity: 0, transform: 'scale(0.85)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, easing: SALIDA });
  }

  /** El boleto da la vuelta como un papel: se recoge, se levanta, gira y asienta. */
  async function remate(g: Guion, alRevelar: () => void): Promise<void> {
    await g.esperar(700);
    sonar('retumbo');
    await g.animar(
      boleto,
      [-1.5, -3, 0, -3.5, 0.5, -2.5, -1.5].map((r, i) => ({ transform: `rotate(${r}deg) translateX(${i % 2 ? 3 : -3}px)` })),
      { duration: 420, easing: 'linear' },
    );
    await g.animar(giro, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-14deg) rotateX(4deg)' }], { duration: 180, easing: 'ease-out' });
    sonar('papel');
    const flip = { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' };
    void sombraFrente.animate([{ opacity: 0 }, { opacity: 0.4, offset: 0.45 }, { opacity: 0.4 }], flip);
    void sombraDorso.animate([{ opacity: 0.4 }, { opacity: 0.4, offset: 0.5 }, { opacity: 0 }], flip);
    await g.animar(
      giro,
      [
        { transform: 'rotateY(-14deg) rotateX(4deg)' },
        { transform: 'translateZ(90px) rotateY(90deg) rotateX(10deg) rotateZ(-2deg)', offset: 0.45 },
        { transform: 'translateZ(20px) rotateY(172deg) rotateX(-3deg)', offset: 0.8 },
        { transform: 'rotateY(180deg)' },
      ],
      flip,
    );
    voltear(true);
    sonar('fallo');
    alRevelar();
    await g.esperar(380);
    selloRojo.hidden = false;
    await g.animar(
      selloRojo,
      [
        { opacity: 0, transform: 'rotate(-9deg) scale(1.8)' },
        { opacity: 1, transform: 'rotate(-7deg) scale(1)' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
    );
    sonar('sello');
    void boleto.animate([{ transform: 'rotate(-1.5deg) translateY(4px)' }, { transform: 'rotate(-1.5deg)' }], { duration: 240, easing: SALIDA });
    await llover(g);
  }

  /** Lluvia de sellitos «¡INOCENTE!» que caen y estampan sobre la escena. */
  async function llover(g: Guion): Promise<void> {
    const alto = nodo.offsetHeight;
    const caidas = Array.from({ length: 12 }, (_, i) => {
      const s = el('span', 'inocentada-sellito', '¡INOCENTE!');
      s.style.left = `${2 + ((i * 37) % 60) + Math.random() * 5}%`;
      lluvia.append(s);
      const giroA = (Math.random() - 0.5) * 60;
      const giroB = (Math.random() - 0.5) * 36;
      const fin = alto * (0.08 + Math.random() * 0.8);
      const a = s.animate(
        [
          { opacity: 1, transform: `translateY(-3rem) rotate(${giroA}deg) scale(1.25)` },
          { opacity: 1, transform: `translateY(${fin}px) rotate(${giroB}deg) scale(1.25)`, offset: 0.82 },
          { opacity: 1, transform: `translateY(${fin}px) rotate(${giroB}deg) scale(1)` },
        ],
        { duration: 760 + Math.random() * 300, delay: i * 85, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'both' },
      );
      void a.finished.then(() => sonar('clavija'), () => undefined);
      return a.finished.catch(() => undefined);
    });
    await Promise.all(caidas);
    await g.esperar(900);
    await g.animar(lluvia, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'linear' });
    lluvia.replaceChildren();
    // El sitio del botón ya no hace falta: se recoge sin salto.
    await g.animar(pista, [{ height: `${pista.offsetHeight}px` }, { height: '0px' }], { duration: 260, easing: SALIDA });
    pista.hidden = true;
  }

  async function jugar(g: Guion, reducido: boolean, alRevelar: () => void): Promise<void> {
    voltear(false);
    pista.hidden = false;
    nodo.classList.remove('inocentada-escena--espera');
    sello.hidden = reducido ? false : true;
    selloRojo.hidden = !reducido;
    if (!reducido) await entrada(g);
    else {
      huida.hidden = false;
      colocar();
    }
    huidasQuedan = reducido ? 0 : PASOS.length;
    // Con movimiento reducido: un toque y se voltea (sin persecución, sin lluvia).
    let linea: Promise<void> = Promise.resolve();
    const siguienteLinea = async (i: number): Promise<void> => {
      apurar = true;
      await linea;
      apurar = false;
      linea = teclear(g, i);
    };
    for (let i = 0; i < (reducido ? 0 : PASOS.length); i++) {
      const huye = await pulsacion();
      if (huye) huidasQuedan--;
      await siguienteLinea(i);
      if (huye) await huir(g, i);
      else rotular(PASOS[i]!.rotulo);
    }
    huidasQuedan = 0;
    await pulsacion();
    // Con teclado, el foco no se pierde al esconder el botón: pasa a la escena.
    if (document.activeElement === reclamar) nodo.focus({ preventScroll: true });
    if (reducido) {
      huida.hidden = true;
      pista.hidden = true;
      voltear(true);
      sonar('fallo');
      alRevelar();
      return;
    }
    sonar('clavija');
    await g.animar(huida, [{ opacity: 1 }, { opacity: 0, transform: `translate(${x}px, ${y}px) scale(0.7)` }], { duration: 200, easing: 'ease-in' });
    huida.hidden = true;
    await siguienteLinea(PASOS.length);
    await linea;
    await remate(g, alRevelar);
  }

  return { nodo, jugar };
}
