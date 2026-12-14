/**
 * La bola de nieve de «Nuestra primera Navidad»: base roja con banda amarilla
 * y el grabado, cúpula de vidrio entintado y, adentro, un pino, una casita
 * con la ventana prendida y nosotros dos de la mano. La nieve de adentro se
 * arremolina cuando la bola gira (el agua se queda atrás) y se asienta despacio.
 * También presta la pareja (crearPareja) a la caja de música.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type CanvasTexture,
  type Material,
} from 'three';
import { movimientoReducido } from '../../imprenta';
import { entintar, plancha, rotular, texturaPintada, TINTAS, type OpcionesPlancha, type Tinta } from '../tres/tinta';

// ── Piezas sueltas ────────────────────────────────────────────

function malla(geo: BufferGeometry, tinta: Tinta | string, x = 0, y = 0, z = 0, op?: OpcionesPlancha): Mesh {
  const m = new Mesh(geo, plancha(tinta, op));
  m.position.set(x, y, z);
  return m;
}

/** Un brazo (cápsula) del hombro a la mano. */
function brazo(tinta: Tinta, desde: Vector3, hasta: Vector3, grosor = 0.026): Mesh {
  const dir = hasta.clone().sub(desde);
  const largo = dir.length();
  const m = malla(new CapsuleGeometry(grosor, Math.max(0.01, largo - grosor), 4, 10), tinta);
  m.position.copy(desde).add(hasta).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
  return m;
}

export function corazon(): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-1.5, 0.1, -0.9, 1.2, 0, 0.45);
  s.bezierCurveTo(0.9, 1.2, 1.5, 0.1, 0, -0.9);
  const g = new ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false, curveSegments: 12 });
  g.center();
  return g;
}

function estrella(puntas = 5, afuera = 1, adentro = 0.45): ExtrudeGeometry {
  const s = new Shape();
  for (let i = 0; i < puntas * 2; i++) {
    const r = i % 2 ? adentro : afuera;
    const a = Math.PI / 2 + (i * Math.PI) / puntas;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false });
  g.center();
  return g;
}

// ── Nosotros dos ──────────────────────────────────────────────

/** Una figurita de 0.55 de alto, mirando al frente (+z), con los pies en y = 0. */
function persona(ella: boolean): Group {
  const g = new Group();
  for (const x of [-0.042, 0.042]) g.add(malla(new CapsuleGeometry(0.033, 0.05, 4, 10), 'tinta', x, 0.058, 0));
  g.add(malla(new CylinderGeometry(0.072, 0.13, 0.26, 24), ella ? 'rojo' : 'azulNoche', 0, 0.2, 0));
  g.add(malla(new SphereGeometry(0.088, 24, 16), 'papelClaro', 0, 0.42, 0));
  // Ojos y cachetes: sin contorno, son puntos de pluma.
  for (const x of [-0.03, 0.03]) {
    const ojo = malla(new SphereGeometry(0.012, 8, 6), 'tinta', x, 0.428, 0.079);
    const cachete = malla(new SphereGeometry(0.014, 8, 6), 'rojo', x * 1.75, 0.402, 0.07);
    ojo.userData.sinContorno = cachete.userData.sinContorno = true;
    g.add(ojo, cachete);
  }
  // El brazo de afuera, suelto al lado.
  const lado = ella ? 1 : -1;
  g.add(brazo(ella ? 'rojo' : 'azulNoche', new Vector3(0.075 * lado, 0.31, 0), new Vector3(0.125 * lado, 0.17, 0.02)));
  if (ella) {
    // Pelo largo: casquete corrido hacia atrás (deja ver la frente), melena y dos mechones.
    const casco = malla(new SphereGeometry(0.097, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), 'chocolate', 0, 0.425, -0.006);
    casco.rotation.x = -0.5;
    const melena = malla(new CapsuleGeometry(0.082, 0.17, 4, 14), 'chocolate', 0, 0.35, -0.045);
    melena.scale.z = 0.7;
    g.add(casco, melena);
    for (const x of [-0.083, 0.083]) g.add(malla(new CapsuleGeometry(0.03, 0.13, 4, 8), 'chocolate', x, 0.35, 0.025));
    // Bufanda amarilla con la punta suelta.
    const bufanda = malla(new TorusGeometry(0.066, 0.026, 8, 24), 'amarillo', 0, 0.335, 0);
    bufanda.rotation.x = Math.PI / 2;
    const punta = malla(new CapsuleGeometry(0.022, 0.08, 4, 8), 'amarillo', -0.035, 0.275, 0.078);
    punta.rotation.z = -0.25;
    g.add(bufanda, punta);
  } else {
    // Gorro de lana con vuelta y pompón.
    const gorro = malla(new SphereGeometry(0.094, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'rojo', 0, 0.44, 0);
    gorro.rotation.x = -0.15;
    const vuelta = malla(new TorusGeometry(0.089, 0.024, 8, 24), 'amarillo', 0, 0.446, 0.005);
    vuelta.rotation.x = Math.PI / 2 - 0.15;
    g.add(gorro, vuelta, malla(new SphereGeometry(0.034, 12, 10), 'amarillo', 0, 0.545, -0.02));
  }
  return g;
}

export interface Pareja {
  grupo: Group;
  /** El corazoncito que flota encima (para que lata o se meza). */
  corazon: Mesh;
}

/** Los dos de la mano, 0.7 de alto con el corazón; sin entintar (cada objeto le da su grosor). */
export function crearPareja(): Pareja {
  const grupo = new Group();
  const el = persona(false);
  el.position.x = -0.15;
  el.rotation.y = 0.28;
  const ella = persona(true);
  ella.position.x = 0.15;
  ella.rotation.y = -0.28;
  // Los brazos de adentro se encuentran en las manos agarradas.
  const manos = new Vector3(0, 0.21, 0.06);
  grupo.add(
    el,
    ella,
    brazo('azulNoche', new Vector3(-0.08, 0.31, 0.02), manos),
    brazo('rojo', new Vector3(0.08, 0.31, 0.02), manos),
    malla(new SphereGeometry(0.034, 12, 10), 'papelClaro', manos.x, manos.y, manos.z),
  );
  const c = malla(corazon(), 'rojo', 0, 0.7, 0, { brillo: true });
  c.scale.setScalar(0.055);
  grupo.add(c);
  return { grupo, corazon: c };
}

// ── El paisaje de adentro ─────────────────────────────────────

function crearPino(): Group {
  const g = new Group();
  g.add(malla(new CylinderGeometry(0.055, 0.07, 0.16, 12), 'chocolate', 0, 0.08, 0));
  const pisos: [number, number, number][] = [
    [0.42, 0.44, 0.33],
    [0.33, 0.38, 0.6],
    [0.23, 0.32, 0.84],
  ];
  for (const [r, h, y] of pisos) g.add(malla(new ConeGeometry(r, h, 28), 'verde', 0, y, 0));
  const punta = malla(estrella(), 'amarillo', 0, 1.06, 0, { brillo: true });
  punta.scale.setScalar(0.11);
  g.add(punta);
  // Bolitas sobre la cara de los conos (ángulo, piso, altura dentro del piso).
  const bolitas: [number, number, number, Tinta][] = [
    [0.3, 0, 0.35, 'rojo'],
    [-0.9, 0, 0.25, 'amarillo'],
    [1.3, 0, 0.3, 'cian'],
    [-0.2, 1, 0.3, 'amarillo'],
    [0.9, 1, 0.35, 'rojo'],
    [0.2, 2, 0.35, 'cian'],
  ];
  for (const [a, piso, alto, tinta] of bolitas) {
    const [r, h, y] = pisos[piso]!;
    const yy = y - h / 2 + h * alto;
    const rr = (r * (y + h / 2 - yy)) / h + 0.015;
    g.add(malla(new SphereGeometry(0.036, 12, 8), tinta, Math.sin(a) * rr, yy, Math.cos(a) * rr, { brillo: true }));
  }
  return g;
}

function crearCasita(): Group {
  const g = new Group();
  g.add(malla(new BoxGeometry(0.36, 0.27, 0.3), 'azulNoche', 0, 0.135, 0));
  const techo = new Shape();
  techo.moveTo(-0.24, 0);
  techo.lineTo(0.24, 0);
  techo.lineTo(0, 0.2);
  techo.closePath();
  const tejado = new ExtrudeGeometry(techo, { depth: 0.36, bevelEnabled: false });
  tejado.center();
  g.add(malla(tejado, 'rojo', 0, 0.35, 0));
  g.add(malla(new BoxGeometry(0.06, 0.13, 0.06), 'rojo', 0.12, 0.42, -0.05));
  // La ventana prendida y la puerta, en la fachada (+z).
  g.add(malla(new BoxGeometry(0.1, 0.09, 0.012), 'amarillo', 0.08, 0.15, 0.152));
  g.add(malla(new BoxGeometry(0.075, 0.14, 0.012), 'rojo', -0.09, 0.07, 0.152));
  return g;
}

// ── El vidrio ─────────────────────────────────────────────────

/**
 * Vidrio de historieta: un velo de cian casi transparente, trama de puntos que
 * crece hacia el borde y una media luna de papel claro pintada arriba a la
 * izquierda (en el espacio de la vista: el brillo no gira con la bola).
 */
function vidrio(): ShaderMaterial {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  return new ShaderMaterial({
    uniforms: {
      uCian: { value: new Color(TINTAS.cian) },
      uPapel: { value: new Color(TINTAS.papelClaro) },
      uTrama: { value: 5.5 * dpr },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCian;
      uniform vec3 uPapel;
      uniform float uTrama;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        float borde = 1.0 - max(dot(n, normalize(vV)), 0.0);
        vec2 q = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678) * (gl_FragCoord.xy / uTrama);
        float radio = smoothstep(0.5, 0.97, borde) * 0.55;
        float punto = 1.0 - smoothstep(radio - 0.08, radio + 0.08, length(fract(q) - 0.5));
        vec4 color = vec4(uCian, 0.09 + punto * 0.6);
        float a = dot(n, normalize(vec3(-0.66, 0.6, 0.45)));
        float b = dot(n, normalize(vec3(-0.5, 0.46, 0.74)));
        float luna = step(0.9, a) * (1.0 - step(0.955, b));
        float chispa = step(0.996, dot(n, normalize(vec3(-0.2, 0.66, 0.73))));
        color = mix(color, vec4(uPapel, 0.96), max(luna, chispa));
        gl_FragColor = color;
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
  });
}

/** Copos de papel con su contorno de tinta: se leen sobre el papel y sobre la noche. */
export function materialCopos(tam: number): PointsMaterial {
  const m = new PointsMaterial({ color: TINTAS.papelClaro, size: tam, sizeAttenuation: true });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float dCopo = length(gl_PointCoord - 0.5);
      if (dCopo > 0.5) discard;
      outgoingLight = mix(outgoingLight, vec3(0.007), step(0.3, dCopo));
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'copo-entintado';
  return m;
}

// ── La bola ───────────────────────────────────────────────────

const R = 1.25; // radio de la cúpula
const CY = 0.75; // centro de la cúpula sobre la base
const RI = 1.12; // hasta dónde llega la nieve
const MONTE = 0.98;
const ALTO_MONTE = 0.24;
const suelo = (x: number, z: number): number => {
  const r2 = (x * x + z * z) / (MONTE * MONTE);
  return 0.02 + (r2 < 1 ? ALTO_MONTE * Math.sqrt(1 - r2) : 0);
};

/** «Nuestra primera Navidad · 2026» → «Nuestra primera Navidad» / «2026». */
function partirGrabado(texto: string): [string, string] {
  const i = texto.lastIndexOf('·');
  return i < 0 ? [texto.trim(), ''] : [texto.slice(0, i).trim(), texto.slice(i + 1).trim()];
}

function corazonPintado(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.fill();
  c.stroke();
}

/** La piel de la base: u = 0.5 mira al frente (thetaStart = π). */
function pintarBase(c: CanvasRenderingContext2D, w: number, h: number, grabado: string): void {
  c.fillStyle = TINTAS.rojo;
  c.fillRect(0, 0, w, h);
  const y0 = h * 0.17;
  const y1 = h * 0.83;
  c.fillStyle = TINTAS.tinta;
  c.fillRect(0, y0 - h * 0.035, w, y1 - y0 + h * 0.07);
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(0, y0, w, y1 - y0);
  // Puntadas de papel en el rojo, arriba y abajo.
  c.fillStyle = TINTAS.papelClaro;
  for (let x = 0; x < w; x += w / 120) {
    c.fillRect(x, h * 0.055, w / 340, h * 0.03);
    c.fillRect(x, h * 0.915, w / 340, h * 0.03);
  }
  // Copos en la vuelta de atrás.
  c.strokeStyle = TINTAS.rojo;
  c.lineCap = 'round';
  c.lineWidth = h * 0.022;
  for (let i = 0; i < 9; i++) {
    const x = w * (0.04 + i * 0.033);
    for (const xx of [x, w - x]) {
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        const r = h * 0.09;
        c.beginPath();
        c.moveTo(xx - Math.cos(a) * r, h / 2 - Math.sin(a) * r);
        c.lineTo(xx + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
        c.stroke();
      }
    }
  }
  if (!grabado) return;
  const [uno, dos] = partirGrabado(grabado);
  const op = { color: TINTAS.rojo, contorno: TINTAS.tinta, sombra: TINTAS.cian };
  rotular(c, uno, w / 2, h * (dos ? 0.37 : 0.5), { ...op, ancho: w * 0.2, tam: h * 0.33, grosor: h * 0.035 });
  if (!dos) return;
  rotular(c, dos, w / 2, h * 0.67, { ...op, ancho: w * 0.1, tam: h * 0.3, grosor: h * 0.035 });
  c.fillStyle = TINTAS.rojo;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = h * 0.02;
  for (const x of [w / 2 - h * 0.62, w / 2 + h * 0.62]) corazonPintado(c, x, h * 0.665, h * 0.085);
}

/** La nieve de adentro: en el marco de la bola (gira con ella). */
function crearNieve(cuantos: number, tam: number) {
  const pos = new Float32Array(cuantos * 3);
  const vel = new Float32Array(cuantos * 3);
  const quieto = new Uint8Array(cuantos);
  for (let i = 0; i < cuantos; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.82;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 2] = Math.sin(a) * r;
    pos[i * 3 + 1] = suelo(pos[i * 3]!, pos[i * 3 + 2]!);
    quieto[i] = 1;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const puntos = new Points(geo, materialCopos(tam));
  puntos.frustumCulled = false;

  let fluido = 0; // giro del agua (rad/s); el vidrio la arrastra de a poco
  let t = 0;
  return {
    puntos,
    agitar(fuerza: number) {
      for (let i = 0; i < cuantos; i++) {
        quieto[i] = 0;
        vel[i * 3] = (Math.random() - 0.5) * 1.8 * fuerza;
        vel[i * 3 + 1] = (0.5 + Math.random() * 1.7) * fuerza;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 1.8 * fuerza;
      }
      fluido += (Math.random() < 0.5 ? -1 : 1) * 4 * fuerza;
    },
    paso(dt: number, giro: number) {
      t += dt;
      fluido += (giro - fluido) * (1 - Math.exp(-dt * 1.3));
      const remolino = fluido - giro; // el agua contra el vidrio
      const fuerza = Math.min(1.5, Math.abs(remolino) / 5);
      const ang = remolino * dt * 0.85;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const freno = Math.exp(-dt * 2.4);
      let movidos = 0;
      for (let i = 0; i < cuantos; i++) {
        const j = i * 3;
        if (quieto[i]) {
          if (fuerza < 0.08 || Math.random() > fuerza * dt * 7) continue;
          quieto[i] = 0;
          vel[j + 1] = 0.4 + Math.random() * 1.3 * fuerza;
        }
        movidos++;
        let x = pos[j]!;
        let y = pos[j + 1]!;
        let z = pos[j + 2]!;
        // El remolino lleva los copos alrededor del eje de la bola.
        const xr = x * cos - z * sin;
        z = x * sin + z * cos;
        x = xr;
        vel[j] = (vel[j]! + (Math.random() - 0.5) * fuerza * dt * 5) * freno;
        vel[j + 1] = (vel[j + 1]! - 0.55 * dt + (Math.random() - 0.5) * fuerza * dt * 4) * freno;
        vel[j + 2] = (vel[j + 2]! + (Math.random() - 0.5) * fuerza * dt * 5) * freno;
        x += vel[j]! * dt + Math.sin(t * 1.7 + i) * 0.05 * dt;
        y += vel[j + 1]! * dt;
        z += vel[j + 2]! * dt + Math.cos(t * 1.3 + i * 1.7) * 0.05 * dt;
        // Adentro del vidrio.
        const dy = y - CY;
        const d = Math.hypot(x, dy, z);
        if (d > RI) {
          const k = RI / d;
          x *= k;
          z *= k;
          y = CY + dy * k;
          vel[j] = vel[j]! * 0.3;
          vel[j + 1] = vel[j + 1]! * 0.3;
          vel[j + 2] = vel[j + 2]! * 0.3;
        }
        // Al suelo: se queda quieto si el agua ya se calmó.
        const piso = suelo(x, z);
        if (y < piso) {
          y = piso;
          if (fuerza < 0.08) quieto[i] = 1;
          vel[j + 1] = Math.abs(vel[j + 1]!) * 0.2;
        }
        pos[j] = x;
        pos[j + 1] = y;
        pos[j + 2] = z;
      }
      if (movidos) geo.attributes.position!.needsUpdate = true;
    },
  };
}

export interface BolaNieve {
  /** La bola entera (se gira con el dedo, se coloca y se escala). */
  grupo: Group;
  /** Una tormenta adentro; `sacudir` además la bambolea. */
  agitar(fuerza?: number, sacudir?: boolean): void;
  /** Pinta (o borra) el grabado de la banda. */
  estampar(visible: boolean): void;
  /** Cada cuadro: nieve, bamboleo y corazón. */
  paso(dt: number): void;
}

/** `grosor` adelgaza la tinta (en una pantalla vertical el contorno sale más grueso que el objeto). */
export function crearBolaNieve(op: { grabado: string; grosor?: number }): BolaNieve {
  const g = op.grosor ?? 1;
  const grupo = new Group();
  const cuerpo = new Group();
  grupo.add(cuerpo);

  // La base: pie, cuerpo con la banda grabada y el aro donde asienta el vidrio.
  const ANCHO = 3072;
  const ALTO = 240;
  const piel: CanvasTexture = texturaPintada(ANCHO, ALTO, (c, w, h) => pintarBase(c, w, h, op.grabado));
  const base = new Group();
  base.add(malla(new CylinderGeometry(1.06, 1.17, 0.58, 72, 1, false, Math.PI, Math.PI * 2), '#ffffff', 0, -0.31, 0, { mapa: piel, trama: 5 }));
  base.add(malla(new CylinderGeometry(1.23, 1.29, 0.15, 72), 'rojo', 0, -0.675, 0, { brillo: true }));
  const aro = malla(new TorusGeometry(1.02, 0.065, 10, 72), 'amarillo', 0, 0, 0, { brillo: true });
  aro.rotation.x = Math.PI / 2;
  base.add(aro);
  entintar(base, 0.75 * g);

  // Adentro: el monte de nieve, el pino, la casita y nosotros.
  const interior = new Group();
  const monte = malla(new SphereGeometry(MONTE, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'papelClaro', 0, 0.02, 0);
  monte.scale.y = ALTO_MONTE / MONTE;
  const pino = crearPino();
  pino.position.set(-0.5, suelo(-0.5, -0.16) - 0.02, -0.16);
  const casita = crearCasita();
  casita.position.set(0.6, suelo(0.6, -0.24) - 0.02, -0.24);
  casita.rotation.y = -0.7;
  casita.scale.setScalar(0.95);
  const { grupo: pareja, corazon: latido } = crearPareja();
  pareja.position.set(0.02, suelo(0.02, 0.36) - 0.015, 0.36);
  pareja.scale.setScalar(1.28);
  interior.add(monte, pino, casita, pareja);
  entintar(interior, 0.42 * g, true, TINTAS.tinta, null);

  // La cúpula: se dibuja después de todo lo de adentro y escribe profundidad,
  // para que su contorno (casco invertido) solo asome por fuera del borde.
  const domo = new Mesh(new SphereGeometry(R, 64, 40, 0, Math.PI * 2, 0, Math.acos(-CY / R)), vidrio());
  domo.position.y = CY;
  domo.renderOrder = 2;
  entintar(domo, 0.75 * g, false);
  for (const casco of domo.children as Mesh[]) {
    casco.material = (casco.material as Material).clone();
    (casco.material as Material).transparent = true;
    casco.renderOrder = casco.renderOrder === 1 ? 4 : 3;
  }

  const nieve = crearNieve(240, 0.15);
  cuerpo.add(base, interior, nieve.puntos, domo);

  let anterior = grupo.rotation.y;
  let sacudida = 0;
  let t = 0;
  const alturaCorazon = latido.position.y;

  return {
    grupo,
    agitar(fuerza = 1, sacudir = false) {
      nieve.agitar(fuerza);
      if (sacudir && !movimientoReducido()) sacudida = 1;
    },
    estampar(visible) {
      const c = (piel.image as HTMLCanvasElement).getContext('2d')!;
      pintarBase(c, ANCHO, ALTO, visible ? op.grabado : '');
      piel.needsUpdate = true;
    },
    paso(dt) {
      if (dt <= 0) return;
      t += dt;
      const giro = (grupo.rotation.y - anterior) / dt;
      anterior = grupo.rotation.y;
      nieve.paso(dt, giro);
      if (sacudida > 0.002) {
        cuerpo.rotation.z = Math.sin(t * 26) * 0.11 * sacudida;
        cuerpo.position.x = Math.sin(t * 26 + 0.7) * 0.07 * sacudida;
        sacudida *= Math.exp(-dt * 3.2);
      } else if (sacudida) {
        sacudida = 0;
        cuerpo.rotation.z = 0;
        cuerpo.position.x = 0;
      }
      latido.position.y = alturaCorazon + Math.sin(t * 2.2) * 0.02;
      latido.rotation.y = Math.sin(t * 1.1) * 0.5;
    },
  };
}

/** La bola en su carta: nieva al abrirla, se gira (y se agita) con el dedo y vuelve a mostrar el grabado. */
export async function montarBolaNieve(
  lienzo: HTMLCanvasElement,
  op: { grabado: string },
): Promise<{ agitar(): void; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }] = await Promise.all([import('../tres/escenario'), import('../tres/giro'), import('../tres/tinta')]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 6.8, y: 1.1 });
  const bola = crearBolaNieve(op);
  bola.grupo.position.y = -0.52;
  esc.escena.add(bola.grupo);
  const reducido = movimientoReducido();
  if (!reducido) bola.agitar(0.7);
  const giro = girarConDedo(lienzo, bola.grupo, { eje: 'y' });
  esc.alCuadro((dt) => {
    giro.actualizar(dt);
    // Cuando se calma, vuelve despacio a mostrar el grabado.
    if (!giro.agarrado() && giro.velocidad() < 0.6) {
      const frente = Math.round(bola.grupo.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      bola.grupo.rotation.y += (frente - bola.grupo.rotation.y) * (1 - Math.exp(-dt * 1.4));
    }
    bola.paso(dt);
  });
  return { agitar: () => bola.agitar(1, true), foto: () => esc.foto() };
}
