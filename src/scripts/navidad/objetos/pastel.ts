/**
 * El pastel de cumpleaños: dos pisos sobre su plato, la cobertura que chorrea
 * pintada en la pared de cada piso (con su contorno de tinta), copetes de crema
 * en los bordes, chispitas de colores (una sola malla instanciada) y la cinta
 * «¡Feliz cumpleaños!» en el frente. Arriba, las velitas rayadas con su llama
 * de historieta que titila y su halo de trama. Se apagan tocándolas, con el
 * soplo del botón o con el de verdad: la llama se inclina, se apaga y sube un
 * hilito de humo. Al apagar la última salen papelitos de colores.
 */
import {
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  type BufferGeometry,
  type CanvasTexture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { movimientoReducido } from '../../imprenta';
import { crearEscenario } from '../tres/escenario';
import { girarConDedo } from '../tres/giro';
import { entintar, letrasListas, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

/** Azar con semilla: el pastel es siempre el mismo. */
function azar(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const suave = (k: number): number => k * k * (3 - 2 * k);
const entre = (k: number, a: number, b: number): number => Math.min(1, Math.max(0, (k - a) / (b - a)));

// ── Medidas ───────────────────────────────────────────────────
const PLATO = 0.13; // donde se apoya el pastel
const R1 = 1.1; // piso de abajo
const H1 = 0.72;
const R2 = 0.74; // piso de arriba
const H2 = 0.56;
const TOPE1 = PLATO + H1;
const TOPE2 = TOPE1 + H2;
const VELA_ALTO = 0.44;
const VELA_RADIO = 0.042;
const LLAMA = { ancho: 0.17, alto: 0.29 };
const HALO = 0.62;
/** Cuánto lejos del eje de una vela todavía cuenta como tocarla (medio dedo). */
const ALCANCE = 0.17;

// ── Las paredes pintadas ──────────────────────────────────────
interface Gota {
  x: number;
  ancho: number;
  largo: number;
}

/**
 * La cobertura que chorrea: borde ondulado y gotas largas y cortas con la
 * punta redonda, en papel claro con su línea de tinta. `libre` es el tramo del
 * frente donde las gotas se quedan cortas (para no tapar la cinta).
 */
function cobertura(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  op: { borde: number; largo: number; gotas: number; r: () => number; libre?: [number, number] },
): void {
  const paso = w / op.gotas;
  const gotas: Gota[] = Array.from({ length: op.gotas }, (_, i) => {
    const x = (i + 0.5) * paso + (op.r() - 0.5) * paso * 0.3;
    const ancho = paso * (0.26 + op.r() * 0.3);
    const corta = op.libre && x > op.libre[0] && x < op.libre[1];
    const largo = op.largo * (corta ? 0.1 + op.r() * 0.22 : 0.28 + op.r() * 0.72);
    // Sobre la cinta caen menos gotas (y cortas): parejas parecerían almenas.
    return corta && op.r() < 0.45 ? null : { x, ancho, largo };
  }).filter((g): g is Gota => g !== null);
  // Ondas enteras: el borde empalma en la costura de atrás.
  const borde = (x: number): number => op.borde + Math.sin((x / w) * Math.PI * 18) * h * 0.018;
  const trazar = (cerrar: boolean): void => {
    c.beginPath();
    c.moveTo(0, borde(0));
    for (const g of gotas) {
      const a = g.x - g.ancho / 2;
      const b = g.x + g.ancho / 2;
      const ya = borde(a);
      const yb = borde(b);
      const curva = g.ancho * 0.35;
      // La punta engorda un poco, como una gota de verdad.
      const gordo = g.ancho * 0.08;
      c.lineTo(a - curva, borde(a - curva));
      c.quadraticCurveTo(a, ya, a, ya + curva);
      c.lineTo(a - gordo, ya + g.largo);
      c.arc(g.x, ya + g.largo, g.ancho / 2 + gordo, Math.PI, 0, true);
      c.lineTo(b, yb + curva);
      c.quadraticCurveTo(b, yb, b + curva, borde(b + curva));
    }
    c.lineTo(w, borde(w));
    if (cerrar) {
      c.lineTo(w, -6);
      c.lineTo(0, -6);
      c.closePath();
    }
  };
  trazar(true);
  c.fillStyle = TINTAS.papelClaro;
  c.fill();
  trazar(false);
  c.lineJoin = 'round';
  c.lineWidth = 6;
  c.strokeStyle = TINTAS.tinta;
  c.stroke();
}

/** Piso de abajo: rosado de historieta (trama roja a 45° sobre papel claro) con la cinta del frente. */
function pintarPisoBajo(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TINTAS.rojo;
  const paso = w / 96;
  for (let j = 0; (j * paso) / 2 < h + paso; j++) {
    const y = (j * paso) / 2;
    for (let x = (j % 2) * (paso / 2); x < w + paso; x += paso) {
      c.beginPath();
      c.arc(x, y, paso * 0.29, 0, Math.PI * 2);
      c.fill();
    }
  }
  // La cinta: amarilla, con las puntas cortadas en V (u = 0.5 es el frente).
  const cx = w / 2;
  const ancho = w * 0.2;
  const y0 = h * 0.35;
  const y1 = h * 0.88;
  const pico = h * 0.14;
  c.beginPath();
  c.moveTo(cx - ancho / 2 - pico, y0);
  c.lineTo(cx + ancho / 2 + pico, y0);
  c.lineTo(cx + ancho / 2, (y0 + y1) / 2);
  c.lineTo(cx + ancho / 2 + pico, y1);
  c.lineTo(cx - ancho / 2 - pico, y1);
  c.lineTo(cx - ancho / 2, (y0 + y1) / 2);
  c.closePath();
  c.fillStyle = TINTAS.amarillo;
  c.fill();
  c.lineJoin = 'miter';
  c.lineWidth = 6;
  c.strokeStyle = TINTAS.tinta;
  c.stroke();
  const tam = (y1 - y0) * 0.44;
  rotular(c, '¡Feliz', cx, y0 + (y1 - y0) * 0.29, { ancho: ancho * 0.9, tam, color: TINTAS.tinta, sombra: TINTAS.rojo });
  rotular(c, 'cumpleaños!', cx, y0 + (y1 - y0) * 0.71, { ancho: ancho * 0.94, tam, color: TINTAS.tinta, sombra: TINTAS.rojo });
  cobertura(c, w, h, { borde: h * 0.17, largo: h * 0.42, gotas: 34, r: azar(5), libre: [w * 0.36, w * 0.64] });
}

/** Piso de arriba: chocolate con chispitas pintadas y la misma cobertura. */
function pintarPisoAlto(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.chocolate;
  c.fillRect(0, 0, w, h);
  const r = azar(9);
  const colores = [TINTAS.rojo, TINTAS.amarillo, TINTAS.cian, TINTAS.verde, TINTAS.papelClaro];
  c.lineCap = 'round';
  c.lineWidth = h * 0.045;
  for (let i = 0; i < 70; i++) {
    const x = r() * w;
    const y = h * (0.45 + r() * 0.5);
    const a = r() * Math.PI;
    const l = h * 0.06;
    c.strokeStyle = colores[i % colores.length]!;
    c.beginPath();
    c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  cobertura(c, w, h, { borde: h * 0.2, largo: h * 0.5, gotas: 24, r: azar(13) });
}

/** Rayas en espiral de una vela (dos hélices: empalman en la costura). */
function rayasVela(color: string): CanvasTexture {
  const t = texturaPintada(64, 64, (c, w, h) => {
    c.fillStyle = TINTAS.papelClaro;
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    const periodo = w / 2;
    for (let x = -w; x < w * 2; x += periodo) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + periodo * 0.45, 0);
      c.lineTo(x + periodo * 0.45 + w, h);
      c.lineTo(x + w, h);
      c.fill();
    }
  });
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(1, VELA_ALTO / (Math.PI * 2 * VELA_RADIO));
  return t;
}

/** La llama de historieta: gota amarilla con su corazón naranja y contorno de pincel. */
function texturaLlama(): CanvasTexture {
  return texturaPintada(128, 192, (c, w, h) => {
    const gota = (ancho: number, alto: number, base: number): void => {
      const x = w / 2;
      c.beginPath();
      c.moveTo(x, base - alto);
      c.bezierCurveTo(x + ancho * 0.3, base - alto * 0.62, x + ancho, base - alto * 0.42, x + ancho * 0.78, base - alto * 0.16);
      c.quadraticCurveTo(x + ancho * 0.5, base + alto * 0.04, x, base);
      c.quadraticCurveTo(x - ancho * 0.5, base + alto * 0.04, x - ancho * 0.78, base - alto * 0.16);
      c.bezierCurveTo(x - ancho, base - alto * 0.42, x - ancho * 0.3, base - alto * 0.62, x, base - alto);
      c.closePath();
    };
    c.lineJoin = 'round';
    gota(w * 0.36, h * 0.86, h * 0.94);
    c.fillStyle = TINTAS.amarillo;
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = TINTAS.tinta;
    c.stroke();
    gota(w * 0.17, h * 0.42, h * 0.88);
    c.fillStyle = TINTAS.naranja;
    c.fill();
    // Brillo de pincel.
    c.strokeStyle = TINTAS.papelClaro;
    c.lineCap = 'round';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(w / 2 - w * 0.04, h * 0.5, w * 0.16, Math.PI * 1.05, Math.PI * 1.35);
    c.stroke();
  });
}

/** El halo: trama de puntos amarillos que se achican hacia afuera (luz de historieta, sin degradados). */
function texturaHalo(): CanvasTexture {
  return texturaPintada(128, 128, (c, w) => {
    const centro = w / 2;
    const paso = 10;
    c.fillStyle = TINTAS.amarillo;
    for (let j = 0; (j * paso) / 2 <= w; j++) {
      const y = (j * paso) / 2;
      for (let x = (j % 2) * (paso / 2); x <= w; x += paso) {
        const d = Math.hypot(x - centro, y - centro) / centro;
        if (d >= 1) continue;
        c.beginPath();
        c.arc(x, y, paso * 0.5 * (1 - d) ** 0.85, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** El hilito de humo: un trazo en S de tinta gastada con dos bolitas. */
function texturaHumo(): CanvasTexture {
  return texturaPintada(64, 160, (c, w, h) => {
    c.strokeStyle = '#4a443a';
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(w / 2, h - 4);
    c.bezierCurveTo(w * 0.92, h * 0.78, w * 0.08, h * 0.55, w * 0.5, h * 0.36);
    c.bezierCurveTo(w * 0.78, h * 0.25, w * 0.66, h * 0.14, w * 0.46, h * 0.12);
    c.stroke();
    c.fillStyle = TINTAS.papelClaro;
    c.lineWidth = 4;
    for (const [x, y, r] of [
      [0.68, 0.24, 0.13],
      [0.32, 0.08, 0.1],
    ] as const) {
      c.beginPath();
      c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  });
}

// ── La crema ──────────────────────────────────────────────────
/** Una corona de copetes alrededor de un borde, ya fundida en una sola geometría. */
function corona(forma: BufferGeometry, n: number, radio: number, y: number, escala: number): BufferGeometry[] {
  const m = new Matrix4();
  const q = new Quaternion();
  const eje = new Vector3(0, 1, 0);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    q.setFromAxisAngle(eje, a * 3);
    m.compose(new Vector3(Math.sin(a) * radio, y, Math.cos(a) * radio), q, new Vector3(escala, escala, escala));
    return forma.clone().applyMatrix4(m);
  });
}

function crearCrema(): Mesh {
  // Copete de manga: un remolino con punta.
  const copete = new LatheGeometry(
    [
      [0.0001, 0],
      [0.082, 0],
      [0.09, 0.028],
      [0.078, 0.058],
      [0.05, 0.082],
      [0.02, 0.096],
      [0.0001, 0.102],
    ].map(([x, y]) => new Vector2(x, y)),
    12,
  );
  const bolita = new SphereGeometry(0.062, 10, 7);
  bolita.scale(1, 0.72, 1);
  const piezas = [
    ...corona(copete, 26, R1 - 0.08, TOPE1 - 0.012, 1),
    ...corona(copete, 19, R2 - 0.075, TOPE2 - 0.012, 0.95),
    ...corona(bolita, 30, R1 + 0.015, PLATO + 0.035, 1),
    ...corona(bolita, 22, R2 + 0.012, TOPE1 + 0.03, 0.9),
  ];
  const malla = new Mesh(mergeGeometries(piezas), plancha('papelClaro', { trama: 4.5 }));
  // Contorno fino y sin plancha corrida: tantos copetes juntos con el grueso se ven como dientes.
  entintar(malla, 0.5, false, TINTAS.tinta, null);
  copete.dispose();
  bolita.dispose();
  for (const p of piezas) p.dispose();
  return malla;
}

// ── Las chispitas ─────────────────────────────────────────────
function crearChispas(lejos: Vector2[]): InstancedMesh {
  const r = azar(21);
  const colores = [TINTAS.rojo, TINTAS.amarillo, TINTAS.cian, TINTAS.verde, TINTAS.naranja, TINTAS.azulNoche].map((c) => new Color(c));
  const puestos: { x: number; y: number; z: number; a: number }[] = [];
  const sembrar = (n: number, r0: number, r1: number, y: number): void => {
    let intentos = 0;
    while (n > 0 && intentos++ < 600) {
      const radio = Math.sqrt(r() * (r1 * r1 - r0 * r0) + r0 * r0);
      const a = r() * Math.PI * 2;
      const x = Math.sin(a) * radio;
      const z = Math.cos(a) * radio;
      // Ni encima de una vela ni pegada a otra chispa.
      if (lejos.some((v) => Math.hypot(v.x - x, v.y - z) < 0.085)) continue;
      if (puestos.some((p) => p.y === y && Math.hypot(p.x - x, p.z - z) < 0.06)) continue;
      puestos.push({ x, y, z, a: r() * Math.PI });
      n--;
    }
  };
  sembrar(46, 0.05, R2 - 0.16, TOPE2 + 0.012);
  sembrar(40, R2 + 0.1, R1 - 0.16, TOPE1 + 0.012);
  const chispas = new InstancedMesh(new CapsuleGeometry(0.0135, 0.046, 2, 6), plancha('#ffffff', { trama: 3.5 }), puestos.length);
  chispas.userData.sinContorno = true;
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const uno = new Vector3(1, 1, 1);
  puestos.forEach((p, i) => {
    q.setFromEuler(e.set(Math.PI / 2, p.a, 0, 'YXZ'));
    m.compose(new Vector3(p.x, p.y, p.z), q, uno);
    chispas.setMatrixAt(i, m);
    chispas.setColorAt(i, colores[i % colores.length]!);
  });
  return chispas;
}

// ── Las velas ─────────────────────────────────────────────────
interface Vela {
  grupo: Group;
  llama: Sprite;
  halo: Sprite;
  humo: Sprite;
  fase: number;
  prendida: boolean;
  /** Tamaño de la llama: 1 prendida, 0 apagada. */
  vida: number;
  /** Lo que se inclina por el soplo (0–1). */
  empuje: number;
  /** Animación en curso: apagarse o prenderse (t avanza; negativo es espera). */
  anim: { tipo: 'apagar' | 'prender'; t: number; dur: number; listo: () => void } | null;
  /** Edad del hilito de humo (0–1), o -1 si no hay. */
  humoK: number;
}

/** Dónde va cada vela sobre el piso de arriba (x, z). Ninguna tapa el frente. */
function puestosVelas(n: number): Vector2[] {
  if (n === 1) return [new Vector2(0, 0)];
  const radio = n <= 3 ? 0.26 : n <= 6 ? 0.38 : 0.44;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return new Vector2(Math.sin(a) * radio, Math.cos(a) * radio);
  });
}

function crearVelas(puestos: Vector2[]): Vela[] {
  const cuerpo = new CylinderGeometry(VELA_RADIO, VELA_RADIO, VELA_ALTO, 16);
  const mecha = new CylinderGeometry(0.008, 0.008, 0.07, 5);
  const tinta = plancha('tinta');
  const rayas = [TINTAS.rojo, TINTAS.cian, TINTAS.verde, TINTAS.naranja, TINTAS.azulNoche].map((c) => plancha('#ffffff', { mapa: rayasVela(c), brillo: true }));
  const llama = texturaLlama();
  const halo = texturaHalo();
  const humo = texturaHumo();
  return puestos.map((p, i) => {
    const grupo = new Group();
    grupo.position.set(p.x, TOPE2, p.y);
    const vela = new Mesh(cuerpo, rayas[i % rayas.length]!);
    vela.position.y = VELA_ALTO / 2;
    vela.rotation.y = i * 1.3;
    entintar(vela, 0.55);
    const m = new Mesh(mecha, tinta);
    m.position.y = VELA_ALTO + 0.03;
    m.userData.sinContorno = true;
    const s = new Sprite(new SpriteMaterial({ map: llama, transparent: true, depthWrite: false, alphaTest: 0.02 }));
    s.center.set(0.5, 0.06);
    s.position.y = VELA_ALTO + 0.035;
    s.renderOrder = 3;
    const h = new Sprite(new SpriteMaterial({ map: halo, transparent: true, depthWrite: false }));
    h.position.y = VELA_ALTO + 0.13;
    h.renderOrder = 2;
    const u = new Sprite(new SpriteMaterial({ map: humo, transparent: true, depthWrite: false }));
    u.center.set(0.5, 0);
    u.visible = false;
    u.renderOrder = 2;
    grupo.add(vela, m, s, h, u);
    return { grupo, llama: s, halo: h, humo: u, fase: i * 2.399, prendida: true, vida: 1, empuje: 0, anim: null, humoK: -1 };
  });
}

// ── Los papelitos ─────────────────────────────────────────────
interface Papelitos {
  malla: InstancedMesh;
  lanzar(): void;
  mover(dt: number): void;
}

function crearPapelitos(desde: number): Papelitos {
  const N = 56;
  const malla = new InstancedMesh(new PlaneGeometry(0.06, 0.1), new MeshBasicMaterial({ side: DoubleSide }), N);
  malla.userData.sinContorno = true;
  malla.visible = false;
  malla.frustumCulled = false;
  const colores = [TINTAS.rojo, TINTAS.amarillo, TINTAS.cian, TINTAS.verde, TINTAS.naranja, TINTAS.tinta].map((c) => new Color(c));
  for (let i = 0; i < N; i++) malla.setColorAt(i, colores[i % colores.length]!);
  const r = azar(33);
  const pos = Array.from({ length: N }, () => new Vector3());
  const vel = Array.from({ length: N }, () => new Vector3());
  const giro = Array.from({ length: N }, () => new Vector3());
  const ang = Array.from({ length: N }, () => new Euler());
  const m = new Matrix4();
  const q = new Quaternion();
  const uno = new Vector3(1, 1, 1);
  let vida = 0;
  return {
    malla,
    lanzar() {
      vida = 2.8;
      malla.visible = true;
      for (let i = 0; i < N; i++) {
        const a = r() * Math.PI * 2;
        const abre = 0.6 + r() * 1.5;
        pos[i]!.set((r() - 0.5) * 0.5, desde, (r() - 0.5) * 0.5);
        vel[i]!.set(Math.cos(a) * abre, 2.2 + r() * 1.5, Math.sin(a) * abre * 0.5 + 0.35);
        giro[i]!.set((r() - 0.5) * 14, (r() - 0.5) * 10, (r() - 0.5) * 14);
        ang[i]!.set(r() * 6, r() * 6, r() * 6);
      }
    },
    mover(dt) {
      if (vida <= 0) return;
      vida -= dt;
      for (let i = 0; i < N; i++) {
        const v = vel[i]!;
        v.y -= 4.2 * dt;
        // El aire frena el papel: cae despacio y meciéndose.
        v.multiplyScalar(Math.exp(-dt * 1.6));
        pos[i]!.addScaledVector(v, dt);
        pos[i]!.x += Math.sin(vida * 5 + i) * dt * 0.25;
        const a = ang[i]!;
        a.set(a.x + giro[i]!.x * dt, a.y + giro[i]!.y * dt, a.z + giro[i]!.z * dt);
        m.compose(pos[i]!, q.setFromEuler(a), uno);
        malla.setMatrixAt(i, m);
      }
      malla.instanceMatrix.needsUpdate = true;
      if (vida <= 0) malla.visible = false;
    },
  };
}

// ── El conjunto ───────────────────────────────────────────────
export interface Pastel {
  grupo: Group;
  velas: Vela[];
  papelitos: Papelitos;
}

export function crearPastel(velas: number): Pastel {
  const grupo = new Group();
  const plato = new Mesh(
    new LatheGeometry(
      [
        [0.0001, 0],
        [1.22, 0],
        [1.34, 0.025],
        [1.46, 0.1],
        [1.48, 0.15],
        [1.4, 0.16],
        [1.26, PLATO],
        [0.0001, PLATO],
      ].map(([x, y]) => new Vector2(x, y)),
      64,
    ),
    plancha('cian', { brillo: true }),
  );
  const crema = plancha('papelClaro', { trama: 4.5 });
  // thetaStart = π: el frente (+z) queda en u = 0.5, donde va la cinta, y la costura atrás.
  const bajo = new Mesh(new CylinderGeometry(R1, R1, H1, 72, 1, false, Math.PI), [plancha('#ffffff', { mapa: texturaPintada(2048, 232, pintarPisoBajo) }), crema, crema]);
  bajo.position.y = PLATO + H1 / 2;
  const alto = new Mesh(new CylinderGeometry(R2, R2, H2, 64, 1, false, Math.PI), [plancha('#ffffff', { mapa: texturaPintada(2048, 248, pintarPisoAlto) }), crema, crema]);
  alto.position.y = TOPE1 + H2 / 2;
  grupo.add(plato, bajo, alto, crearCrema());
  entintar(grupo, 0.85);

  const n = Math.max(1, Math.min(12, Math.round(velas) || 1));
  const puestos = puestosVelas(n);
  grupo.add(crearChispas(puestos));
  const listaVelas = crearVelas(puestos);
  for (const v of listaVelas) grupo.add(v.grupo);
  return { grupo, velas: listaVelas, papelitos: crearPapelitos(TOPE2 + VELA_ALTO + 0.2) };
}

// ── En la carta ───────────────────────────────────────────────
export interface PastelMontado {
  foto(): Promise<Blob | null>;
  /** Apaga la vela i (con su soplito); se resuelve cuando ya sale el humo. */
  apagar(i: number, reducido: boolean): Promise<void>;
  /** El soplo del botón: las apaga en cadena, de izquierda a derecha. */
  soplar(reducido: boolean): Promise<void>;
  /** Las vuelve a prender todas, una tras otra cada `paso` segundos. */
  prender(reducido: boolean, paso?: number): void;
  /** Viento del soplo de verdad (0–1): las llamas se inclinan. */
  viento(k: number): void;
  /** Los papelitos de colores. */
  festejar(): void;
  /** Las que siguen prendidas. */
  prendidas(): number[];
}

const DUR_APAGAR = 0.42;
const DUR_PRENDER = 0.5;
const DUR_HUMO = 2.1;

export async function montarPastel(
  lienzo: HTMLCanvasElement,
  op: { velas: number; apagadas: boolean; alTocar: (i: number) => void },
): Promise<PastelMontado> {
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 5.7, y: 2.75 });
  esc.camara.lookAt(0, 0.95, 0);
  const p = crearPastel(op.velas);
  esc.escena.add(p.grupo, p.papelitos.malla);
  const quieto = movimientoReducido();
  const giro = girarConDedo(lienzo, p.grupo, { eje: 'y' });
  // Llega girando hasta dejar la cinta al frente.
  let llegada = quieto ? 1 : 0;
  p.grupo.rotation.y = quieto ? 0 : -Math.PI * 0.7;

  for (const v of p.velas) if (op.apagadas) Object.assign(v, { prendida: false, vida: 0 });

  let viento = 0;
  let vientoVisto = 0;

  const terminar = (v: Vela): void => {
    const a = v.anim;
    if (!a) return;
    v.anim = null;
    if (a.tipo === 'apagar') {
      v.vida = 0;
      v.empuje = 0;
      if (!quieto) v.humoK = 0;
    } else v.vida = 1;
    a.listo();
  };

  const pintarVela = (v: Vela, t: number): void => {
    const temblor = quieto ? 0 : Math.sin(t * 11 + v.fase) * 0.07 + Math.sin(t * 17.3 + v.fase * 2) * 0.05;
    const inclina = Math.max(v.empuje, v.prendida ? vientoVisto * (0.85 + Math.sin(t * 23 + v.fase) * 0.15) : 0);
    const tam = v.vida;
    v.llama.visible = v.halo.visible = tam > 0.002;
    if (v.llama.visible) {
      v.llama.scale.set(LLAMA.ancho * tam * (1 + inclina * 0.22 - temblor * 0.5), LLAMA.alto * tam * (1 + temblor - inclina * 0.28), 1);
      // Rotación negativa: la punta se va a la derecha, con el soplo.
      v.llama.material.rotation = -inclina * 0.95 + (quieto ? 0 : Math.sin(t * 6.3 + v.fase) * 0.06);
      v.halo.scale.setScalar(HALO * (0.55 + 0.45 * tam) * (1 + temblor * 0.6));
      v.halo.material.opacity = Math.min(1, tam * 1.4) * (0.9 + temblor);
    }
    if (v.humoK >= 0) {
      const k = v.humoK;
      v.humo.visible = true;
      v.humo.position.set(Math.sin(k * 5 + v.fase) * 0.03, VELA_ALTO + 0.05 + k * 0.32, 0);
      v.humo.scale.set(0.16 + k * 0.08, 0.38 + k * 0.24, 1);
      v.humo.material.opacity = Math.min(1, k * 9) * (1 - k) ** 1.3;
      v.humo.material.rotation = Math.sin(k * 4 + v.fase) * 0.12;
    } else v.humo.visible = false;
  };

  esc.alCuadro((dt, t) => {
    if (llegada < 1) {
      llegada = Math.min(1, llegada + dt / 1.4);
      p.grupo.rotation.y = -Math.PI * 0.7 * (1 - llegada) ** 3;
    } else giro.actualizar(dt);
    vientoVisto += (viento - vientoVisto) * Math.min(1, dt * 10);
    for (const v of p.velas) {
      const a = v.anim;
      if (a) {
        a.t += dt;
        const k = entre(a.t, 0, a.dur);
        if (a.tipo === 'apagar') {
          // Primero se dobla con el soplo; después se encoge y se va.
          v.empuje = suave(entre(k, 0, 0.55));
          v.vida = 1 - suave(entre(k, 0.5, 1));
        } else v.vida = 1 - (1 - k) ** 3;
        if (a.t >= a.dur) terminar(v);
      }
      if (v.humoK >= 0) {
        v.humoK += dt / DUR_HUMO;
        if (v.humoK >= 1) v.humoK = -1;
      }
      pintarVela(v, t);
    }
    p.papelitos.mover(dt);
  });

  /** Arranca una animación; si el lienzo no se ve (no hay cuadros), se cierra sola a tiempo. */
  const animar = (v: Vela, tipo: 'apagar' | 'prender', espera: number): Promise<void> =>
    new Promise((listo) => {
      if (v.anim) terminar(v);
      const dur = tipo === 'apagar' ? DUR_APAGAR : DUR_PRENDER;
      v.anim = { tipo, t: -espera, dur, listo };
      setTimeout(() => {
        if (v.anim?.listo === listo) {
          terminar(v);
          pintarVela(v, 0);
          esc.dibujar();
        }
      }, (espera + dur) * 1000 + 700);
    });

  const apagar = (i: number, reducido: boolean, espera = 0): Promise<void> => {
    const v = p.velas[i];
    if (!v || !v.prendida) return Promise.resolve();
    v.prendida = false;
    if (reducido) {
      if (v.anim) terminar(v);
      Object.assign(v, { vida: 0, empuje: 0 });
      pintarVela(v, 0);
      esc.dibujar();
      return Promise.resolve();
    }
    return animar(v, 'apagar', espera);
  };

  // Un toque (no un arrastre) sobre una vela prendida la apaga.
  const rayo = new Raycaster();
  const punto = new Vector2();
  const [pie, punta, enRayo] = [new Vector3(), new Vector3(), new Vector3()];
  let toque: { x: number; y: number; t: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) toque = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  lienzo.addEventListener('pointerup', (e) => {
    const fue = toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 8 && performance.now() - toque.t < 500;
    toque = null;
    if (!fue) return;
    const caja = lienzo.getBoundingClientRect();
    punto.set(((e.clientX - caja.left) / caja.width) * 2 - 1, -((e.clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(punto, esc.camara);
    // La vela prendida más cercana al dedo a lo largo del rayo: su eje (vela y llama) con un margen generoso.
    let elegida = -1;
    let cerca = Infinity;
    p.velas.forEach((v, i) => {
      if (!v.prendida) return;
      v.grupo.localToWorld(pie.set(0, 0.05, 0));
      v.grupo.localToWorld(punta.set(0, VELA_ALTO + LLAMA.alto, 0));
      if (rayo.ray.distanceSqToSegment(pie, punta, enRayo) > ALCANCE ** 2) return;
      const lejos = enRayo.distanceTo(rayo.ray.origin);
      if (lejos < cerca) [cerca, elegida] = [lejos, i];
    });
    if (elegida >= 0) op.alTocar(elegida);
  });

  const donde = new Vector3();
  const enPantalla = (v: Vela): Vector3 => v.llama.getWorldPosition(donde).project(esc.camara).clone();

  if (import.meta.env.DEV) {
    // Para las pruebas: dónde tocar cada vela prendida (en px de la ventana).
    (globalThis as Record<string, unknown>).__velasPastel = () => {
      const caja = lienzo.getBoundingClientRect();
      return p.velas
        .filter((v) => v.prendida)
        .map((v) => {
          const s = enPantalla(v);
          return [caja.left + ((s.x + 1) / 2) * caja.width, caja.top + ((1 - s.y) / 2) * caja.height - 6];
        });
    };
  }

  return {
    foto: () => esc.foto(),
    apagar: (i, reducido) => apagar(i, reducido),
    soplar: async (reducido) => {
      const vivas = p.velas.map((v, i) => ({ v, i })).filter(({ v }) => v.prendida);
      if (reducido) {
        for (const { i } of vivas) void apagar(i, true);
        return;
      }
      // El soplo cruza de izquierda a derecha: cada llama se apaga cuando le llega.
      const xs = vivas.map(({ v }) => enPantalla(v).x);
      const min = Math.min(...xs);
      const ancho = Math.max(0.001, Math.max(...xs) - min);
      await Promise.all(vivas.map(({ i }, j) => apagar(i, false, 0.12 + ((xs[j]! - min) / ancho) * 0.5)));
    },
    prender: (reducido, paso = 0.08) => {
      for (const v of p.velas) {
        if (v.prendida) continue;
        v.prendida = true;
        v.humoK = -1;
        if (reducido) {
          if (v.anim) terminar(v);
          Object.assign(v, { vida: 1, empuje: 0 });
          pintarVela(v, 0);
        } else void animar(v, 'prender', p.velas.indexOf(v) * paso);
      }
      esc.dibujar();
    },
    viento: (k) => {
      viento = Math.max(0, Math.min(1, k));
    },
    festejar: () => p.papelitos.lanzar(),
    prendidas: () => p.velas.flatMap((v, i) => (v.prendida ? [i] : [])),
  };
}
