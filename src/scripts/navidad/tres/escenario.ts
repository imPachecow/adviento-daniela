/**
 * El escenario de un objeto 3D: lienzo, cámara, dos luces que dan los tres
 * escalones de la plancha y un bucle que solo dibuja cuando el lienzo se ve.
 * Se desmonta solo cuando el lienzo sale del documento (la carta se cierra).
 */
import { AmbientLight, DirectionalLight, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { liberar } from './tinta';

export interface Escenario {
  escena: Scene;
  camara: PerspectiveCamera;
  lienzo: HTMLCanvasElement;
  /** Se llama en cada cuadro con el paso (s) y el tiempo total (s). */
  alCuadro(fn: (dt: number, t: number) => void): () => void;
  /** Dibuja un cuadro ya (para fotos y para movimiento reducido). */
  dibujar(): void;
  /** El cuadro actual como PNG. */
  foto(): Promise<Blob | null>;
  destruir(): void;
}

/** ¿Se puede pintar en 3D aquí? */
export function hay3D(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function crearEscenario(lienzo: HTMLCanvasElement, op: { fov?: number; z?: number; y?: number } = {}): Escenario {
  const renderer = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));

  const escena = new Scene();
  const camara = new PerspectiveCamera(op.fov ?? 32, 1, 0.1, 100);
  camara.position.set(0, op.y ?? 0, op.z ?? 6);
  camara.lookAt(0, 0, 0);
  // Luz de imprenta: ambiente fijo y una clave desde arriba a la izquierda (ver tinta.ts).
  escena.add(new AmbientLight(0xffffff, 0.97));
  const clave = new DirectionalLight(0xffffff, 2.17);
  clave.position.set(-3, 4, 5);
  escena.add(clave);

  const funciones = new Set<(dt: number, t: number) => void>();
  let visible = true;
  let destruido = false;
  let pedido = 0;
  let antes = performance.now();
  let total = 0;

  function medir(): void {
    const ancho = Math.max(1, Math.round(lienzo.clientWidth));
    const alto = Math.max(1, Math.round(lienzo.clientHeight));
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  }

  function dibujar(): void {
    if (destruido) return;
    renderer.render(escena, camara);
  }

  function cuadro(ahora: number): void {
    pedido = 0;
    if (destruido) return;
    if (!lienzo.isConnected) {
      destruir();
      return;
    }
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    if (visible && document.visibilityState === 'visible') {
      total += dt;
      for (const fn of funciones) fn(dt, total);
      dibujar();
    }
    pedido = requestAnimationFrame(cuadro);
  }

  const tamano = new ResizeObserver(medir);
  tamano.observe(lienzo);
  const vista = new IntersectionObserver(([e]) => {
    visible = Boolean(e?.isIntersecting);
    antes = performance.now();
  });
  vista.observe(lienzo);
  medir();
  pedido = requestAnimationFrame(cuadro);

  function destruir(): void {
    if (destruido) return;
    destruido = true;
    if (pedido) cancelAnimationFrame(pedido);
    tamano.disconnect();
    vista.disconnect();
    funciones.clear();
    liberar(escena);
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return {
    escena,
    camara,
    lienzo,
    alCuadro(fn) {
      funciones.add(fn);
      return () => funciones.delete(fn);
    },
    dibujar,
    foto: () =>
      new Promise((r) => {
        dibujar();
        lienzo.toBlob((b) => r(b), 'image/png');
      }),
    destruir,
  };
}
