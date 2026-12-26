/**
 * El ramo de Navidad (día 25): lirios blancos y rosados, rosas inglesas y
 * peonías, con eucalipto y nubecitas de paniculata, envuelto en una hoja de la
 * propia plana y atado con una cinta roja que lleva su tarjetica.
 *
 * Florece en una coreografía: el ramo llega, los botones asoman en la punta de
 * cada tallo y se abren por anillos (las rosas capa por capa, las peonías se
 * esponjan, los lirios abren los pétalos, los enroscan hacia atrás y sacan los
 * estambres); al final se anuda la cinta y cae la tarjeta. Después se mece.
 *
 * Rendimiento (iPhone): cada clase de pieza es un solo InstancedMesh. Los
 * pétalos se doblan en el sombreador (curvatura por instancia), así que abrir
 * una flor solo cambia una matriz y dos números por pétalo. El contorno de los
 * pétalos se dibuja con sus bordes de UV, de grosor fijo en pantalla; los
 * cuerpos cerrados (tallos, cinta, tarjeta) llevan el contorno de la casa.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  Quaternion,
  RepeatWrapping,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type CanvasTexture,
  type DataTexture,
  type Ray,
  type Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { movimientoReducido } from '../../imprenta';
import { entintar, MANO, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

// ── Colores de las flores (mezclas de plancha) ───────────────────

const COLOR = {
  lirioBlanco: '#f6f1e4',
  lirioRosa: '#e2507f',
  botonBlanco: '#dfe7b8',
  botonRosa: '#e9b3c4',
  rosa: '#f2adb2',
  peonia: '#ef8a86',
  hoja: '#3d9a46',
  eucalipto: '#86ad9c',
  antera: '#b4521d',
  filamento: '#e7eec4',
  estigma: '#9cbf5a',
  paniculata: '#f7f4ea',
  seda: '#f6cdd0',
} as const;

// ── Material de lámina (pétalos, hojas y papel) ──────────────────

/** Dibujo de la cara de la lámina: manchas del lirio, garganta, degradados. */
const PATRON = { liso: 0, lirioBlanco: 1, lirioRosa: 2, rosa: 3, peonia: 4, hoja: 5 } as const;
type Patron = (typeof PATRON)[keyof typeof PATRON];

/** Fracción del largo del pétalo que forma la base; el resto es la punta (cada tramo con su curvatura). */
const TRAMO_BASE = 0.45;

interface OpLamina {
  color: string;
  patron?: Patron;
  /** Doblar en el sombreador (láminas instanciadas con aCurva y aForma). */
  doblar?: boolean;
  /** Bordes con tinta: izquierda y derecha (u = 0, 1), base y punta (v = 0, 1). */
  bordes?: [boolean, boolean, boolean, boolean];
  mapa?: CanvasTexture | null;
  /** Cuánto oscurece la trama en la sombra. */
  fuerza?: number;
}

/** Los tres escalones de luz de la plancha de la casa (se toman prestados de una plancha). */
let escalonesRamo: DataTexture | null = null;
function escalones(): DataTexture {
  if (!escalonesRamo) {
    const prestada = plancha('papel');
    escalonesRamo = prestada.gradientMap as DataTexture;
    prestada.dispose();
  }
  return escalonesRamo;
}

const PINTA_PATRON: Record<Patron, string> = {
  [PATRON.liso]: '',
  // Garganta verde limón, nervio central y manchas rosa vino.
  [PATRON.lirioBlanco]: `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.45), (1.0 - smoothstep(0.0, 0.3, p.y)) * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.62), smoothstep(0.93, 1.0, centro) * (1.0 - smoothstep(0.2, 0.75, p.y)) * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.06, 0.2), manchas(p) * 0.9);`,
  // Estrella fucsia con el filo blanco, banda central honda y manchas.
  [PATRON.lirioRosa]: `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.05, 0.25), smoothstep(0.86, 1.0, centro) * (1.0 - smoothstep(0.3, 0.92, p.y)) * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.93, 0.89), 1.0 - smoothstep(0.16, 0.42, centro));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.85, 0.6), (1.0 - smoothstep(0.0, 0.16, p.y)) * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.02, 0.14), manchas(p) * 0.85);`,
  // Más honda hacia la base, el filo casi blanco.
  [PATRON.rosa]: `
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.68, 0.7), (1.0 - smoothstep(0.0, 0.45, p.y)) * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.99, 0.9, 0.86), smoothstep(0.82, 1.0, p.y) * 0.5);`,
  [PATRON.peonia]: `
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.62, 0.66), (1.0 - smoothstep(0.0, 0.4, p.y)) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.99, 0.84, 0.8), smoothstep(0.7, 1.0, p.y) * 0.55);`,
  // Nervio central más claro.
  [PATRON.hoja]: `
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.06, smoothstep(0.92, 1.0, centro) * 0.8);`,
};

const DOBLAR_DECLARA = `
  attribute vec2 aCurva;
  attribute vec2 aForma;
  uniform float uS0;
  vec2 arcoYZ(float k, float s) {
    if (abs(k) < 1e-3) return vec2(s, 0.0);
    return vec2(sin(k * s) / k, (1.0 - cos(k * s)) / k);
  }`;

// Cada sección transversal del pétalo gira con el ángulo acumulado a lo largo:
// la normal original, girada igual, sigue siendo la normal exacta.
const DOBLAR_NORMAL = `
  vec3 objectNormal = vec3(normal);
  float sP = position.y;
  float kb = aCurva.x;
  float kt = aCurva.y;
  float sB = min(sP, uS0);
  float sT = max(sP - uS0, 0.0);
  float angA = kb * uS0;
  float ang = sP > uS0 ? angA + kt * sT : kb * sB;
  objectNormal.x /= max(aForma.x, 0.05);
  objectNormal = normalize(objectNormal);
  objectNormal = vec3(objectNormal.x, objectNormal.y * cos(ang) - objectNormal.z * sin(ang), objectNormal.y * sin(ang) + objectNormal.z * cos(ang));`;

const DOBLAR_POSICION = `
  vec2 medio = arcoYZ(kb, sB);
  if (sP > uS0) {
    vec2 q = arcoYZ(kt, sT);
    float c = cos(angA);
    float s = sin(angA);
    medio = arcoYZ(kb, uS0) + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  }
  float zc = position.z * aForma.y;
  vec3 transformed = vec3(position.x * aForma.x, medio.x - zc * sin(ang), medio.y + zc * cos(ang));
  vPet = uv;`;

const FRAGMENTO_DECLARA = `
  varying vec2 vPet;
  uniform float uTrama;
  uniform float uFuerza;
  uniform vec3 uTinta;
  uniform float uGrosor;
  uniform vec4 uBordes;
  float azar(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  /** Manchitas del lirio en la garganta: una celda de cada dos lleva su punto. */
  float manchas(vec2 p) {
    vec2 g = vec2(p.x * 9.0, p.y * 26.0);
    vec2 c = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = azar(c);
    vec2 o = (vec2(fract(h * 7.13), fract(h * 3.71)) - 0.5) * 0.45;
    float r = 0.13 + 0.16 * fract(h * 11.7);
    float d = length((f - o) * vec2(1.0, 0.8));
    float zona = smoothstep(0.06, 0.14, p.y) * (1.0 - smoothstep(0.42, 0.6, p.y)) * (1.0 - smoothstep(0.22, 0.34, abs(p.x - 0.5)));
    return step(0.42, h) * (1.0 - smoothstep(r - 0.06, r + 0.04, d)) * zona;
  }`;

// La misma plancha que tinta.ts (toon + trama Ben-Day en la sombra) y, encima, el contorno por los bordes de UV.
const FRAGMENTO_FINAL = `
  float luzBase = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001);
  float luz = dot(outgoingLight, vec3(0.299, 0.587, 0.114)) / luzBase;
  float sombra = clamp(1.0 - luz, 0.0, 1.0);
  vec2 q = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678) * (gl_FragCoord.xy / uTrama);
  float radio = sqrt(sombra) * 0.66;
  float punto = 1.0 - smoothstep(radio - 0.07, radio + 0.07, length(fract(q) - 0.5));
  vec3 base = diffuseColor.rgb * mix(1.0, 0.92, step(0.3, sombra));
  vec3 color = mix(base, base * uTinta * 2.2, punto * uFuerza);
  float du = fwidth(vPet.x);
  float dv = fwidth(vPet.y);
  float d = 1e4;
  if (uBordes.x > 0.5) d = min(d, vPet.x / max(du, 1e-5));
  if (uBordes.y > 0.5) d = min(d, (1.0 - vPet.x) / max(du, 1e-5));
  if (uBordes.z > 0.5) d = min(d, vPet.y / max(dv, 1e-5));
  if (uBordes.w > 0.5) d = min(d, (1.0 - vPet.y) / max(dv, 1e-5));
  float linea = 1.0 - smoothstep(uGrosor - 0.55, uGrosor + 0.55, d);
  color = mix(color, uTinta, linea);
  gl_FragColor = vec4(color, diffuseColor.a);`;

/**
 * Material de lámina: toon de tres escalones con trama en la sombra (igual que
 * plancha()), bordes de tinta por UV y, si `doblar`, la curvatura por
 * instancia: cada pétalo es una tira que se curva en dos tramos (base y punta),
 * así se cierra en botón o se enrosca hacia atrás como un lirio abierto.
 */
function lamina(op: OpLamina): MeshToonMaterial {
  const m = new MeshToonMaterial({ color: new Color(op.color), gradientMap: escalones(), map: op.mapa ?? null, side: DoubleSide });
  const patron = op.patron ?? PATRON.liso;
  const bordes = op.bordes ?? [true, true, false, true];
  const fuerza = op.fuerza ?? 0.6;
  const doblar = op.doblar ?? false;
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTrama = { value: 4.6 * dpr };
    shader.uniforms.uFuerza = { value: fuerza };
    shader.uniforms.uTinta = { value: new Color(TINTAS.tinta) };
    shader.uniforms.uGrosor = { value: 1.25 * dpr };
    shader.uniforms.uBordes = { value: bordes.map((b) => (b ? 1 : 0)) };
    shader.uniforms.uS0 = { value: TRAMO_BASE };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying vec2 vPet;\n${doblar ? DOBLAR_DECLARA : ''}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', doblar ? DOBLAR_NORMAL : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', doblar ? DOBLAR_POSICION : 'vec3 transformed = vec3(position);\nvPet = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAGMENTO_DECLARA}\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 p = vPet;
          float centro = 1.0 - abs(p.x - 0.5) * 2.0;
          ${PINTA_PATRON[patron]}
        }`,
      )
      .replace('#include <opaque_fragment>', FRAGMENTO_FINAL);
  };
  m.customProgramCacheKey = () => `ramo-lamina-${patron}-${bordes.join('')}-${fuerza}-${doblar}-${op.mapa ? 'mapa' : ''}`;
  return m;
}

// ── Geometría de las láminas ─────────────────────────────────────

interface OpPetalo {
  /** Anchura relativa (0–1) a lo largo del pétalo, t ∈ [0, 1]. */
  perfil: (t: number) => number;
  /** Cuánto se ahueca a lo ancho (z hacia la cara interior). */
  copa: number;
  /** Ondas en el filo (peonías). */
  volante?: number;
  nu?: number;
  nv?: number;
}

/**
 * Un pétalo de largo 1 y ancho máximo 1 (escala y forma por instancia):
 * y = a lo largo (de la base a la punta), x = a lo ancho, z = la copa.
 * uv: u de filo a filo, v de la base a la punta.
 */
function geometriaPetalo(op: OpPetalo): BufferGeometry {
  const nu = op.nu ?? 8;
  const nv = op.nv ?? 16;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv;
    const w = op.perfil(t) * 0.5;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      let z = op.copa * (2 * u - 1) ** 2 * 0.5;
      if (op.volante) z += op.volante * Math.sin(u * Math.PI * 7 + t * 5) * Math.max(0, t - 0.45) * (0.4 + Math.abs(2 * u - 1));
      pos.push((u - 0.5) * 2 * w, t, z);
      uv.push(u, t);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + nu + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const PERFIL = {
  // Lanceolado y en punta, más ancho hacia el primer tercio, con su uña en la base.
  lirio: (t: number) => Math.max(0.12, Math.sin(Math.PI * Math.min(1, t) ** 0.72)),
  // Ancho arriba y redondo.
  rosa: (t: number) => Math.max(0.16, Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, t) ** 1.45)))),
  peonia: (t: number) => Math.max(0.14, Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, t) ** 1.25)))),
  hoja: (t: number) => Math.sin(Math.PI * Math.min(1, t) ** 0.85),
  eucalipto: (t: number) => Math.sqrt(Math.max(0, Math.sin(Math.PI * t))),
} as const;

/** Un InstancedMesh de láminas que se doblan, con sus atributos por instancia. */
interface Laminas {
  malla: InstancedMesh;
  curva: InstancedBufferAttribute;
  forma: InstancedBufferAttribute;
}

function laminas(geo: BufferGeometry, cuantas: number, material: MeshToonMaterial): Laminas {
  const curva = new InstancedBufferAttribute(new Float32Array(cuantas * 2), 2);
  const forma = new InstancedBufferAttribute(new Float32Array(cuantas * 2).fill(1), 2);
  geo.setAttribute('aCurva', curva);
  geo.setAttribute('aForma', forma);
  const malla = new InstancedMesh(geo, material, cuantas);
  malla.frustumCulled = false;
  malla.userData.sinContorno = true;
  return { malla, curva, forma };
}

// ── Las flores ───────────────────────────────────────────────────

type ClaseFlor = 'lirio' | 'boton' | 'rosa' | 'peonia';

interface Flor {
  clase: ClaseFlor;
  /** Punta de su tallo y hacia dónde mira. */
  pos: Vector3;
  dir: Vector3;
  base: Quaternion;
  tam: number;
  /** Segundos desde el comienzo en que asoma el botón y en que empieza a abrir. */
  asoma: number;
  abre: number;
  dura: number;
  fase: number;
  /** Sacudida al tocarla (muelle amortiguado). */
  rebote: number;
  velRebote: number;
  /** Esfera de toque, en coordenadas del ramo. */
  toque: Sphere;
}

/** Un pétalo: dónde va en su flor y cómo pasa de cerrado a abierto. */
interface Petalo {
  flor: number;
  /** Índice dentro de su InstancedMesh. */
  i: number;
  azimut: number;
  radio: number;
  alto: number;
  largo: number;
  /** Ancho relativo y copa: cerrado → abierto (cerrado se ahueca y se solapa con los vecinos). */
  ancho: [number, number];
  copa: [number, number];
  /** Inclinación desde el eje de la flor (rad): cerrado → abierto. */
  inclinacion: [number, number];
  /** Doblez total de la base y de la punta (rad sobre cada tramo): cerrado → abierto. */
  base: [number, number];
  punta: [number, number];
  /** Retraso dentro de la floración de su flor (fracción de su duración). */
  retraso: number;
  /** Giro sobre su propio largo. */
  giro: number;
}

/** Una pieza rígida que acompaña a su flor (estambres, anteras, estigmas). */
interface Pieza {
  flor: number;
  i: number;
  local: Matrix4;
  /** Crece cuando la floración pasa de esta fracción. */
  desde: number;
  /** Se estira a lo largo (estambres) o crece entera (anteras, estigmas). */
  estirar: boolean;
}

interface Anillo {
  n: number;
  largo: number;
  ancho: number;
  incl: [number, number];
  base: [number, number];
  punta: [number, number];
  radio: number;
}

// Rosa inglesa: copa llena de pétalos; los de afuera se abren y doblan el filo, el centro sigue apretado.
const ANILLOS_ROSA: readonly Anillo[] = [
  { n: 5, largo: 0.27, ancho: 1.05, incl: [0.18, 1.2], base: [1.3, 0.62], punta: [0.5, -0.75], radio: 0.03 },
  { n: 6, largo: 0.25, ancho: 1.0, incl: [0.1, 0.82], base: [1.5, 0.9], punta: [0.6, -0.25], radio: 0.026 },
  { n: 6, largo: 0.22, ancho: 0.95, incl: [0.04, 0.5], base: [1.7, 1.25], punta: [0.6, 0.15], radio: 0.022 },
  { n: 6, largo: 0.18, ancho: 0.92, incl: [-0.02, 0.26], base: [1.9, 1.6], punta: [0.7, 0.5], radio: 0.016 },
  { n: 5, largo: 0.12, ancho: 0.9, incl: [-0.12, 0.02], base: [2.2, 2.0], punta: [0.8, 0.7], radio: 0.01 },
];

// Peonía: una bola de volantes que se esponja.
const ANILLOS_PEONIA: readonly Anillo[] = [
  { n: 6, largo: 0.33, ancho: 1.0, incl: [0.12, 1.08], base: [1.4, 0.7], punta: [0.4, -0.7], radio: 0.035 },
  { n: 8, largo: 0.3, ancho: 0.92, incl: [0.06, 0.76], base: [1.6, 1.0], punta: [0.5, -0.2], radio: 0.03 },
  { n: 8, largo: 0.26, ancho: 0.88, incl: [0.02, 0.5], base: [1.8, 1.35], punta: [0.6, 0.2], radio: 0.024 },
  { n: 8, largo: 0.21, ancho: 0.86, incl: [-0.04, 0.28], base: [2.0, 1.7], punta: [0.7, 0.5], radio: 0.018 },
  { n: 7, largo: 0.15, ancho: 0.84, incl: [-0.12, 0.08], base: [2.3, 2.1], punta: [0.8, 0.8], radio: 0.012 },
];

// ── Tiempo ───────────────────────────────────────────────────────

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const tramo = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
const suave = (t: number): number => t * t * (3 - 2 * t);
const salida = (t: number): number => 1 - (1 - t) ** 3;
/** Entra pasándose un poco y vuelve (ease-out-back). */
const rebote = (t: number): number => {
  const c1 = 1.96;
  const c3 = c1 + 1;
  return t <= 0 ? 0 : t >= 1 ? 1 : 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

/** Azar con semilla: el ramo es siempre el mismo. */
function semilla(n: number): () => number {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── El papel de la plana y la tarjeta ────────────────────────────

function corazon(c: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  c.beginPath();
  c.moveTo(cx, cy + r);
  c.bezierCurveTo(cx - r * 1.7, cy - r * 0.2, cx - r * 0.7, cy - r * 1.4, cx, cy - r * 0.45);
  c.bezierCurveTo(cx + r * 0.7, cy - r * 1.4, cx + r * 1.7, cy - r * 0.2, cx, cy + r);
}

/** La hoja de periódico del envoltorio: columnas, viñetas y el titular de la edición extraordinaria. */
function pintarPeriodico(c: CanvasRenderingContext2D, w: number, h: number): void {
  const al = semilla(25);
  c.fillStyle = TINTAS.papel;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) {
    c.fillStyle = al() > 0.5 ? 'rgba(20,20,20,0.05)' : 'rgba(255,255,255,0.18)';
    c.fillRect(al() * w, al() * h, 1.5, 1.5);
  }
  const col = w / 6;
  const titulares = ['EDICIÓN EXTRAORDINARIA', '¡FELIZ NAVIDAD!', '25 · XII · 2026'];
  for (let k = 0; k < 6; k++) {
    const x0 = k * col + col * 0.08;
    const ancho = col * 0.84;
    let y = h * 0.08;
    if (k % 2 === 0) {
      rotular(c, titulares[k / 2]!, x0 + ancho / 2, y + h * 0.04, { ancho, tam: h * 0.07, color: TINTAS.tinta, sombra: k === 2 ? TINTAS.rojo : TINTAS.cian });
      y += h * 0.12;
    } else {
      // Una viñeta de color con su trama y un corazón.
      const alto = h * 0.26;
      c.fillStyle = [TINTAS.cian, TINTAS.amarillo, TINTAS.rojo][k % 3]!;
      c.fillRect(x0, y, ancho, alto);
      c.fillStyle = 'rgba(20,20,20,0.28)';
      for (let yy = y + 4; yy < y + alto; yy += 7) for (let xx = x0 + (Math.floor(yy / 7) % 2) * 3.5; xx < x0 + ancho; xx += 7) c.fillRect(xx, yy, 2.2, 2.2);
      c.strokeStyle = TINTAS.tinta;
      c.lineWidth = 3;
      c.strokeRect(x0, y, ancho, alto);
      c.fillStyle = TINTAS.papelClaro;
      corazon(c, x0 + ancho / 2, y + alto / 2, alto * 0.22);
      c.fill();
      c.stroke();
      y += alto + h * 0.05;
    }
    // Renglones de letra menuda.
    c.fillStyle = 'rgba(20,20,20,0.55)';
    while (y < h * 0.95) {
      c.fillRect(x0, y, ancho * (al() > 0.86 ? 0.55 : 0.92 + al() * 0.08), h * 0.011);
      y += h * 0.028;
      if (al() > 0.93) y += h * 0.03;
    }
  }
  c.fillStyle = TINTAS.tinta;
  for (let k = 1; k < 6; k++) c.fillRect(k * col - 1, h * 0.06, 2, h * 0.9);
}

/** La tarjetica que cuelga de la cinta: la dedicatoria (partida en el «·») y la firma. */
function pintarTarjeta(c: CanvasRenderingContext2D, w: number, h: number, tarjeta: string, firma: string): void {
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = TINTAS.rojo;
  c.lineWidth = w * 0.03;
  c.strokeRect(w * 0.05, h * 0.07, w * 0.9, h * 0.86);
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.008;
  c.strokeRect(w * 0.085, h * 0.12, w * 0.83, h * 0.76);
  const [uno = tarjeta, dos = ''] = tarjeta.split('·').map((x) => x.trim());
  rotular(c, uno, w / 2, h * 0.34, { ancho: w * 0.78, tam: h * 0.17, familia: MANO, color: TINTAS.tinta });
  if (dos) rotular(c, dos, w / 2, h * 0.54, { ancho: w * 0.6, tam: h * 0.15, color: TINTAS.rojo, sombra: TINTAS.cian });
  rotular(c, firma, w * 0.6, h * 0.75, { ancho: w * 0.5, tam: h * 0.13, familia: MANO, color: TINTAS.rojo });
  c.fillStyle = TINTAS.rojo;
  corazon(c, w * 0.24, h * 0.74, h * 0.06);
  c.fill();
}

// ── El envoltorio ────────────────────────────────────────────────

interface OpCono {
  abajo: number;
  arriba: number;
  rAbajo: number;
  rArriba: number;
  /** Cuánto baja el borde por delante (para que las flores se vean de frente). */
  caida: number;
  pliegues: number;
  onda: number;
  vueltas: number;
}

/**
 * Un cono de papel con pliegues y el borde de arriba ondulado y más bajo por
 * delante. Por debajo de la mitad es de revolución (ahí va la cinta).
 * uv: u alrededor (repetida `vueltas` veces), v de abajo arriba.
 */
function geometriaCono(op: OpCono): BufferGeometry {
  const nu = 96;
  const nv = 16;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const a = u * Math.PI * 2;
      const borde = suave(tramo(v, 0.55, 1));
      const y = lerp(op.abajo, op.arriba, v) - (op.caida * (Math.cos(a) * 0.5 + 0.5) - op.onda * Math.sin(a * 5 + 0.6) * 0.5) * borde;
      const abre = v ** 1.35;
      const r = lerp(op.rAbajo, op.rArriba, abre) * (1 + 0.07 * Math.sin(a * op.pliegues) * abre);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
      uv.push(u * op.vueltas, v);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + nu + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const CONO: OpCono = { abajo: -1.95, arriba: 0.55, rAbajo: 0.15, rArriba: 1.05, caida: 0.55, pliegues: 9, onda: 0.12, vueltas: 2 };
const SEDA: OpCono = { abajo: -0.9, arriba: 0.9, rAbajo: 0.25, rArriba: 1.12, caida: 0.62, pliegues: 13, onda: 0.2, vueltas: 1 };

/** Radio del cono de fuera a la altura y (por debajo de la mitad, donde es de revolución). */
function radioCono(y: number): number {
  const v = (y - CONO.abajo) / (CONO.arriba - CONO.abajo);
  return lerp(CONO.rAbajo, CONO.rArriba, v ** 1.35);
}

/** El moño rojo (orejas, colas y nudo en una sola malla). */
function crearMono(): Mesh {
  const partes: BufferGeometry[] = [];
  for (const lado of [-1, 1]) {
    const oreja = new TorusGeometry(0.15, 0.04, 8, 22);
    oreja.scale(1.25, 0.72, 0.55);
    oreja.rotateZ(lado * 0.35);
    oreja.translate(lado * 0.17, 0.02, 0);
    partes.push(oreja);
    const cola = new BoxGeometry(0.075, 0.42, 0.018, 1, 6, 1);
    const p = cola.attributes.position as BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const t = 0.5 - p.getY(k) / 0.42;
      p.setX(k, p.getX(k) + lado * t * 0.1);
      p.setZ(k, p.getZ(k) + Math.sin(t * 3) * 0.03);
    }
    cola.computeVertexNormals();
    cola.rotateZ(lado * 0.28);
    cola.translate(lado * 0.1, -0.22, 0.01);
    partes.push(cola);
  }
  const nudo = new SphereGeometry(0.065, 14, 10);
  nudo.scale(1, 0.85, 0.7);
  partes.push(nudo);
  const mono = new Mesh(mergeGeometries(partes.map((g) => g.toNonIndexed())), plancha('rojo', { brillo: true }));
  entintar(mono, 0.5);
  return mono;
}

// ── El ramo ──────────────────────────────────────────────────────

/** Duración de la coreografía completa (s). */
const FIN = 7.2;

export interface Ramo {
  grupo: Group;
  /** Avanza la coreografía (dt) y el vaivén (reloj). */
  actualizar(dt: number, reloj: number): void;
  /** Vuelve a florecer desde el principio; `rapido` la acorta. */
  florecer(rapido?: boolean): void;
  /** Lleva la coreografía al final. */
  terminar(): void;
  /** Un toque (rayo en coordenadas del mundo): la flor o la tarjeta de debajo se sacude. */
  tocar(rayo: Ray): boolean;
  florecido(): boolean;
}

export function crearRamo(op: { tarjeta: string; firma: string }): Ramo {
  const al = semilla(1225);
  const grupo = new Group();
  // Envoltorio, tallos y flores llegan juntos; la cinta y la tarjeta, al final.
  const cuerpo = new Group();
  grupo.add(cuerpo);

  const m4 = new Matrix4();
  const q = new Quaternion();
  const v = new Vector3();
  const escala = new Vector3();
  const ARRIBA = new Vector3(0, 1, 0);

  // ── Envoltorio: periódico por fuera y papel de seda rosado por dentro.
  const periodico = texturaPintada(1024, 512, pintarPeriodico);
  periodico.wrapS = RepeatWrapping;
  const fuera = new Mesh(geometriaCono(CONO), lamina({ color: '#ffffff', mapa: periodico, bordes: [false, false, false, true], fuerza: 0.5 }));
  const seda = new Mesh(geometriaCono(SEDA), lamina({ color: COLOR.seda, bordes: [false, false, false, true], fuerza: 0.45 }));
  cuerpo.add(seda, fuera);

  // ── Dónde va cada flor y hacia dónde mira.
  const flores: Flor[] = [];
  const flor = (clase: ClaseFlor, p: [number, number, number], d: [number, number, number], tam: number, asoma: number, abre: number): void => {
    const pos = new Vector3(...p);
    const dir = new Vector3(...d).normalize();
    flores.push({
      clase,
      pos,
      dir,
      base: new Quaternion().setFromUnitVectors(ARRIBA, dir),
      tam,
      asoma,
      abre,
      dura: clase === 'lirio' ? 2.6 : clase === 'peonia' ? 2.4 : 2.2,
      fase: al() * Math.PI * 2,
      rebote: 0,
      velRebote: 0,
      toque: new Sphere(pos.clone().addScaledVector(dir, 0.1 * tam), (clase === 'boton' ? 0.16 : 0.34) * tam),
    });
  };
  // Lirios (los protagonistas), arriba y al frente; blancos y rosados alternados.
  flor('lirio', [0.02, 1.08, 0.42], [0.02, 0.62, 0.8], 1.3, 0.9, 2.6);
  flor('lirio', [-0.7, 0.9, 0.24], [-0.62, 0.6, 0.48], 1.22, 1.0, 2.95);
  flor('lirio', [0.7, 0.94, 0.18], [0.6, 0.62, 0.45], 1.22, 1.05, 3.15);
  flor('lirio', [0.3, 1.42, -0.24], [0.25, 0.92, 0.12], 1.18, 1.15, 3.4);
  flor('lirio', [-0.38, 1.38, -0.3], [-0.28, 0.92, 0.0], 1.18, 1.2, 3.6);
  flor('lirio', [0.08, 0.58, 0.9], [0.02, 0.32, 1.0], 1.1, 1.25, 3.8);
  flor('lirio', [0.05, 1.02, -0.8], [0.0, 0.6, -0.8], 1.18, 1.3, 3.9);
  // Botones de lirio que todavía no abren, asomando por encima.
  flor('boton', [-0.12, 1.8, -0.06], [-0.12, 1, 0.05], 1.15, 1.35, Infinity);
  flor('boton', [0.55, 1.68, -0.36], [0.28, 1, -0.12], 1.05, 1.45, Infinity);
  flor('boton', [-0.72, 1.5, -0.42], [-0.35, 1, -0.15], 1.0, 1.5, Infinity);
  // Rosas inglesas entre los lirios.
  flor('rosa', [-0.44, 0.5, 0.64], [-0.42, 0.42, 0.8], 1.3, 0.95, 1.7);
  flor('rosa', [0.52, 0.55, 0.6], [0.5, 0.45, 0.75], 1.3, 1.0, 1.9);
  flor('rosa', [0.4, 0.76, -0.64], [0.42, 0.55, -0.72], 1.22, 1.1, 2.2);
  flor('rosa', [-0.36, 0.98, 0.08], [-0.2, 0.95, 0.25], 1.15, 1.15, 2.4);
  flor('rosa', [0.36, 1.02, 0.1], [0.22, 0.95, 0.22], 1.1, 1.2, 2.5);
  flor('rosa', [-0.02, 0.7, 0.62], [0.0, 0.55, 0.85], 1.1, 1.05, 2.0);
  // Peonías a los lados y atrás.
  flor('peonia', [-0.9, 0.42, -0.06], [-0.88, 0.42, 0.1], 1.3, 1.05, 2.1);
  flor('peonia', [0.92, 0.4, -0.12], [0.88, 0.42, 0.02], 1.3, 1.1, 2.3);
  flor('peonia', [-0.38, 0.62, -0.76], [-0.45, 0.5, -0.75], 1.22, 1.2, 2.6);
  flor('peonia', [0.62, 1.25, -0.5], [0.55, 0.8, -0.45], 1.1, 1.25, 2.8);

  // ── Tallos: un tubo por flor desde el fondo del cono, todos en una sola malla.
  const tubos: BufferGeometry[] = [];
  const hojasLirio: { pos: Vector3; dir: Vector3; tam: number }[] = [];
  for (const f of flores) {
    const curva = new CatmullRomCurve3([
      new Vector3(f.pos.x * 0.07, -2.28, f.pos.z * 0.07),
      new Vector3(f.pos.x * 0.45, lerp(-0.6, f.pos.y, 0.35), f.pos.z * 0.45),
      f.pos.clone().addScaledVector(f.dir, -0.18),
      f.pos.clone().addScaledVector(f.dir, -0.02),
    ]);
    tubos.push(new TubeGeometry(curva, 18, f.clase === 'peonia' ? 0.03 : 0.024, 6, false));
    if (f.clase !== 'lirio' && f.clase !== 'boton') continue;
    for (const t of [0.48, 0.66]) {
      const p = curva.getPointAt(t);
      if (p.y < 0.2) continue;
      const fuera = new Vector3(p.x, 0, p.z);
      if (fuera.lengthSq() < 0.01) fuera.set(Math.sin(t * 9), 0, Math.cos(t * 9));
      fuera.normalize();
      hojasLirio.push({ pos: p, dir: curva.getTangentAt(t).lerp(fuera, 0.55).normalize(), tam: 0.42 + al() * 0.12 });
    }
  }
  // Ramitas de eucalipto que se abren hacia los lados.
  const ramitas: CatmullRomCurve3[] = (
    [
      [-1.28, 0.62, -0.18],
      [1.3, 0.78, -0.3],
      [-0.62, 1.6, -0.66],
      [0.82, 1.4, -0.7],
      [0.05, 0.5, -1.12],
      [-1.12, 1.15, 0.28],
      [1.15, 1.18, 0.32],
    ] as const
  ).map(([x, y, z]) => new CatmullRomCurve3([new Vector3(x * 0.1, -1.7, z * 0.1), new Vector3(x * 0.5, 0, z * 0.5), new Vector3(x * 0.82, y * 0.75, z * 0.82), new Vector3(x, y, z)]));
  for (const c of ramitas) tubos.push(new TubeGeometry(c, 16, 0.012, 5, false));
  // Nubecitas de paniculata con sus tallitos.
  const nubes = (
    [
      [-1.0, 1.02, 0.36],
      [0.98, 1.08, 0.42],
      [0.34, 1.72, 0.28],
      [-0.58, 1.36, 0.5],
      [1.02, 0.22, 0.5],
      [-1.02, 0.28, 0.44],
      [-0.2, 1.62, -0.6],
      [0.72, 0.95, -0.72],
    ] as const
  ).map(([x, y, z]) => new Vector3(x, y, z));
  for (const n of nubes) {
    tubos.push(new TubeGeometry(new CatmullRomCurve3([new Vector3(n.x * 0.1, -1.6, n.z * 0.1), new Vector3(n.x * 0.55, n.y * 0.4, n.z * 0.55), n.clone().multiplyScalar(0.97)]), 12, 0.008, 4, false));
  }
  const tallo = new Mesh(mergeGeometries(tubos), plancha('verde', { fuerza: 0.7 }));
  entintar(tallo, 0.3, false, TINTAS.tinta, null);
  cuerpo.add(tallo);

  // ── Hojas: las largas de los lirios y las redondas del eucalipto.
  const hojas = laminas(
    geometriaPetalo({ perfil: PERFIL.hoja, copa: 0.12, nu: 6, nv: 12 }),
    hojasLirio.length,
    lamina({ color: COLOR.hoja, patron: PATRON.hoja, doblar: true }),
  );
  hojasLirio.forEach((h, i) => {
    hojas.malla.setMatrixAt(i, m4.compose(h.pos, q.setFromUnitVectors(ARRIBA, h.dir), escala.setScalar(h.tam)));
    hojas.curva.setXY(i, 0.15 / TRAMO_BASE, -0.9 / (1 - TRAMO_BASE));
    hojas.forma.setXY(i, 0.16, 1);
  });
  const hojasEuca = ramitas.flatMap((c) => Array.from({ length: 9 }, (_, k) => ({ c, t: 0.42 + k * 0.066, lado: k % 2 ? 1 : -1 })));
  const euca = laminas(
    geometriaPetalo({ perfil: PERFIL.eucalipto, copa: 0.2, nu: 6, nv: 8 }),
    hojasEuca.length,
    lamina({ color: '#ffffff', patron: PATRON.hoja, doblar: true }),
  );
  const tono = new Color();
  hojasEuca.forEach((h, i) => {
    const t = Math.min(0.99, h.t);
    const p = h.c.getPointAt(t);
    const tan = h.c.getTangentAt(t);
    const lado = new Vector3().crossVectors(tan, ARRIBA);
    if (lado.lengthSq() < 0.0001) lado.set(1, 0, 0);
    lado.normalize().multiplyScalar(h.lado);
    euca.malla.setMatrixAt(i, m4.compose(p, q.setFromUnitVectors(ARRIBA, lado.lerp(tan, 0.35).normalize()), escala.setScalar(0.13 + (1 - Math.abs(t - 0.7)) * 0.04)));
    euca.curva.setXY(i, 0.2 / TRAMO_BASE, 0.1 / (1 - TRAMO_BASE));
    euca.forma.setXY(i, 0.92, 1);
    euca.malla.setColorAt(i, tono.set(COLOR.eucalipto).offsetHSL(0, 0, (al() - 0.5) * 0.08));
  });
  cuerpo.add(hojas.malla, euca.malla);

  // Paniculata: bolitas blancas en grupitos, que salpican al final.
  const bolitas = nubes.flatMap((n) =>
    Array.from({ length: 11 }, () => ({
      pos: n.clone().add(new Vector3(al() - 0.5, (al() - 0.3) * 0.7, al() - 0.5).normalize().multiplyScalar(0.05 + al() * 0.15)),
      tam: 0.024 + al() * 0.014,
      aparece: 4.0 + al() * 1.4,
    })),
  );
  const paniculata = new InstancedMesh(new IcosahedronGeometry(1, 1), plancha(COLOR.paniculata, { fuerza: 0.8, trama: 4 }), bolitas.length);

  // ── Pétalos y piezas de cada flor.
  const petalos = { lirioB: [] as Petalo[], lirioR: [] as Petalo[], rosa: [] as Petalo[], peonia: [] as Petalo[] };
  const piezas = { filamento: [] as Pieza[], antera: [] as Pieza[], estigma: [] as Pieza[] };
  const anillos = (n: number, lista: Petalo[], definicion: readonly Anillo[], copa: number, inquieto: number): void => {
    let az = al() * 6;
    definicion.forEach((a, anillo) => {
      for (let k = 0; k < a.n; k++) {
        az += 2.39996; // ángulo de oro: ningún pétalo tapa del todo al de abajo
        lista.push({
          flor: n,
          i: lista.length,
          azimut: az,
          radio: a.radio,
          alto: anillo * 0.013,
          largo: a.largo * (0.92 + al() * 0.16),
          ancho: [a.ancho * 1.12, a.ancho],
          copa: [copa * 1.35, copa],
          inclinacion: [a.incl[0], a.incl[1] + (al() - 0.5) * inquieto],
          base: a.base,
          punta: a.punta,
          retraso: anillo * 0.11,
          giro: (al() - 0.5) * inquieto * 2.5,
        });
      }
    });
  };
  let lirios = 0;
  flores.forEach((f, n) => {
    if (f.clase === 'rosa') return anillos(n, petalos.rosa, ANILLOS_ROSA, 0.7, 0.1);
    if (f.clase === 'peonia') return anillos(n, petalos.peonia, ANILLOS_PEONIA, 0.8, 0.14);
    const abierto = f.clase === 'lirio';
    const rosado = abierto ? lirios++ % 2 === 1 : n % 2 === 0;
    const lista = rosado ? petalos.lirioR : petalos.lirioB;
    const giro0 = al() * Math.PI;
    for (let k = 0; k < 6; k++) {
      // Tres tépalos de afuera y tres de adentro, un poco más anchos.
      const adentro = k % 2 === 1;
      lista.push({
        flor: n,
        i: lista.length,
        azimut: giro0 + (k * Math.PI) / 3,
        radio: abierto ? 0.025 : 0.012,
        alto: 0,
        largo: abierto ? (adentro ? 0.5 : 0.52) : 0.44,
        ancho: [0.62, abierto ? (adentro ? 0.36 : 0.28) : 0.62],
        copa: [0.9, abierto ? (adentro ? 0.55 : 0.45) : 0.9],
        inclinacion: [0.16, abierto ? (adentro ? 1.05 : 1.2) + (al() - 0.5) * 0.12 : 0.16],
        base: [-0.05, abierto ? 0.18 : -0.05],
        punta: [0.62, abierto ? -1.75 - al() * 0.3 : 0.62],
        retraso: adentro ? 0.1 : 0,
        giro: (al() - 0.5) * 0.2,
      });
    }
    if (!abierto) return;
    // Seis estambres con su antera y el pistilo con su estigma.
    for (let k = 0; k < 7; k++) {
      const pistilo = k === 6;
      const marcoPieza = (): Matrix4 => new Matrix4().makeRotationY((k * Math.PI) / 3 + 0.3).multiply(new Matrix4().makeRotationX(pistilo ? 0.08 : 0.42));
      const largo = pistilo ? 0.44 : 0.38 + al() * 0.04;
      piezas.filamento.push({ flor: n, i: piezas.filamento.length, local: marcoPieza().multiply(new Matrix4().makeScale(1, largo, 1)), desde: 0.35, estirar: true });
      const punta = marcoPieza().multiply(new Matrix4().makeTranslation(0, largo, 0));
      if (pistilo) {
        piezas.estigma.push({ flor: n, i: piezas.estigma.length, local: punta.multiply(new Matrix4().makeScale(0.03, 0.025, 0.03)), desde: 0.55, estirar: false });
      } else {
        const antera = punta.multiply(new Matrix4().makeRotationZ(Math.PI / 2 + (al() - 0.5) * 0.6)).multiply(new Matrix4().makeScale(0.016, 0.02, 0.016));
        piezas.antera.push({ flor: n, i: piezas.antera.length, local: antera, desde: 0.62, estirar: false });
      }
    }
  });

  const geoLirio = geometriaPetalo({ perfil: PERFIL.lirio, copa: 0.5, nu: 8, nv: 20 });
  const mallaLirioB = laminas(geoLirio, petalos.lirioB.length, lamina({ color: '#ffffff', patron: PATRON.lirioBlanco, doblar: true, fuerza: 0.34 }));
  const mallaLirioR = laminas(geoLirio.clone(), petalos.lirioR.length, lamina({ color: '#ffffff', patron: PATRON.lirioRosa, doblar: true, fuerza: 0.55 }));
  const mallaRosa = laminas(geometriaPetalo({ perfil: PERFIL.rosa, copa: 0.55, nu: 8, nv: 12 }), petalos.rosa.length, lamina({ color: '#ffffff', patron: PATRON.rosa, doblar: true }));
  const mallaPeonia = laminas(
    geometriaPetalo({ perfil: PERFIL.peonia, copa: 0.6, volante: 0.05, nu: 10, nv: 12 }),
    petalos.peonia.length,
    lamina({ color: '#ffffff', patron: PATRON.peonia, doblar: true }),
  );
  // El color de cada pétalo, con su pizca de variación; los botones, verdosos.
  for (const p of petalos.lirioB) mallaLirioB.malla.setColorAt(p.i, tono.set(flores[p.flor]!.clase === 'boton' ? COLOR.botonBlanco : COLOR.lirioBlanco));
  for (const p of petalos.lirioR) mallaLirioR.malla.setColorAt(p.i, tono.set(flores[p.flor]!.clase === 'boton' ? COLOR.botonRosa : COLOR.lirioRosa).offsetHSL(0, 0, (al() - 0.5) * 0.04));
  for (const p of petalos.rosa) mallaRosa.malla.setColorAt(p.i, tono.set(COLOR.rosa).offsetHSL((al() - 0.5) * 0.02, 0, (al() - 0.5) * 0.05));
  for (const p of petalos.peonia) mallaPeonia.malla.setColorAt(p.i, tono.set(COLOR.peonia).offsetHSL((al() - 0.5) * 0.02, 0, (al() - 0.5) * 0.05));

  // Unos pétalos sueltos que caen despacio, girando, cuando el ramo ya floreció.
  const sueltos = Array.from({ length: 5 }, (_, k) => ({
    angulo: -0.9 + k * 0.45 + (al() - 0.5) * 0.2,
    radio: 1.12 + al() * 0.25,
    periodo: 6.5 + al() * 2.5,
    desfase: al(),
    giro: al() * Math.PI * 2,
    rosa: k % 2 === 0,
  }));
  const caidos = laminas(geometriaPetalo({ perfil: PERFIL.rosa, copa: 0.55, nu: 6, nv: 8 }), sueltos.length, mallaRosa.malla.material as MeshToonMaterial);
  sueltos.forEach((p, i) => {
    caidos.curva.setXY(i, 0.9 / TRAMO_BASE, -0.4 / (1 - TRAMO_BASE));
    caidos.forma.setXY(i, 1, 1.2);
    caidos.malla.setColorAt(i, tono.set(p.rosa ? COLOR.rosa : COLOR.peonia));
  });

  const geoFilamento = new CylinderGeometry(0.006, 0.008, 1, 5, 1);
  geoFilamento.translate(0, 0.5, 0);
  const filamentos = new InstancedMesh(geoFilamento, plancha(COLOR.filamento, { fuerza: 0.5 }), piezas.filamento.length);
  const anteras = new InstancedMesh(new CapsuleGeometry(1, 1, 3, 8), plancha(COLOR.antera, { fuerza: 0.85, trama: 3.5 }), piezas.antera.length);
  const estigmas = new InstancedMesh(new SphereGeometry(1, 10, 8), plancha(COLOR.estigma, { fuerza: 0.7 }), piezas.estigma.length);
  for (const m of [paniculata, filamentos, anteras, estigmas]) {
    m.frustumCulled = false;
    m.userData.sinContorno = true;
  }
  cuerpo.add(mallaLirioB.malla, mallaLirioR.malla, mallaRosa.malla, mallaPeonia.malla, filamentos, anteras, estigmas, paniculata, caidos.malla);

  // ── La cinta que aprieta el cono, el moño y la tarjeta que cuelga del nudo.
  const yLazo = -0.92;
  const rLazo = radioCono(yLazo) * 1.03;
  const banda = new Mesh(new CylinderGeometry(rLazo + 0.015, rLazo - 0.012, 0.09, 40, 1, true), plancha('rojo', { brillo: true, dosCaras: true }));
  banda.position.y = yLazo;
  banda.userData.sinContorno = true;
  const lazo = new Group();
  lazo.position.set(0, yLazo, rLazo + 0.02);
  lazo.add(crearMono());
  const tarjeta = new Group();
  tarjeta.position.set(0.06, -0.06, 0.05);
  const hilo = new Mesh(new CylinderGeometry(0.004, 0.004, 0.22, 5), plancha('tinta'));
  hilo.position.y = -0.11;
  hilo.userData.sinContorno = true;
  const carton = new Mesh(new BoxGeometry(0.6, 0.37, 0.012), plancha('#ffffff', { mapa: texturaPintada(512, 320, (c, w, h) => pintarTarjeta(c, w, h, op.tarjeta, op.firma)), fuerza: 0.4 }));
  carton.position.y = -0.405;
  entintar(carton, 0.6);
  tarjeta.add(hilo, carton);
  lazo.add(tarjeta);
  cuerpo.add(banda, lazo);

  // ── Coreografía ──────────────────────────────────────────────
  let tiempo = 0;
  let acelera = 1;
  let terminado = false;
  let vaiven = 0;
  let velVaiven = 0;
  let cayo = false;

  const marcos = flores.map(() => new Matrix4());
  const mPet = new Matrix4();
  const mCrece = new Matrix4();
  const qMece = new Quaternion();
  const qA = new Quaternion();
  const qB = new Quaternion();
  const qC = new Quaternion();
  const EJE_X = new Vector3(1, 0, 0);

  /** Avance de la floración (0 cerrada, 1 abierta) con el retraso de su anillo. */
  function avance(f: Flor, t: number, retraso: number): number {
    if (f.clase === 'boton') return 0;
    return suave(salida(tramo(t, f.abre + retraso * f.dura, f.abre + f.dura * (1 + retraso * 0.5))));
  }

  function ponerPetalos(lista: Petalo[], m: Laminas, t: number): void {
    for (const p of lista) {
      const f = flores[p.flor]!;
      const a = avance(f, t, p.retraso);
      // Al abrir, el pétalo se pasa un poquito y vuelve.
      const incl = lerp(p.inclinacion[0], p.inclinacion[1], a) + Math.sin(a * Math.PI) * 0.06;
      qA.setFromAxisAngle(ARRIBA, p.azimut + Math.PI);
      qB.setFromAxisAngle(EJE_X, -incl);
      qC.setFromAxisAngle(ARRIBA, p.giro);
      q.copy(qA).multiply(qB).multiply(qC);
      v.set(Math.sin(p.azimut) * p.radio, p.alto, Math.cos(p.azimut) * p.radio);
      m.malla.setMatrixAt(p.i, m4.multiplyMatrices(marcos[p.flor]!, mPet.compose(v, q, escala.setScalar(p.largo))));
      m.curva.setXY(p.i, lerp(p.base[0], p.base[1], a) / TRAMO_BASE, lerp(p.punta[0], p.punta[1], a) / (1 - TRAMO_BASE));
      m.forma.setXY(p.i, lerp(p.ancho[0], p.ancho[1], a), lerp(p.copa[0], p.copa[1], a) / 0.5);
    }
    m.malla.instanceMatrix.needsUpdate = true;
    m.curva.needsUpdate = true;
    m.forma.needsUpdate = true;
  }

  function ponerPiezas(lista: Pieza[], malla: InstancedMesh, t: number): void {
    for (const p of lista) {
      const s = Math.max(0.0001, salida(tramo(avance(flores[p.flor]!, t, 0.1), p.desde, 1)));
      m4.multiplyMatrices(marcos[p.flor]!, p.local);
      if (p.estirar) m4.multiply(mCrece.makeScale(1, s, 1));
      else {
        m4.decompose(v, q, escala);
        m4.compose(v, q, escala.multiplyScalar(s));
      }
      malla.setMatrixAt(p.i, m4);
    }
    malla.instanceMatrix.needsUpdate = true;
  }

  function pintar(reloj: number): void {
    const t = tiempo;
    // 1. Llega el ramo: sube con un rebote, con un giro que se asienta; el papel se abre y los tallos crecen.
    cuerpo.position.y = lerp(-1.1, 0, rebote(tramo(t, 0, 1.05)));
    cuerpo.rotation.y = lerp(-0.9, 0, salida(tramo(t, 0, 1.6)));
    const abre = rebote(tramo(t, 0.1, 1.0));
    fuera.scale.set(lerp(0.78, 1, abre), 1, lerp(0.78, 1, abre));
    seda.scale.set(lerp(0.7, 0.97, abre), lerp(0.85, 1, abre), lerp(0.7, 0.97, abre));
    const verde = salida(tramo(t, 0.1, 0.95));
    tallo.visible = verde > 0.01;
    tallo.scale.set(1, Math.max(0.0001, verde), 1);
    tallo.position.y = -2.28 * (1 - verde);
    const hojasYa = Math.max(0.0001, rebote(tramo(t, 0.7, 1.6)));
    hojas.malla.scale.setScalar(hojasYa);
    euca.malla.scale.setScalar(hojasYa);

    // 2–3. Los botones asoman en la punta de su tallo y las flores abren por anillos.
    flores.forEach((f, n) => {
      const asoma = rebote(tramo(t, f.asoma, f.asoma + 0.75));
      qMece.setFromAxisAngle(EJE_X, Math.sin(reloj * 1.1 + f.fase) * 0.035 + f.rebote * 0.5);
      q.copy(f.base).multiply(qMece);
      qMece.setFromAxisAngle(ARRIBA, Math.cos(reloj * 0.9 + f.fase) * 0.05 + f.rebote * 0.3);
      q.multiply(qMece);
      marcos[n]!.compose(f.pos, q, escala.setScalar(Math.max(0.0001, asoma * f.tam)));
    });
    ponerPetalos(petalos.lirioB, mallaLirioB, t);
    ponerPetalos(petalos.lirioR, mallaLirioR, t);
    ponerPetalos(petalos.rosa, mallaRosa, t);
    ponerPetalos(petalos.peonia, mallaPeonia, t);
    ponerPiezas(piezas.filamento, filamentos, t);
    ponerPiezas(piezas.antera, anteras, t);
    ponerPiezas(piezas.estigma, estigmas, t);

    // 4. La paniculata salpica.
    bolitas.forEach((b, i) => {
      paniculata.setMatrixAt(i, m4.compose(b.pos, q.identity(), escala.setScalar(Math.max(0.0001, rebote(tramo(t, b.aparece, b.aparece + 0.45)) * b.tam))));
    });
    paniculata.instanceMatrix.needsUpdate = true;

    // 5. La cinta aprieta, el moño se anuda (con un estirón) y cae la tarjeta, que se mece.
    const aprieta = salida(tramo(t, 5.2, 5.7));
    banda.visible = aprieta > 0.01;
    banda.scale.set(1, Math.max(0.0001, aprieta), 1);
    const anuda = Math.max(0.0001, rebote(tramo(t, 5.4, 6.1)));
    lazo.visible = anuda > 0.01;
    lazo.scale.set(anuda * (1 + Math.sin(tramo(t, 5.4, 6.4) * Math.PI) * 0.12), anuda, anuda);
    const cae = tramo(t, 6.0, 6.5);
    tarjeta.visible = cae > 0;
    if (cae > 0 && !cayo) {
      cayo = true;
      velVaiven = 2.6;
    }
    tarjeta.scale.setScalar(Math.max(0.0001, salida(cae)));
    tarjeta.rotation.z = vaiven + Math.sin(reloj * 1.3) * 0.03;
    tarjeta.rotation.y = Math.sin(reloj * 0.7) * 0.12;

    // 6. Ya florecido, caen pétalos sueltos por delante del papel (cada uno con su ritmo).
    const caen = tramo(t, FIN - 0.6, FIN);
    caidos.malla.visible = caen > 0;
    sueltos.forEach((p, i) => {
      const c = (reloj / p.periodo + p.desfase) % 1;
      const y = lerp(1.0, -2.5, c);
      const a = p.angulo + Math.sin(reloj * 0.8 + p.giro) * 0.12;
      v.set(Math.sin(a) * p.radio + Math.sin(reloj * 1.7 + p.giro) * 0.12, y, Math.cos(a) * p.radio);
      qA.setFromAxisAngle(ARRIBA, reloj * 1.3 + p.giro);
      qB.setFromAxisAngle(EJE_X, Math.sin(reloj * 2.1 + p.giro) * 1.1 + 0.6);
      // Aparecen y se van encogiéndose: nunca saltan de golpe al volver arriba.
      const tam = 0.15 * caen * Math.min(1, c * 8, (1 - c) * 6);
      caidos.malla.setMatrixAt(i, m4.compose(v, q.copy(qA).multiply(qB), escala.setScalar(Math.max(0.0001, tam))));
    });
    caidos.malla.instanceMatrix.needsUpdate = true;
  }

  return {
    grupo,
    actualizar(dt, reloj) {
      if (!terminado) {
        tiempo = Math.min(FIN, tiempo + dt * acelera);
        terminado = tiempo >= FIN;
      }
      for (const f of flores) {
        f.velRebote += -f.rebote * 70 * dt;
        f.velRebote *= Math.exp(-dt * 5);
        f.rebote += f.velRebote * dt;
      }
      velVaiven += -vaiven * 11 * dt;
      velVaiven *= Math.exp(-dt * 1.4);
      vaiven += velVaiven * dt;
      pintar(reloj);
    },
    florecer(rapido = false) {
      tiempo = 0;
      acelera = rapido ? 1.6 : 1;
      terminado = false;
      cayo = false;
      vaiven = 0;
      velVaiven = 0;
    },
    terminar() {
      tiempo = FIN;
      terminado = true;
      cayo = true;
      pintar(0);
    },
    tocar(rayo) {
      grupo.updateMatrixWorld(true);
      const local = rayo.clone().applyMatrix4(m4.copy(cuerpo.matrixWorld).invert());
      let mejor: Flor | null = null;
      let distancia = Infinity;
      for (const f of flores) {
        const punto = local.intersectSphere(f.toque, v);
        if (!punto) continue;
        const d = punto.distanceTo(local.origin);
        if (d < distancia) {
          distancia = d;
          mejor = f;
        }
      }
      if (mejor) {
        mejor.velRebote += 2.4;
        return true;
      }
      // La tarjeta también se mece si la tocan.
      if (tarjeta.visible && rayo.intersectSphere(new Sphere(v.setFromMatrixPosition(carton.matrixWorld), 0.3), new Vector3())) {
        velVaiven += 2.2;
        return true;
      }
      return false;
    },
    florecido: () => terminado,
  };
}

/** El ramo en su carta: florece al verse, gira con el dedo y cada flor se sacude al tocarla. */
export async function montarRamo(
  lienzo: HTMLCanvasElement,
  op: { tarjeta: string; firma: string; rapido: boolean; alFlorecer: () => void },
): Promise<{ florecer(): void; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }, { Raycaster }] = await Promise.all([
    import('../tres/escenario'),
    import('../tres/giro'),
    import('../tres/tinta'),
    import('three'),
  ]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 9.6, y: 0.25, fov: 30 });
  esc.camara.lookAt(0, -0.08, 0);
  const ramo = crearRamo(op);
  esc.escena.add(ramo.grupo);
  const reducido = movimientoReducido();
  if (reducido) ramo.terminar();
  else ramo.florecer(op.rapido);

  const giro = girarConDedo(lienzo, ramo.grupo, { eje: 'y', giroLibre: reducido ? 0 : 0.12 });
  // Un toque corto (sin arrastrar) sacude la flor que haya debajo.
  const rayos = new Raycaster();
  let abajo: { x: number; y: number; t: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    abajo = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  lienzo.addEventListener('pointerup', (e) => {
    if (!abajo) return;
    const quieto = Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) < 8 && performance.now() - abajo.t < 400;
    abajo = null;
    if (!quieto) return;
    const r = lienzo.getBoundingClientRect();
    rayos.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 } as Vector2, esc.camara);
    if (ramo.tocar(rayos.ray)) void import('../../sonido').then(({ sonar }) => sonar('papel'));
  });

  let avisado = false;
  let pausado = false;
  esc.alCuadro((dt, t) => {
    if (pausado) return;
    ramo.actualizar(reducido ? 0 : dt, reducido ? 0 : t);
    if (!ramo.florecido()) return;
    giro.actualizar(dt);
    if (!avisado) {
      avisado = true;
      op.alFlorecer();
    }
  });
  if (reducido) esc.dibujar();
  if (import.meta.env.DEV) {
    (window as unknown as { __ramo?: unknown }).__ramo = {
      ir(t: number) {
        ramo.florecer(false);
        ramo.actualizar(t, t);
        pausado = true;
        esc.dibujar();
      },
      seguir: () => (pausado = false),
      girar(r: number) {
        ramo.grupo.rotation.y = r;
        esc.dibujar();
      },
    };
  }
  return {
    florecer() {
      if (reducido) return;
      ramo.grupo.rotation.y = 0;
      ramo.florecer(false);
    },
    foto: () => esc.foto(),
  };
}
