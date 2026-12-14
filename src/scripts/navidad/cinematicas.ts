/**
 * Los guiones de las cinemáticas de Navidad: lo que pasa entre el gesto que
 * ella hizo y la carta que se abre. Cada guion monta su escena 3D sobre el
 * escenario de escena.ts; con «Saltar» todo corre hasta el cuadro final.
 * Los textos del regalo salen de su carta sellada, no de este archivo.
 */
import { BufferAttribute, BufferGeometry, Points, PointsMaterial, type Scene } from 'three';
import type { IdNavidad } from '../../data/secretos';
import { CARTA_REGALO } from '../../data/secretos';
import { abrir, type CartaLista } from '../../lib/cifrado';
import { lanzarCorazones } from '../confeti';
import { sonar } from '../sonido';
import { abrirEscena, type Escena } from './escena';
import { crearEscenario, type Escenario } from './tres/escenario';
import { letrasListas, TINTAS } from './tres/tinta';

export type Contexto = Record<string, unknown>;

/** La carta sellada de un regalo (para leer sus textos en la escena). */
export function cartaDe(id: IdNavidad): CartaLista | null {
  const dia = CARTA_REGALO[id];
  try {
    const bloques = JSON.parse(document.getElementById('cartas-selladas')?.textContent ?? '{}') as Record<string, string>;
    const bloque = bloques[String(dia)];
    return bloque ? abrir(bloque, dia) : null;
  } catch {
    return null;
  }
}

// ── Utilidades de guion ──────────────────────────────────────

export const suave = (t: number): number => 1 - (1 - t) ** 3;
export const rebote = (t: number): number => {
  const c = 1.70158 * 1.3;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
export const vaiven = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Interpola de 0 a 1 en `ms` dentro del bucle del escenario. Si la escena se
 * salta, salta al final al instante.
 */
export function tramo(esc: Escenario, e: Escena, ms: number, fn: (k: number) => void, curva = suave): Promise<void> {
  if (e.saltada() || e.reducida) {
    fn(1);
    return Promise.resolve();
  }
  return new Promise((r) => {
    let t = 0;
    const quitar = esc.alCuadro((dt) => {
      t += (dt * 1000) / ms;
      if (e.saltada()) t = 1;
      fn(curva(Math.min(1, t)));
      if (t >= 1) {
        quitar();
        r();
      }
    });
  });
}

/** Nieve de papel cayendo al fondo de la escena (puntos cuadrados de papel claro). */
export function nevada(escena: Scene, cuantos = 260, ancho = 9, alto = 7): (dt: number) => void {
  const pos = new Float32Array(cuantos * 3);
  const vel = new Float32Array(cuantos);
  for (let i = 0; i < cuantos; i++) {
    pos[i * 3] = (Math.random() - 0.5) * ancho;
    pos[i * 3 + 1] = (Math.random() - 0.5) * alto;
    pos[i * 3 + 2] = -1.5 - Math.random() * 3;
    vel[i] = 0.25 + Math.random() * 0.45;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const puntos = new Points(geo, new PointsMaterial({ color: TINTAS.papelClaro, size: 0.07, sizeAttenuation: true }));
  escena.add(puntos);
  let t = 0;
  return (dt) => {
    t += dt;
    for (let i = 0; i < cuantos; i++) {
      pos[i * 3 + 1]! -= vel[i]! * dt;
      pos[i * 3]! += Math.sin(t * 0.8 + i) * dt * 0.08;
      if (pos[i * 3 + 1]! < -alto / 2) pos[i * 3 + 1] = alto / 2;
    }
    geo.attributes.position!.needsUpdate = true;
  };
}

/** Un dibujito vuela desde el centro de la pantalla hasta su sitio en la cabecera. */
export async function volarALaCabecera(e: Escena, selector: string, dibujo: SVGSVGElement): Promise<void> {
  const destino = document.querySelector<HTMLElement>(selector);
  if (!destino || e.saltada() || e.reducida) return;
  // Si la cabecera quedó fuera de la vista (gesto en el pie o abajo en la plana), la página sube
  // detrás del velo para que se vea adónde vuela.
  const antes = destino.getBoundingClientRect();
  if (antes.bottom < 0 || antes.top > innerHeight) scrollTo({ top: 0, behavior: 'instant' });
  const caja = destino.getBoundingClientRect();
  if (caja.width === 0) return;
  dibujo.classList.add('navidad-escena__volador');
  e.capa.append(dibujo);
  // El velo se aclara para que se vea a dónde va.
  e.dialogo.classList.add('navidad-escena--transparente');
  const x = caja.left + caja.width / 2 - innerWidth / 2;
  const y = caja.top + caja.height / 2 - innerHeight / 2;
  await dibujo
    .animate(
      [
        { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 1 },
        { transform: `translate(calc(-50% + ${x * 0.6}px), calc(-50% + ${y * 0.3 - 80}px)) scale(1.6) rotate(-14deg)`, offset: 0.45 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(0.6) rotate(4deg)`, opacity: 1 },
      ],
      { duration: 1100, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
    )
    .finished.catch(() => undefined);
  sonar('clavija');
}

// ── Los guiones ───────────────────────────────────────────────

type Guion = (e: Escena, esc: Escenario, ctx: Contexto) => Promise<void>;

const GUIONES: Record<IdNavidad, { etiqueta: string; fondo?: 'noche' | 'papel' | 'chocolate'; guion: () => Promise<Guion> }> = {
  esfera: { etiqueta: 'Nuestra primera Navidad', guion: async () => (await import('./guiones/esfera')).guion },
  'bola-nieve': { etiqueta: 'Una bola de nieve', guion: async () => (await import('./guiones/bola-nieve')).guion },
  guirnalda: { etiqueta: 'Veinte luces', guion: async () => (await import('./guiones/guirnalda')).guion },
  muerdago: { etiqueta: 'Bajo el muérdago', guion: async () => (await import('./guiones/muerdago')).guion },
  trineo: { etiqueta: 'Se le cayó al trineo', guion: async () => (await import('./guiones/trineo')).guion },
  'caja-musica': { etiqueta: 'La caja de música', guion: async () => (await import('./guiones/caja-musica')).guion },
  media: { etiqueta: 'La media de Navidad', guion: async () => (await import('./guiones/media')).guion },
  chocolate: { etiqueta: 'Un chocolate caliente', fondo: 'chocolate', guion: async () => (await import('./guiones/chocolate')).guion },
};

/** Pasa la cinemática del secreto `id`. */
export async function reproducir(id: IdNavidad, ctx: Contexto = {}): Promise<void> {
  const { etiqueta, fondo, guion } = GUIONES[id];
  const [escribir] = await Promise.all([guion(), letrasListas()]);
  const e = abrirEscena({ etiqueta, ...(fondo ? { fondo } : {}) });
  const esc = crearEscenario(e.lienzo, { z: 7 });
  try {
    await escribir(e, esc, ctx);
    if (!e.saltada()) lanzarCorazones();
  } finally {
    await e.cerrar();
    esc.destruir();
  }
}
