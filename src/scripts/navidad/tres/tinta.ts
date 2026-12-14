/**
 * La caja de tinta del 3D: los objetos de Navidad se ven como una historieta
 * que cobró volumen. Color plano de plancha donde da la luz, trama de puntos de
 * tinta a 45° en la sombra (más grandes cuanto más oscuro) y un contorno de
 * pincel alrededor de la silueta. Nada de brillos suaves ni sombras difusas.
 */
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  Mesh,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  ShaderMaterial,
  SRGBColorSpace,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Las planchas de DESIGN.md (y el morado, que es rojo sobre cian a media trama). */
export const TINTAS = {
  papel: '#e7e1cf',
  papelClaro: '#f2eee2',
  tinta: '#141414',
  cian: '#1ba3dc',
  amarillo: '#f5d223',
  rojo: '#e4372c',
  naranja: '#ec8a2a',
  verde: '#3d9a46',
  azulNoche: '#16507f',
  morado: '#7b3f8f',
  chocolate: '#7a3f1d',
} as const;

export type Tinta = keyof typeof TINTAS;

export const ROTULO = '"Knewave", "Segoe Print", cursive';
export const MANO = '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive';

/** Tres escalones de luz: sombra, media tinta y plancha llena. */
let escalones: DataTexture | null = null;
function gradiente(): DataTexture {
  if (escalones) return escalones;
  escalones = new DataTexture(new Uint8Array([90, 178, 255]), 3, 1, RedFormat);
  escalones.minFilter = NearestFilter;
  escalones.magFilter = NearestFilter;
  escalones.generateMipmaps = false;
  escalones.needsUpdate = true;
  return escalones;
}

export interface OpcionesPlancha {
  /** Textura impresa encima (letras, rayas…). */
  mapa?: Texture | null;
  /** Lado del punto de trama en píxeles de pantalla. */
  trama?: number;
  /** Cuánto oscurece la trama (0–1). */
  fuerza?: number;
  /** Brillo de pincel: una mancha de papel claro donde la luz pega de frente. */
  brillo?: boolean;
  transparente?: boolean;
  opacidad?: number;
  /** Las dos caras (papel, hojas finas). */
  dosCaras?: boolean;
}

/**
 * Material de plancha: toon de tres escalones y, en lo oscuro, trama Ben-Day de tinta.
 * La trama vive en el espacio de la pantalla, como en el papel: no se estira con el objeto.
 */
export function plancha(tinta: Tinta | string, op: OpcionesPlancha = {}): MeshToonMaterial {
  const color = new Color(tinta in TINTAS ? TINTAS[tinta as Tinta] : tinta);
  const m = new MeshToonMaterial({
    color,
    gradientMap: gradiente(),
    map: op.mapa ?? null,
    transparent: op.transparente ?? false,
    opacity: op.opacidad ?? 1,
    side: op.dosCaras ? 2 : 0,
  });
  const trama = op.trama ?? 5.5;
  const fuerza = op.fuerza ?? 0.92;
  const brillo = op.brillo ? 1 : 0;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTrama = { value: trama * Math.min(globalThis.devicePixelRatio || 1, 2) };
    shader.uniforms.uFuerza = { value: fuerza };
    shader.uniforms.uTinta = { value: new Color(TINTAS.tinta) };
    shader.uniforms.uBrillo = { value: brillo };
    shader.uniforms.uPapel = { value: new Color(TINTAS.papelClaro) };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        'uniform float uTrama;\nuniform float uFuerza;\nuniform vec3 uTinta;\nuniform float uBrillo;\nuniform vec3 uPapel;\nvoid main() {',
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float luzBase = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001);
        float luz = dot(outgoingLight, vec3(0.299, 0.587, 0.114)) / luzBase;
        float sombra = clamp(1.0 - luz, 0.0, 1.0);
        vec2 q = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678) * (gl_FragCoord.xy / uTrama);
        float radio = sqrt(sombra) * 0.66;
        float punto = 1.0 - smoothstep(radio - 0.07, radio + 0.07, length(fract(q) - 0.5));
        vec3 base = diffuseColor.rgb * mix(1.0, 0.9, step(0.3, sombra));
        vec3 color = mix(base, base * uTinta * 2.2, punto * uFuerza);
        // Brillo de pincel: solo en la cara que mira de frente a la luz.
        float frente = smoothstep(0.985, 0.995, luz) * uBrillo;
        vec3 vista = normalize(vViewPosition);
        float especular = pow(max(dot(reflect(vista, normalize(normal)), normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 38.0);
        color = mix(color, uPapel, step(0.55, especular) * frente);
        gl_FragColor = vec4(color, diffuseColor.a);
        `,
      );
  };
  // Cada combinación de opciones compila su propio programa.
  m.customProgramCacheKey = () => `plancha-${trama}-${fuerza}-${brillo}`;
  return m;
}

/**
 * Contorno de pincel (casco invertido): grosor casi constante en pantalla. El
 * casco de registro es el mismo, en cian, corrido un poco abajo a la derecha y
 * detrás: la plancha que la rotativa no metió en registro (sin filtros CSS
 * sobre el lienzo, que en el celular costarían cada cuadro).
 */
const VERTICE_CONTORNO = `
  uniform float uGrosor;
  uniform vec2 uDesfase;
  uniform float uEmpuje;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    float escala = max(-mv.z, 0.5) * 0.01;
    mv.xyz += n * uGrosor * escala;
    // El desfase de registro acompaña al grosor (0.9 es el contorno de referencia).
    mv.xy += uDesfase * escala * (uGrosor / 0.9);
    mv.z -= uEmpuje;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAGMENTO_CONTORNO = `
  uniform vec3 uColor;
  void main() { gl_FragColor = vec4(uColor, 1.0); }
`;

/** Material del contorno; se comparte entre todas las piezas del mismo grosor. */
const contornos = new Map<string, ShaderMaterial>();
function materialContorno(grosor: number, color: string, registro = false): ShaderMaterial {
  const clave = `${grosor}|${color}|${registro}`;
  let m = contornos.get(clave);
  if (!m) {
    m = new ShaderMaterial({
      uniforms: {
        uGrosor: { value: grosor },
        uColor: { value: new Color(color) },
        uDesfase: { value: registro ? [0.62, -0.46] : [0, 0] },
        uEmpuje: { value: registro ? 0.03 : 0 },
      },
      vertexShader: VERTICE_CONTORNO,
      fragmentShader: FRAGMENTO_CONTORNO,
      side: BackSide,
    });
    contornos.set(clave, m);
  }
  return m;
}

/** Le pone contorno de tinta (y su plancha fuera de registro) a una malla, o a todas las de un grupo. */
export function entintar(objeto: Object3D, grosor = 0.9, profundo = true, color: string = TINTAS.tinta, registro: string | null = TINTAS.cian): void {
  const mallas: Mesh[] = [];
  if (profundo) objeto.traverse((o) => (o as Mesh).isMesh && !o.userData.esContorno && !o.userData.sinContorno && mallas.push(o as Mesh));
  else if ((objeto as Mesh).isMesh) mallas.push(objeto as Mesh);
  for (const malla of mallas) {
    if (malla.children.some((c) => c.userData.esContorno)) continue;
    // Normales suaves: en las esquinas el casco no se abre.
    let geo = (malla.geometry as BufferGeometry).clone();
    for (const nombre of Object.keys(geo.attributes)) if (nombre !== 'position') geo.deleteAttribute(nombre);
    geo = mergeVertices(geo, 1e-4);
    geo.computeVertexNormals();
    const casco = new Mesh(geo, materialContorno(grosor, color));
    casco.userData.esContorno = true;
    casco.renderOrder = malla.renderOrder - 1;
    malla.add(casco);
    if (registro) {
      const fuera = new Mesh(geo, materialContorno(grosor, registro, true));
      fuera.userData.esContorno = true;
      fuera.renderOrder = malla.renderOrder - 2;
      malla.add(fuera);
    }
  }
}

/** Libera geometrías, materiales y texturas de un árbol de objetos. */
export function liberar(objeto: Object3D): void {
  objeto.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.geometry?.dispose();
    if (o.userData.esContorno) return;
    const materiales = (Array.isArray(m.material) ? m.material : [m.material]) as Material[];
    for (const mat of materiales) {
      for (const valor of Object.values(mat)) if ((valor as Texture)?.isTexture && valor !== escalones) (valor as Texture).dispose();
      mat.dispose();
    }
  });
}

/** Espera a que las letras de la casa estén cargadas antes de pintarlas en una textura. */
export async function letrasListas(): Promise<void> {
  try {
    await Promise.all([document.fonts.load(`64px ${ROTULO}`), document.fonts.load(`64px ${MANO}`)]);
  } catch {
    /* sin letras propias, se usa la de respaldo */
  }
}

/** Una textura pintada a mano en un lienzo 2D (letras, rayas, adornos). */
export function texturaPintada(ancho: number, alto: number, pintar: (c: CanvasRenderingContext2D, ancho: number, alto: number) => void): CanvasTexture {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext('2d')!;
  pintar(c, ancho, alto);
  const t = new CanvasTexture(lienzo);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Texto en una línea que cabe en `ancho`: baja el cuerpo hasta que entra. */
export function rotular(
  c: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  op: { ancho: number; tam: number; familia?: string; color?: string; sombra?: string; contorno?: string; grosor?: number },
): void {
  let tam = op.tam;
  c.font = `${tam}px ${op.familia ?? ROTULO}`;
  while (c.measureText(texto).width > op.ancho && tam > 8) {
    tam -= 2;
    c.font = `${tam}px ${op.familia ?? ROTULO}`;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (op.sombra) {
    c.fillStyle = op.sombra;
    c.fillText(texto, x + tam * 0.05, y + tam * 0.045);
  }
  if (op.contorno) {
    c.lineJoin = 'round';
    c.lineWidth = op.grosor ?? tam * 0.12;
    c.strokeStyle = op.contorno;
    c.strokeText(texto, x, y);
  }
  c.fillStyle = op.color ?? TINTAS.tinta;
  c.fillText(texto, x, y);
}
