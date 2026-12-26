/**
 * La carta de los meses (el 29): todo empieza boceteado a lápiz azul y, al
 * verse, un hilo de tinta sale de `desde`, serpentea por los meses —en cada
 * parada cae un corazón de sello con su nombre— y se cierra en un corazón
 * grande que se entinta con sus planchas fuera de registro. Luego estampa el
 * titular, la frase se escribe a mano y llueven corazones. «Verla otra vez»
 * la repite y «Guardar como imagen» imprime el cuadro final en un lienzo.
 * Con movimiento reducido se ve directamente el cuadro final.
 * Todo el texto entra con textContent, nunca como HTML.
 */
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import { boton, el, rotulo, ROTULO_FIN_DE_ANO, type De, type Piezas } from './comun';

const SVG = 'http://www.w3.org/2000/svg';
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
const PLUMA = 'cubic-bezier(0.45, 0.05, 0.4, 1)';

// ── El dibujo: una serpiente de paradas que acaba en un corazón ─────────

const W = 340;
const FILA = 92;
const R_SELLO = 14;
const R_CORAZON = 102;
const GIROS = [-8, 6, -4, 9, -6, 5, -9, 7, -5, 8, -7, 4];

interface Parada {
  x: number;
  y: number;
  giro: number;
  /** Dónde va el nombre del mes: debajo en la primera fila, encima en las demás. */
  dy: number;
}
interface Dibujo {
  alto: number;
  inicio: { x: number; y: number };
  paradas: Parada[];
  /** Un tramo por mes, el que llega al corazón y el contorno del corazón. */
  tramos: string[];
  corazon: { cx: number; cy: number };
}

const n1 = (v: number): string => (Math.round(v * 10) / 10).toString();

/** Corazón de rotulista centrado en (cx, cy), de ancho ≈ 1,8 r; empieza y acaba en la hendidura. */
function corazonD(cx: number, cy: number, r: number): string {
  const p = (x: number, y: number): string => `${n1(cx + x * r)} ${n1(cy + y * r)}`;
  return `M${p(0, -0.42)}C${p(-1.05, -1.05)} ${p(-1.3, 0)} ${p(0, 0.9)}C${p(1.3, 0)} ${p(1.05, -1.05)} ${p(0, -0.42)}Z`;
}

/**
 * La serpiente: la primera fila lleva el punto de partida y tres meses; las
 * demás, tres meses cada una, alternando el sentido, unidas por curvas en el
 * borde. Vale para cualquier número de meses.
 */
function dibujar(meses: number): Dibujo {
  const puntos: { x: number; y: number }[] = [];
  for (let k = 0; k <= meses; k++) {
    if (k < 4) puntos.push({ x: 34 + 83 * k, y: 92 });
    else {
      const fila = 1 + Math.floor((k - 4) / 3);
      const j = (k - 4) % 3;
      puntos.push({ x: fila % 2 ? 262 - 92 * j : 88 + 87 * j, y: 92 + FILA * fila });
    }
  }
  const tramos: string[] = [];
  for (let k = 1; k < puntos.length; k++) {
    const a = puntos[k - 1]!;
    const b = puntos[k]!;
    if (a.y === b.y) {
      const ola = k % 2 ? 8 : -8;
      const d = b.x - a.x;
      tramos.push(`M${a.x} ${a.y}C${n1(a.x + d / 3)} ${a.y - ola} ${n1(a.x + (2 * d) / 3)} ${b.y + ola} ${b.x} ${b.y}`);
    } else {
      const borde = a.x > W / 2 ? 338 : 18;
      tramos.push(`M${a.x} ${a.y}C${borde} ${a.y} ${borde} ${b.y} ${b.x} ${b.y}`);
    }
  }
  const ultimo = puntos[puntos.length - 1]!;
  const corazon = { cx: W / 2, cy: ultimo.y + 52 + 0.61 * R_CORAZON };
  const hendidura = corazon.cy - 0.42 * R_CORAZON;
  tramos.push(`M${ultimo.x} ${ultimo.y}C${n1(ultimo.x + (corazon.cx - ultimo.x) * 0.6)} ${ultimo.y - 6} ${corazon.cx} ${ultimo.y + 20} ${corazon.cx} ${n1(hendidura)}`);
  tramos.push(corazonD(corazon.cx, corazon.cy, R_CORAZON));
  return {
    alto: Math.ceil(corazon.cy + 0.9 * R_CORAZON + 18),
    inicio: puntos[0]!,
    paradas: puntos.slice(1).map((p, i) => ({ ...p, giro: GIROS[i % GIROS.length]!, dy: p.y === 92 ? 33 : -23 })),
    tramos,
    corazon,
  };
}

/** Brillo de papel en el lóbulo izquierdo del corazón grande. */
const brilloD = (cx: number, cy: number): string =>
  `M${n1(cx - 0.66 * R_CORAZON)} ${n1(cy - 0.12 * R_CORAZON)}Q${n1(cx - 0.68 * R_CORAZON)} ${n1(cy - 0.5 * R_CORAZON)} ${n1(cx - 0.32 * R_CORAZON)} ${n1(cy - 0.54 * R_CORAZON)}`;

/** Dónde quedan las planchas del corazón grande, fuera de registro con la tinta. */
const REGISTRO = { cian: [7, 6], rojo: [3, 2.5] } as const;

/** La plancha roja del corazón grande, y su sombra de trama: el corazón menos él mismo corrido (relleno evenodd). */
const rojoD = (cx: number, cy: number): string => corazonD(cx + REGISTRO.rojo[0], cy + REGISTRO.rojo[1], R_CORAZON);
const sombraD = (cx: number, cy: number): string => rojoD(cx, cy) + corazonD(cx + REGISTRO.rojo[0] - 16, cy + REGISTRO.rojo[1] - 15, R_CORAZON);
const REGISTRO_SELLO = { cian: [2.6, 2.2], rojo: [1.2, 1] } as const;

// ── SVG ────────────────────────────────────────────────────────────────

function nodo(tag: string, attrs: Record<string, string | number>, ...hijos: (Node | string)[]): SVGElement {
  const n = document.createElementNS(SVG, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  n.append(...hijos);
  return n;
}

// ── El cuadro final, impreso en un lienzo ───────────────────────────────

const ROTULO = '"Knewave", "Segoe Print", cursive';
const MANO = '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive';
const VERSAL = '"Patrick Hand SC", "Patrick Hand", "Segoe Print", cursive';

function partir(g: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const renglones: string[] = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (!actual || g.measureText(junto).width <= ancho) actual = junto;
    else {
      renglones.push(actual);
      actual = palabra;
    }
  }
  if (actual) renglones.push(actual);
  return renglones;
}

/** Grano de papel periódico: motas pardas en un mosaico. */
function grano(g: CanvasRenderingContext2D): CanvasPattern | null {
  const lado = 200;
  const tile = document.createElement('canvas');
  tile.width = lado;
  tile.height = lado;
  const t = tile.getContext('2d');
  if (!t) return null;
  const img = t.createImageData(lado, lado);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = 92;
    img.data[i + 1] = 79;
    img.data[i + 2] = 56;
    img.data[i + 3] = Math.random() < 0.5 ? 0 : Math.round(Math.random() ** 3 * 90);
  }
  t.putImageData(img, 0, 0);
  return g.createPattern(tile, 'repeat');
}

async function imprimirMeses(s: De<'meses'>, d: Dibujo): Promise<Blob> {
  const css = getComputedStyle(document.documentElement);
  const color = (n: string, def: string): string => css.getPropertyValue(`--${n}`).trim() || def;
  const tinta = color('tinta', '#141414');
  const rojo = color('rojo', '#e4372c');
  const cian = color('cian', '#1ba3dc');
  const muestra = `${s.desde} ${s.meses.join(' ')} ${s.titular} ${s.frase} Desde`;
  await Promise.all(['Knewave', 'Patrick Hand', 'Patrick Hand SC'].map((f) => document.fonts.load(`40px "${f}"`, muestra).catch(() => [])));

  const ANCHO = 1080;
  const MARGEN = 80;
  const k = (ANCHO - 2 * MARGEN) / W;
  const lienzo = document.createElement('canvas');
  const g = lienzo.getContext('2d');
  if (!g) throw new Error('sin lienzo 2D');
  g.font = `90px ${ROTULO}`;
  const titular = partir(g, s.titular, ANCHO - 2 * MARGEN - 40);
  g.font = `54px ${MANO}`;
  const frase = partir(g, s.frase, ANCHO - 2 * MARGEN - 40);
  const yTitular = 90 + d.alto * k + 40;
  const yFrase = yTitular + titular.length * 100 + 24;
  const alto = Math.ceil(yFrase + frase.length * 74 + 150);
  lienzo.width = ANCHO;
  lienzo.height = alto;

  g.fillStyle = color('papel', '#e7e1cf');
  g.fillRect(0, 0, ANCHO, alto);
  const motas = grano(g);
  if (motas) {
    g.fillStyle = motas;
    g.fillRect(0, 0, ANCHO, alto);
  }
  g.strokeStyle = tinta;
  g.lineWidth = 6;
  g.strokeRect(34, 34, ANCHO - 68, alto - 68);
  g.lineWidth = 1.5;
  g.strokeRect(47, 47, ANCHO - 94, alto - 94);

  // El dibujo, a la escala del lienzo: planchas, hilo, sellos y rótulos.
  g.save();
  g.translate(MARGEN, 90);
  g.scale(k, k);
  const { cx, cy } = d.corazon;
  g.fillStyle = cian;
  g.fill(new Path2D(corazonD(cx + REGISTRO.cian[0], cy + REGISTRO.cian[1], R_CORAZON)));
  g.fillStyle = rojo;
  const plancha = new Path2D(rojoD(cx, cy));
  g.fill(plancha);
  // La sombra de trama: puntos de tinta de 7 unidades, dibujados a la resolución del lienzo.
  const celda = Math.round(7 * k);
  const tesela = document.createElement('canvas');
  tesela.width = celda;
  tesela.height = celda;
  const t = tesela.getContext('2d');
  if (t) {
    t.fillStyle = tinta;
    for (const f of [0.25, 0.75]) {
      t.beginPath();
      t.arc(celda * f, celda * f, 1.15 * k, 0, Math.PI * 2);
      t.fill();
    }
    const trama = g.createPattern(tesela, 'repeat');
    if (trama) {
      trama.setTransform(new DOMMatrix().scale(1 / k));
      g.save();
      g.clip(plancha);
      g.fillStyle = trama;
      g.globalAlpha = 0.55;
      g.fill(new Path2D(sombraD(cx, cy)), 'evenodd');
      g.restore();
    }
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color('papel-claro', '#f2eee2');
  g.lineWidth = 6;
  g.stroke(new Path2D(brilloD(cx, cy)));
  g.strokeStyle = tinta;
  g.lineWidth = 2.6;
  for (const t of d.tramos) g.stroke(new Path2D(t));
  g.fillStyle = tinta;
  g.beginPath();
  g.arc(d.inicio.x, d.inicio.y, 5.5, 0, Math.PI * 2);
  g.fill();
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `12px ${VERSAL}`;
  g.fillStyle = color('tinta-suave', '#4a443a');
  g.fillText('Desde', d.inicio.x - 16, d.inicio.y - 46);
  g.font = `17px ${MANO}`;
  g.fillStyle = tinta;
  g.fillText(s.desde, d.inicio.x - 16, d.inicio.y - 28);
  const sello = new Path2D(corazonD(0, 0, R_SELLO));
  d.paradas.forEach((p, i) => {
    g.save();
    g.translate(p.x, p.y);
    g.rotate((p.giro * Math.PI) / 180);
    for (const [c, [dx, dy]] of [
      [cian, REGISTRO_SELLO.cian],
      [rojo, REGISTRO_SELLO.rojo],
    ] as const) {
      g.save();
      g.translate(dx, dy);
      g.fillStyle = c;
      g.fill(sello);
      g.restore();
    }
    g.strokeStyle = tinta;
    g.lineWidth = 2.2;
    g.stroke(sello);
    g.restore();
    g.font = `16px ${MANO}`;
    g.textAlign = 'center';
    g.fillStyle = tinta;
    g.fillText(s.meses[i] ?? '', p.x, p.y + p.dy);
  });
  g.restore();

  // Titular estampado (rojo y cian fuera de registro) y la frase a mano.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `90px ${ROTULO}`;
  titular.forEach((r, i) => {
    const y = yTitular + i * 100 + 50;
    for (const [c, f] of [
      [cian, 0.09],
      [rojo, 0.05],
      [tinta, 0],
    ] as const) {
      g.fillStyle = c;
      g.fillText(r, ANCHO / 2 + 90 * f, y + 90 * f * 0.9);
    }
  });
  g.font = `54px ${MANO}`;
  g.fillStyle = tinta;
  frase.forEach((r, i) => g.fillText(r, ANCHO / 2, yFrase + i * 74 + 37));
  return new Promise((r, x) => lienzo.toBlob((png) => (png ? r(png) : x(new Error('sin imagen'))), 'image/png'));
}

// ── La carta ───────────────────────────────────────────────────────────

/** Llama a `fn` una vez, cuando `nodo` se ve de verdad (la carta lo funde al abrirse). */
function alVerse(objetivo: Element, fn: () => void): void {
  const opaco = (): boolean => {
    for (let n: Element | null = objetivo; n && n.tagName !== 'DIALOG'; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.95) return false;
    return true;
  };
  const io = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const t0 = performance.now();
      const mirar = (): void => {
        if (!objetivo.isConnected) return;
        if (opaco() || performance.now() - t0 > 4000) fn();
        else requestAnimationFrame(mirar);
      };
      mirar();
    },
    { threshold: 0.55 },
  );
  io.observe(objetivo);
}

const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function pintar(s: De<'meses'>, _dia: number, _piezas: Piezas): HTMLElement[] {
  const d = dibujar(s.meses.length);
  const { cx, cy } = d.corazon;

  // Lápiz azul: todo lo que va a imprimirse, boceteado (se ve antes de la función).
  const boceto = nodo(
    'g',
    { class: 'meses-boceto' },
    nodo('path', { d: d.tramos.join(''), class: 'meses-boceto__linea' }),
    ...d.paradas.map((p) => nodo('path', { d: corazonD(0, 0, R_SELLO), transform: `translate(${p.x} ${p.y}) rotate(${p.giro})`, class: 'meses-boceto__linea meses-boceto__sello' })),
    ...d.paradas.map((p, i) => nodo('text', { x: p.x, y: p.y + p.dy, class: 'meses-mes meses-boceto__texto' }, s.meses[i] ?? '')),
    nodo('text', { x: d.inicio.x - 16, y: d.inicio.y - 28, class: 'meses-desde__fecha meses-boceto__texto' }, s.desde),
  );

  // Las planchas del corazón grande (debajo del hilo, que es su contorno).
  const cianGrande = nodo('path', { d: corazonD(cx + REGISTRO.cian[0], cy + REGISTRO.cian[1], R_CORAZON), class: 'meses-plancha meses-plancha--cian' });
  const recorte = `meses-recorte-${Math.random().toString(36).slice(2, 9)}`;
  const rojoGrande = nodo(
    'g',
    { class: 'meses-plancha' },
    nodo('clipPath', { id: recorte }, nodo('path', { d: rojoD(cx, cy) })),
    nodo('path', { d: rojoD(cx, cy), class: 'meses-plancha--roja' }),
    nodo('path', { d: sombraD(cx, cy), 'fill-rule': 'evenodd', 'clip-path': `url(#${recorte})`, class: 'meses-trama' }),
  );
  const brillo = nodo('path', { d: brilloD(cx, cy), class: 'meses-brillo' });

  const hilos = d.tramos.map((t) => nodo('path', { d: t, pathLength: 1, class: 'meses-hilo' }));

  const desde = nodo(
    'g',
    { class: 'meses-desde' },
    nodo('circle', { cx: d.inicio.x, cy: d.inicio.y, r: 5.5, class: 'meses-desde__punto' }),
    nodo('text', { x: d.inicio.x - 16, y: d.inicio.y - 46, class: 'meses-desde__rotulo' }, 'Desde'),
    nodo('text', { x: d.inicio.x - 16, y: d.inicio.y - 28, class: 'meses-desde__fecha' }, s.desde),
  );

  const sellos: SVGElement[] = [];
  const nombres: SVGElement[] = [];
  const paradas = d.paradas.map((p, i) => {
    const sello = nodo(
      'g',
      { class: 'meses-sello' },
      nodo(
        'g',
        { transform: `rotate(${p.giro})` },
        nodo('path', { d: corazonD(REGISTRO_SELLO.cian[0], REGISTRO_SELLO.cian[1], R_SELLO), class: 'meses-sello__cian' }),
        nodo('path', { d: corazonD(REGISTRO_SELLO.rojo[0], REGISTRO_SELLO.rojo[1], R_SELLO), class: 'meses-sello__rojo' }),
        nodo('path', { d: corazonD(0, 0, R_SELLO), class: 'meses-sello__tinta' }),
      ),
    );
    const nombre = nodo('text', { y: p.dy, class: 'meses-mes' }, s.meses[i] ?? '');
    sellos.push(sello);
    nombres.push(nombre);
    return nodo('g', { transform: `translate(${p.x} ${p.y})` }, sello, nombre);
  });

  const lamina = nodo('svg', { viewBox: `0 0 ${W} ${d.alto}`, class: 'meses-lamina', 'aria-hidden': 'true', focusable: 'false' }, boceto, cianGrande, rojoGrande, brillo, ...hilos, desde, ...paradas);

  const titular = el('p', 'meses-titular', s.titular);
  const frase = el('p', 'meses-frase', s.frase);
  const descripcion = el('p', 'solo-lector', `Un hilo de tinta que sale del ${s.desde}, pasa por ${s.meses.join(', ')} y se cierra en un corazón.`);
  const escena = el('div', 'meses', descripcion, lamina, titular, frase);

  const otra = boton('Verla otra vez', 'boton boton--cartela meses-otra');
  const guardar = boton('Guardar como imagen');

  // ── La función ──
  let turno = 0;
  const limpiar = (): void => {
    for (const a of escena.getAnimations({ subtree: true })) a.cancel();
  };

  async function funcion(): Promise<void> {
    const mio = ++turno;
    const sigue = (): boolean => mio === turno && escena.isConnected;
    const animar = (n: Element, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> =>
      n.animate(kf, { fill: 'forwards', ...op }).finished.then(
        () => undefined,
        () => undefined,
      );
    limpiar();
    escena.classList.add('meses--espera');

    sonar('papel');
    void animar(desde, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SALIDA });
    await esperar(520);

    // El hilo, mes a mes: la pluma frena en cada parada y cae el sello.
    for (let i = 0; i < d.paradas.length; i++) {
      if (!sigue()) return;
      const hilo = hilos[i] as SVGPathElement;
      const largo = hilo.getTotalLength?.() || 90;
      await animar(hilo, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: Math.min(1000, Math.max(380, largo * 5.2)), easing: PLUMA });
      if (!sigue()) return;
      sonar('sello');
      void animar(sellos[i]!, [{ opacity: 0, transform: 'scale(1.9)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: GOLPE });
      void animar(nombres[i]!, [{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 70, easing: SALIDA });
      await esperar(150);
    }

    // Baja al corazón y lo dibuja de un trazo.
    if (!sigue()) return;
    await animar(hilos[d.paradas.length]!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 460, easing: 'cubic-bezier(0.5, 0, 0.7, 1)' });
    if (!sigue()) return;
    sonar('papel');
    await animar(hilos[d.paradas.length + 1]!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1500, easing: 'cubic-bezier(0.3, 0, 0.35, 1)' });

    // Se entinta: cian y roja entran desde fuera de registro y asientan.
    if (!sigue()) return;
    sonar('plancha');
    void animar(cianGrande, [{ opacity: 0, transform: 'translate(20px, 16px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: SALIDA });
    await esperar(280);
    if (!sigue()) return;
    sonar('plancha');
    void animar(brillo, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 360 });
    await animar(rojoGrande, [{ opacity: 0, transform: 'translate(-14px, -16px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: SALIDA });
    void animar(boceto, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });

    // Estampa el titular; la frase se escribe a mano; llueven corazones.
    if (!sigue()) return;
    sonar('sello');
    await animar(titular, [{ opacity: 0, transform: 'scale(1.35) rotate(-4deg)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: GOLPE });
    if (!sigue()) return;
    void import('../../confeti').then((m) => m.lanzarCorazones());
    sonar('campana');
    await animar(frase, [{ opacity: 1, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 1100, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' });
    if (!sigue()) return;
    escena.classList.remove('meses--espera');
    limpiar();
  }

  otra.addEventListener('click', () => void funcion());

  guardar.addEventListener('click', async () => {
    guardar.disabled = true;
    guardar.setAttribute('aria-busy', 'true');
    try {
      const [postal, png] = await Promise.all([import('../../postal'), imprimirMeses(s, d)]);
      guardar.textContent = (await postal.guardarImagen(png, 'nuestros-meses.png')) ? 'Guardar como imagen' : 'Toca otra vez para guardarla';
    } catch {
      guardar.textContent = 'Toca otra vez para guardarla';
    } finally {
      guardar.disabled = false;
      guardar.removeAttribute('aria-busy');
    }
  });

  if (movimientoReducido()) otra.hidden = true;
  else {
    escena.classList.add('meses--espera');
    alVerse(lamina, () => void funcion());
  }

  return [rotulo(ROTULO_FIN_DE_ANO.meses), escena, el('div', 'sorpresa__acciones meses-acciones', otra, guardar)];
}
