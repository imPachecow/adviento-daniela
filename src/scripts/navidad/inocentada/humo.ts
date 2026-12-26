/**
 * La segunda broma del 28: la varita de palo santo se prende, el humo sube en
 * puntos de trama y escribe una frase, y el cupón se quema desde un borde (una
 * máscara que avanza con filo chamuscado y chispitas). Lo que se quema deja ver
 * lo que hay debajo. Un solo lienzo 2D, sin librerías; se corta solo si la
 * carta se cierra a mitad.
 */
import { sonar } from '../../sonido';
import { el } from '../cartas/comun';
import { Cortado, type Guion } from './guion';

// La varita, con la punta (donde prende) a la derecha.
const VARITA =
  '<svg viewBox="0 0 120 20" aria-hidden="true">' +
  '<path d="M3 6L112 4L117 10L112 16L3 14Z" fill="#ec8a2a" stroke="#141414" stroke-width="2.5" stroke-linejoin="round"/>' +
  '<path d="M12 9H48M30 12H84M58 7.5H98" stroke="#141414" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>' +
  '<path d="M104 4.2L112 4L117 10L112 16L104 15.8Z" fill="#141414"/></svg>';
const LLAMA =
  '<svg viewBox="0 0 20 30" aria-hidden="true">' +
  '<path d="M10 1C14 8 19 13 18 20C17 26 13 29 10 29C7 29 3 26 2 20C1 13 7 9 10 1Z" fill="#f5d223" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M10 12C12 16 14 19 13 23C12 26 8 26 7 23C6 19 9 16 10 12Z" fill="#e4372c"/></svg>';

interface Punto {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  t0: number;
  dur: number;
  fase: number;
  sube: number;
}
interface Mota {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t0: number;
  vida: number;
  fase: number;
  color?: string;
}

/** Momentos del humo y del fuego, en ms desde que la varita prende. */
const T = { letras: 250, soltar: 1100, formada: 2650, quema: 3500, durQuema: 2600, disuelve: 3800, fin: 6300 } as const;
const azar = (a: number, b: number): number => a + Math.random() * (b - a);
const suave = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

/** Los puntos de la frase: se rotula en un lienzo aparte y se muestrea la tinta a pasos. */
async function puntosDeFrase(frase: string[], ancho: number, centroY: number): Promise<{ puntos: { x: number; y: number }[]; radio: number }> {
  const tam = Math.round(Math.min(ancho * 0.14, 60));
  await document.fonts.load(`${tam}px Knewave`).catch(() => undefined);
  const interlinea = tam * 1.08;
  const alto = Math.ceil(interlinea * frase.length + tam);
  const c = document.createElement('canvas');
  c.width = Math.ceil(ancho);
  c.height = alto;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return { puntos: [], radio: 0 };
  g.font = `${tam}px Knewave, "Segoe Print", cursive`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#000';
  frase.forEach((linea, i) => g.fillText(linea, ancho / 2, alto / 2 + (i - (frase.length - 1) / 2) * interlinea, ancho * 0.94));
  const datos = g.getImageData(0, 0, c.width, c.height).data;
  let paso = Math.max(3, Math.round(tam / 11));
  const muestrear = (): { x: number; y: number }[] => {
    const out: { x: number; y: number }[] = [];
    for (let y = 0; y < c.height; y += paso) {
      // Trama a 45°: cada fila corrida medio paso, como la pantalla de la rotativa.
      for (let x = (y / paso) % 2 ? paso / 2 : 0; x < c.width; x += paso) {
        if (datos[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3]! > 140) out.push({ x, y: y - alto / 2 + centroY });
      }
    }
    return out;
  };
  let puntos = muestrear();
  // Tope para el iPhone: con más de 900 puntos, la trama se abre un poco.
  while (puntos.length > 900) {
    paso += 1;
    puntos = muestrear();
  }
  return { puntos, radio: paso * 0.5 };
}

export interface Quema {
  /** El contenedor de las dos capas (con position: relative). */
  mesa: HTMLElement;
  /** Lo que se quema (el cupón de mentiras). */
  falso: HTMLElement;
  /** El cupón dentro de lo que se quema: la varita prende en su esquina. */
  recorte: HTMLElement;
  /** Lo que aparece debajo (misma celda de la rejilla que `falso`). */
  debajo: HTMLElement;
  frase: string[];
}

export async function quemar(g: Guion, q: Quema): Promise<void> {
  const { mesa, falso, recorte, debajo } = q;
  const caja = mesa.getBoundingClientRect();
  const rec = recorte.getBoundingClientRect();
  const fal = falso.getBoundingClientRect();
  // La punta de la varita, en coordenadas de la mesa: la esquina de abajo a la derecha del cupón.
  const punta = { x: rec.right - caja.left - 16, y: rec.bottom - caja.top - 10 };

  // ── La varita llega y prende ──
  const varita = el('span', 'inocentada-varita');
  varita.innerHTML = VARITA;
  varita.style.left = `${punta.x}px`;
  varita.style.top = `${punta.y}px`;
  const llama = el('span', 'inocentada-llama');
  llama.innerHTML = LLAMA;
  llama.style.left = `${punta.x}px`;
  llama.style.top = `${punta.y}px`;
  llama.hidden = true;
  mesa.append(varita, llama);
  sonar('papel');
  await g.animar(
    varita,
    [
      { opacity: 0, transform: 'translate(-100%, -50%) translate(4rem, 1.5rem) rotate(-6deg)' },
      { opacity: 1, transform: 'translate(-100%, -50%) rotate(-24deg)' },
    ],
    { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  );
  varita.style.transform = 'translate(-100%, -50%) rotate(-24deg)';
  await g.esperar(220);
  sonar('rascar');
  await g.esperar(90);
  sonar('rascar');
  llama.hidden = false;
  await g.animar(llama, [{ opacity: 0, transform: 'translate(-50%, -100%) scale(0.2)' }, { opacity: 1, transform: 'translate(-50%, -100%) scale(1)' }], { duration: 260, easing: 'ease-out' });
  await g.esperar(260);

  // ── El lienzo del humo y del fuego: cubre la mesa y un poco por encima ──
  const extra = 90;
  const ancho = caja.width;
  const altoLienzo = caja.height + extra;
  const lienzo = el('canvas', 'inocentada-humo');
  lienzo.setAttribute('aria-hidden', 'true');
  lienzo.style.top = `${-extra}px`;
  lienzo.style.height = `${altoLienzo}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  lienzo.width = Math.round(ancho * dpr);
  lienzo.height = Math.round(altoLienzo * dpr);
  mesa.append(lienzo);
  const ctx = lienzo.getContext('2d');
  const limpiar = (): void => {
    lienzo.remove();
    varita.remove();
    llama.remove();
    falso.remove();
    debajo.style.removeProperty('clip-path');
    debajo.style.removeProperty('visibility');
  };
  if (!ctx) return limpiar();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const origen = { x: punta.x + 1, y: punta.y - 26 + extra };
  const centroFrase = rec.top - caja.top + extra + Math.min(rec.height * 0.42, 110);
  const { puntos: metas, radio } = await puntosDeFrase(q.frase, ancho, centroFrase);
  if (!g.vivo()) throw new Cortado();
  const puntos: Punto[] = metas.map((m) => ({
    tx: m.x,
    ty: m.y,
    sx: origen.x + azar(-3, 3),
    sy: origen.y,
    cx: origen.x + (m.x - origen.x) * azar(0.1, 0.45) + azar(-50, 50),
    cy: Math.min(origen.y, m.y) - azar(50, 140),
    t0: T.letras + Math.random() * T.soltar,
    dur: azar(900, 1300),
    fase: Math.random() * Math.PI * 2,
    sube: azar(0.6, 1.4),
  }));
  const motas: Mota[] = [];
  const chispas: Mota[] = [];

  // La quema: el frente sube de abajo hacia arriba, empezando por la esquina de la varita.
  const W = fal.width;
  const H = fal.height;
  const Hd = debajo.getBoundingClientRect().height;
  const ox = fal.left - caja.left;
  const oy = fal.top - caja.top;
  const inclina = Math.min(80, H * 0.3);
  const bordeY = (x: number, f: number, t: number): number =>
    f + inclina * (1 - x / W) + Math.sin(x * 0.045 + t * 0.004) * 5 + Math.sin(x * 0.11 - t * 0.007) * 3 + Math.sin(x * 0.27 + t * 0.013) * 1.5;
  const xs: number[] = [];
  for (let x = -30; x < W + 30; x += 10) xs.push(x);
  xs.push(W + 30);

  const tinta = '#141414';
  let sonoMisterio = false;
  let sonoFallo = false;
  let empezoQuema = false;
  let ultimoChasquido = 0;

  function dibujar(t: number): void {
    ctx!.clearRect(0, 0, ancho, altoLienzo);

    // Humo suelto que sale de la punta mientras la varita arde.
    if (t < T.disuelve && Math.random() < 0.9) {
      motas.push({ x: origen.x, y: origen.y, vx: azar(-8, 8), vy: -azar(35, 75), t0: t, vida: azar(1100, 1800), fase: Math.random() * 6 });
    }
    ctx!.fillStyle = tinta;
    for (let i = motas.length - 1; i >= 0; i--) {
      const m = motas[i]!;
      const edad = (t - m.t0) / m.vida;
      if (edad >= 1) {
        motas.splice(i, 1);
        continue;
      }
      const s = (t - m.t0) / 1000;
      const x = m.x + m.vx * s + Math.sin(s * 3 + m.fase) * 9 * s;
      const y = m.y + m.vy * s;
      ctx!.globalAlpha = 0.5 * (1 - edad);
      ctx!.beginPath();
      ctx!.arc(x, y, 1 + edad * 2.2, 0, Math.PI * 2);
      ctx!.fill();
    }

    // Las letras: cada punto sube con el humo y se asienta en su sitio de la frase.
    const disuelto = Math.max(0, (t - T.disuelve) / 1000);
    ctx!.globalAlpha = 1;
    const asentados = new Path2D();
    for (const p of puntos) {
      const u = (t - p.t0) / p.dur;
      if (u <= 0) continue;
      let x: number;
      let y: number;
      let r = radio;
      if (u < 1) {
        const e = 1 - (1 - u) ** 3;
        const a = (1 - e) ** 2;
        const b = 2 * (1 - e) * e;
        const c = e * e;
        x = a * p.sx + b * p.cx + c * p.tx + Math.sin(u * Math.PI * 3 + p.fase) * 12 * (1 - e);
        y = a * p.sy + b * p.cy + c * p.ty;
        r = radio * (0.45 + 0.55 * e);
        ctx!.globalAlpha = 0.35 + 0.65 * e;
        ctx!.beginPath();
        ctx!.arc(x, y, r, 0, Math.PI * 2);
        ctx!.fill();
        continue;
      }
      x = p.tx;
      y = p.ty;
      if (disuelto > 0) {
        const d = Math.min(1, disuelto * p.sube);
        y -= d * 70 * p.sube;
        x += Math.sin(d * 4 + p.fase) * 10 * d;
        r = radio * (1 - d);
        if (r <= 0.2) continue;
      }
      asentados.moveTo(x + r, y);
      asentados.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx!.globalAlpha = disuelto > 0 ? Math.max(0, 1 - disuelto * 0.6) : 1;
    ctx!.fill(asentados);
    ctx!.globalAlpha = 1;

    // El fuego: filo chamuscado en trama, brasa y chispitas.
    const uq = (t - T.quema) / T.durQuema;
    if (uq > 0 && uq < 1.05) {
      const f = H + 12 + (-inclina - 24 - (H + 12)) * suave(Math.min(1, uq));
      const ys = xs.map((x) => bordeY(x, f, t));
      falso.style.clipPath = `polygon(-30px -40px, ${W + 30}px -40px, ${xs.map((x, i) => `${x}px ${ys[i]!}px`).reverse().join(', ')})`;
      debajo.style.clipPath = `polygon(${xs.map((x, i) => `${x}px ${ys[i]!}px`).join(', ')}, ${W + 30}px ${Math.max(H, Hd) + 40}px, -30px ${Math.max(H, Hd) + 40}px)`;

      ctx!.save();
      ctx!.translate(ox, oy + extra);
      // El fuego solo se dibuja sobre el cupón.
      ctx!.beginPath();
      ctx!.rect(-6, -40, W + 12, H + 46);
      ctx!.clip();
      // Chamuscado: tres filas de puntos que se achican hacia el papel sano.
      ctx!.fillStyle = tinta;
      const quemado = new Path2D();
      for (let x = 0; x <= W; x += 6) {
        const yb = bordeY(x, f, t);
        for (let k = 1; k <= 3; k++) {
          const yy = yb - 3 - k * 5.5;
          const r = 2.7 - k * 0.6;
          if (yy < -6 || yy > H + 6) continue;
          const xx = x + (k % 2 ? 3 : 0);
          quemado.moveTo(xx + r, yy);
          quemado.arc(xx, yy, r, 0, Math.PI * 2);
        }
      }
      ctx!.fill(quemado);
      const filo = new Path2D();
      xs.forEach((x, i) => (i ? filo.lineTo(x, ys[i]!) : filo.moveTo(x, ys[i]!)));
      ctx!.lineJoin = 'round';
      ctx!.strokeStyle = tinta;
      ctx!.lineWidth = 4.5;
      ctx!.stroke(filo);
      ctx!.translate(0, 3);
      ctx!.strokeStyle = '#ec8a2a';
      ctx!.lineWidth = 2.5;
      ctx!.stroke(filo);
      ctx!.translate(0, -3);
      ctx!.fillStyle = '#f5d223';
      for (let n = 0; n < 10; n++) {
        const x = Math.random() * W;
        ctx!.fillRect(x, bordeY(x, f, t) + 1, 2.5, 2.5);
      }
      for (let n = 0; n < 4; n++) {
        const x = Math.random() * W;
        const y = bordeY(x, f, t);
        if (y > -4 && y < H + 4) chispas.push({ x, y, vx: azar(-40, 40), vy: -azar(50, 150), t0: t, vida: azar(350, 700), fase: 0, color: Math.random() < 0.65 ? '#f5d223' : '#e4372c' });
      }
      ctx!.restore();
      if (t - ultimoChasquido > 170) {
        ultimoChasquido = t;
        sonar('rascar');
      }
    }
    for (let i = chispas.length - 1; i >= 0; i--) {
      const c = chispas[i]!;
      const edad = (t - c.t0) / c.vida;
      if (edad >= 1) {
        chispas.splice(i, 1);
        continue;
      }
      const s = (t - c.t0) / 1000;
      const lado = 2.6 * (1 - edad * 0.6);
      ctx!.fillStyle = c.color!;
      ctx!.fillRect(ox + c.x + c.vx * s - lado / 2, oy + extra + c.y + c.vy * s + 160 * s * s - lado / 2, lado, lado);
    }
  }

  await new Promise<void>((ok, no) => {
    const inicio = performance.now();
    const cuadro = (ahora: number): void => {
      if (!g.vivo()) return no(new Cortado());
      const t = ahora - inicio;
      if (!sonoMisterio && t > T.letras) {
        sonoMisterio = true;
        sonar('misterio');
        // El humo vela el cupón para que la frase se lea encima.
        for (const n of recorte.children) n.animate([{ opacity: 1 }, { opacity: 0.14 }], { duration: 1400, easing: 'linear', fill: 'forwards' });
      }
      if (!sonoFallo && t > T.formada) {
        sonoFallo = true;
        sonar('fallo');
      }
      if (!empezoQuema && t > T.quema) {
        empezoQuema = true;
        debajo.style.visibility = 'visible';
        // La varita se consume mientras el fuego avanza.
        for (const n of [varita, llama]) n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: 700, easing: 'linear', fill: 'forwards' });
      }
      dibujar(t);
      if (t < T.fin) requestAnimationFrame(cuadro);
      else ok();
    };
    requestAnimationFrame(cuadro);
  });
  limpiar();
}
