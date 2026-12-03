/**
 * Lluvia de trama Ben-Day al asentar la última plancha de una viñeta ganada.
 */

const DURACION_MS = 1400;
const GRAVEDAD = 0.42;
const ROZAMIENTO = 0.992;
const Z_TRAMA = 35;

type Particula = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  estrella: boolean;
};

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