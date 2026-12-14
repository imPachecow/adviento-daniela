/**
 * La esfera de «Nuestra primera Navidad»: una bola de vidrio pintada con la
 * plancha que ella escoja, dos bandas, la leyenda al frente y el año atrás,
 * tapa dorada y aro. Cuelga de un hilo: se mece sola y gira sobre el hilo.
 */
import { CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, type CanvasTexture } from 'three';
import type { Pintura } from '../../../lib/progreso';
import { entintar, MANO, plancha, rotular, texturaPintada, TINTAS, type Tinta } from '../tres/tinta';

export const TINTA_PINTURA: Record<Pintura, Tinta> = {
  rojo: 'rojo',
  cian: 'cian',
  amarillo: 'amarillo',
  verde: 'verde',
  naranja: 'naranja',
  'azul-noche': 'azulNoche',
};

/** En las esferas claras, bandas y letras van en rojo; en las oscuras, en amarillo. */
const CLARAS: readonly Pintura[] = ['amarillo', 'naranja'];

/** Estrellitas y copos fijos (siempre en el mismo sitio: la esfera es una sola). */
function adornos(c: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  let semilla = 29;
  const azar = (): number => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = azar() * w;
    const arriba = azar() < 0.5;
    const y = arriba ? h * (0.08 + azar() * 0.17) : h * (0.75 + azar() * 0.17);
    const r = h * (0.012 + azar() * 0.014);
    if (i % 3 === 0) {
      // Copo: tres trazos cruzados.
      c.lineWidth = r * 0.32;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        c.beginPath();
        c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        c.stroke();
      }
    } else {
      // Estrella de cuatro puntas.
      c.beginPath();
      c.moveTo(x, y - r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.quadraticCurveTo(x, y, x, y + r);
      c.quadraticCurveTo(x, y, x - r, y);
      c.quadraticCurveTo(x, y, x, y - r);
      c.fill();
    }
  }
}

function corazon(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.fill();
  c.stroke();
}

/** «Nuestra primera Navidad» → «Nuestra primera» / «Navidad». */
function partir(texto: string): [string, string] {
  const palabras = texto.trim().split(/\s+/);
  if (palabras.length < 2) return ['', texto];
  return [palabras.slice(0, -1).join(' '), palabras[palabras.length - 1]!];
}

/** La piel de la esfera (equirectangular: x = vuelta, y = de polo a polo). */
function pintarPiel(c: CanvasRenderingContext2D, w: number, h: number, pintura: Pintura, leyenda: string, anio: string): void {
  const clara = CLARAS.includes(pintura);
  const fondo = TINTAS[TINTA_PINTURA[pintura]];
  const acento = clara ? TINTAS.rojo : TINTAS.amarillo;
  c.fillStyle = fondo;
  c.fillRect(0, 0, w, h);
  adornos(c, w, h, clara ? TINTAS.rojo : TINTAS.papelClaro);
  // Dos bandas con filete de tinta.
  for (const y of [0.3, 0.7]) {
    c.fillStyle = TINTAS.tinta;
    c.fillRect(0, h * (y - 0.032), w, h * 0.064);
    c.fillStyle = acento;
    c.fillRect(0, h * (y - 0.024), w, h * 0.048);
    // Puntadas de la banda.
    c.fillStyle = TINTAS.papelClaro;
    for (let x = 0; x < w; x += w / 64) c.fillRect(x, h * y - h * 0.004, w / 160, h * 0.008);
  }
  // La leyenda al frente (u = 0.25 mira a la cámara), en dos renglones.
  const [uno, dos] = partir(leyenda);
  const tinta = clara ? TINTAS.rojo : TINTAS.papelClaro;
  const sombra = clara ? TINTAS.cian : TINTAS.rojo;
  rotular(c, uno, w * 0.25, h * 0.43, { ancho: w * 0.24, tam: h * 0.085, color: tinta, contorno: TINTAS.tinta, sombra });
  rotular(c, dos, w * 0.25, h * 0.565, { ancho: w * 0.26, tam: h * 0.13, color: tinta, contorno: TINTAS.tinta, sombra });
  // El año, atrás, entre dos corazones.
  rotular(c, anio, w * 0.75, h * 0.5, { ancho: w * 0.2, tam: h * 0.16, color: acento, contorno: TINTAS.tinta, sombra });
  c.fillStyle = TINTAS.rojo;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = h * 0.006;
  corazon(c, w * 0.62, h * 0.5, h * 0.035);
  corazon(c, w * 0.88, h * 0.5, h * 0.035);
  // A los lados, la fecha a mano.
  for (const x of [0.5, 0, 1]) rotular(c, '25 · XII', w * x, h * 0.5, { ancho: w * 0.1, tam: h * 0.06, familia: MANO, color: tinta });
}

export interface Esfera {
  /** El hilo con todo lo que cuelga (se mece alrededor del aro). */
  colgante: Group;
  /** La esfera con su tapa (gira sobre el hilo). */
  bola: Group;
  pintar(p: Pintura): void;
  /** Mece el colgante: péndulo amortiguado más un vaivén suave de aire. */
  mecer(dt: number, t: number): void;
  /** Un empujón al péndulo (al soltarla, al pintarla). */
  empujar(fuerza: number): void;
}

export function crearEsfera(op: { leyenda: string; anio: string; pintura: Pintura }): Esfera {
  let pintura = op.pintura;
  const ANCHO = 2048;
  const ALTO = 1024;
  const piel: CanvasTexture = texturaPintada(ANCHO, ALTO, (c, w, h) => pintarPiel(c, w, h, pintura, op.leyenda, op.anio));

  const bola = new Group();
  bola.add(new Mesh(new SphereGeometry(1, 72, 48), plancha('#ffffff', { mapa: piel, brillo: true, trama: 5 })));
  const tapa = new Mesh(new CylinderGeometry(0.21, 0.25, 0.26, 28, 1), plancha('amarillo', { brillo: true }));
  tapa.position.y = 1.02;
  const filete = new Mesh(new TorusGeometry(0.25, 0.035, 10, 32), plancha('amarillo'));
  filete.rotation.x = Math.PI / 2;
  filete.position.y = 0.9;
  const aro = new Mesh(new TorusGeometry(0.11, 0.03, 10, 28), plancha('amarillo', { brillo: true }));
  aro.position.y = 1.25;
  bola.add(tapa, filete, aro);
  entintar(bola, 0.75);

  const hilo = new Mesh(new CylinderGeometry(0.012, 0.012, 4, 6), plancha('tinta'));
  hilo.userData.sinContorno = true;

  // El colgante gira alrededor del aro: la esfera cuelga por debajo.
  const colgante = new Group();
  colgante.position.y = 1.3;
  bola.position.y = -1.3;
  hilo.position.y = 2;
  colgante.add(bola, hilo);

  let vaiven = 0;
  let velocidad = 0;

  return {
    colgante,
    bola,
    pintar(p) {
      if (p === pintura) return;
      pintura = p;
      const c = (piel.image as HTMLCanvasElement).getContext('2d')!;
      pintarPiel(c, ANCHO, ALTO, pintura, op.leyenda, op.anio);
      piel.needsUpdate = true;
      velocidad += 0.6;
    },
    mecer(dt, t) {
      velocidad += -vaiven * 9 * dt;
      velocidad *= Math.exp(-dt * 0.9);
      vaiven += velocidad * dt;
      colgante.rotation.z = vaiven + Math.sin(t * 1.3) * 0.035;
      colgante.rotation.x = Math.sin(t * 0.9 + 1) * 0.02;
    },
    empujar(fuerza) {
      velocidad += fuerza;
    },
  };
}

/** La esfera en su carta: cuelga, se mece, gira con el dedo y se puede repintar. */
export async function montarEsfera(
  lienzo: HTMLCanvasElement,
  op: { leyenda: string; anio: string; pintura: Pintura },
): Promise<{ pintar(p: Pintura): void; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }] = await Promise.all([import('../tres/escenario'), import('../tres/giro'), import('../tres/tinta')]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 4.9, y: 0 });
  const esfera = crearEsfera(op);
  esfera.colgante.position.y = 1.12;
  // Al abrirla, enseña la leyenda de frente con una media vuelta.
  esfera.bola.rotation.y = -Math.PI * 0.6;
  esc.escena.add(esfera.colgante);
  const giro = girarConDedo(lienzo, esfera.bola, { eje: 'y', giroLibre: 0.18, alSoltar: () => esfera.empujar(0.25) });
  let llegada = 0;
  esc.alCuadro((dt, t) => {
    if (llegada < 1) {
      llegada = Math.min(1, llegada + dt / 1.4);
      const e = 1 - (1 - llegada) ** 3;
      esfera.bola.rotation.y = -Math.PI * 0.6 * (1 - e);
    } else giro.actualizar(dt);
    esfera.mecer(dt, t);
  });
  return { pintar: (p) => esfera.pintar(p), foto: () => esc.foto() };
}
