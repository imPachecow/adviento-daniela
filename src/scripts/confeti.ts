/**
 * Lluvia de trama Ben-Day al asentar la última plancha de una viñeta ganada.
 * lanzarCorazones() es la lluvia de corazones a toda pantalla de los regalos secretos.
 */

const DURACION_MS = 1400;
const GRAVEDAD = 0.42;
const ROZAMIENTO = 0.992;
const Z_TRAMA = 95; // por encima de las escenas de los secretos (z 90)

type Particula = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  estrella: boolean;
};

/** Corazón de rotulista centrado en (x, y), de ancho ≈ 2r, con contorno de tinta. */
function corazon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, giro = 0, tinta = '#141414'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.3, 0, -r * 1.05, -r * 1.05, 0, -r * 0.42);
  ctx.bezierCurveTo(r * 1.05, -r * 1.05, r * 1.3, 0, 0, r * 0.9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.strokeStyle = tinta;
  ctx.stroke();
  ctx.restore();
}

function lienzoAPantalla(id: string): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  document.getElementById(id)?.remove();
  const canvas = document.createElement('canvas');
  canvas.id = id;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(Z_TRAMA),
  });
  // Con un diálogo modal abierto, la lluvia cae dentro de él (la capa superior taparía el resto).
  (document.querySelector('dialog[open]') ?? document.body).appendChild(canvas);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return null;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx, w, h };
}

/** Lluvia de corazones de trama a toda pantalla (al encontrar un regalo secreto). */
export function lanzarCorazones(): void {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lienzo = lienzoAPantalla('corazones-lluvia');
  if (!lienzo) return;
  const { canvas, ctx, w, h } = lienzo;
  const raiz = getComputedStyle(document.documentElement);
  const color = (v: string, defecto: string) => raiz.getPropertyValue(v).trim() || defecto;
  const colores = [color('--rojo', '#e4372c'), color('--rojo', '#e4372c'), color('--amarillo', '#f5d223'), color('--cian', '#1ba3dc')];
  const tinta = color('--tinta', '#141414');
  const N = Math.round(Math.min(90, Math.max(40, w / 12)));
  const caen = Array.from({ length: N }, (_, i) => ({
    x: Math.random() * w,
    y: -20 - Math.random() * h * 0.9,
    vy: 2.2 + Math.random() * 3.2,
    vaiven: 0.6 + Math.random() * 1.4,
    fase: Math.random() * Math.PI * 2,
    r: 6 + Math.random() * 10,
    color: colores[i % colores.length]!,
    giro: (Math.random() - 0.5) * 0.6,
  }));
  const DURACION = 3200;
  const inicio = performance.now();
  const dibujar = (ahora: number): void => {
    const t = ahora - inicio;
    ctx.clearRect(0, 0, w, h);
    const desvanecer = t > DURACION - 500 ? Math.max(0, (DURACION - t) / 500) : 1;
    ctx.globalAlpha = desvanecer;
    for (const c of caen) {
      c.y += c.vy;
      const x = c.x + Math.sin(t / 380 + c.fase) * c.vaiven * 6;
      corazon(ctx, x, c.y, c.r, c.color, c.giro + Math.sin(t / 500 + c.fase) * 0.15, tinta);
    }
    if (t < DURACION) requestAnimationFrame(dibujar);
    else canvas.remove();
  };
  requestAnimationFrame(dibujar);
}

export function lanzarTrama(origen: DOMRect): void {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const previo = document.getElementById('trama-lluvia');
  previo?.remove();

  const canvas = document.createElement('canvas');
  canvas.id = 'trama-lluvia';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(Z_TRAMA),
  });
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = origen.left + origen.width / 2;
  const cy = origen.top + origen.height / 2;
  const estiloRaiz = getComputedStyle(document.documentElement);
  const colores = ['--cian', '--amarillo', '--rojo', '--tinta'].map(
    (v) => estiloRaiz.getPropertyValue(v).trim() || '#141414',
  );

  const particulas: Particula[] = [];
  for (let i = 0; i < 70; i++) {
    const ang = Math.random() * Math.PI * 2;
    const vel = 2.2 + Math.random() * 5.5;
    particulas.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * vel,
      vy: Math.sin(ang) * vel - 1.5,
      r: 2 + Math.random() * 3.5,
      color: colores[i % colores.length]!,
      estrella: i % 5 === 0,
    });
  }

  const inicio = performance.now();
  const dibujar = (ahora: number): void => {
    const t = ahora - inicio;
    ctx.clearRect(0, 0, w, h);
    for (const p of particulas) {
      p.vy += GRAVEDAD;
      p.vx *= ROZAMIENTO;
      p.vy *= ROZAMIENTO;
      p.x += p.vx;
      p.y += p.vy;
      ctx.fillStyle = p.color;
      if (p.estrella) {
        const s = p.r * 1.6;
        ctx.fillRect(p.x - s * 0.15, p.y - s, s * 0.3, s * 2);
        ctx.fillRect(p.x - s, p.y - s * 0.15, s * 2, s * 0.3);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (t < DURACION_MS) {
      requestAnimationFrame(dibujar);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(dibujar);
}