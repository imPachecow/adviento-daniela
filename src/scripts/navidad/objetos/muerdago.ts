/**
 * «Bajo el muérdago»: un ramito de muérdago (tres pares de hojas verdes,
 * racimo de bayas claras y lazo rojo) colgado de un hilo, que puede brotar
 * hoja por hoja; y el Colibrí morado de Cosechas: vaso de plástico
 * transparente lleno de batido morado, tapa de domo y pitillo a rayas.
 */
import {
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { movimientoReducido } from '../../imprenta';
import { crearEscenario } from '../tres/escenario';
import { girarConDedo } from '../tres/giro';
import { entintar, letrasListas, MANO, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

// ── El muérdago ───────────────────────────────────────────────
function formaHoja(): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.17, 0.12, 0.2, 0.72, 0.07, 0.97);
  s.quadraticCurveTo(0, 1.05, -0.07, 0.97);
  s.bezierCurveTo(-0.2, 0.72, -0.17, 0.12, 0, 0);
  return s;
}

/** Una hoja gruesita, un poco curvada hacia adelante (la punta se levanta). */
function geometriaHoja(): ExtrudeGeometry {
  const geo = new ExtrudeGeometry(formaHoja(), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 2, curveSegments: 12 });
  const pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) - 0.01 + y * y * 0.16);
  }
  return geo;
}

/** Hojas (ángulo desde abajo, largo, giro sobre su nervio, inclinación hacia ella). */
const HOJAS = [
  { a: -0.2, largo: 1.1, giro: 0.4, inc: 0.34, z: 0.07 },
  { a: 0.22, largo: 1.06, giro: -0.4, inc: 0.32, z: 0.07 },
  { a: -0.6, largo: 1, giro: 0.55, inc: 0.12, z: 0 },
  { a: 0.62, largo: 1.02, giro: -0.55, inc: 0.12, z: 0 },
  { a: -0.98, largo: 0.84, giro: 0.65, inc: -0.18, z: -0.06 },
  { a: 1.0, largo: 0.86, giro: -0.65, inc: -0.18, z: -0.06 },
];
const BAYAS: [number, number, number][] = [
  [-0.1, -0.1, 0.17],
  [0.1, -0.08, 0.18],
  [0.0, -0.24, 0.2],
  [-0.19, -0.22, 0.08],
  [0.2, -0.21, 0.09],
  [0.0, 0.02, 0.15],
  [-0.07, -0.34, 0.1],
];

/** Salida con un poco de rebote (de 0 a 1, pasando de largo). */
const brote = (x: number): number => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c = 1.9;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export interface Muerdago {
  /** Lo que cuelga: el punto de amarre está en su origen. */
  colgante: Group;
  /** El ramito (lazo, hojas y bayas), al final del hilo. */
  ramito: Group;
  /** Brota de 0 a 1: baja el hilo, se ata el lazo, salen las hojas y revientan las bayas. Devuelve cuántas piezas ya salieron. */
  crecer(k: number): number;
  mecer(dt: number, t: number): void;
  empujar(fuerza: number): void;
}

export function crearMuerdago(op: { hilo?: number } = {}): Muerdago {
  const largo = op.hilo ?? 0.5;
  const ramito = new Group();

  const vena = texturaPintada(128, 320, (c, w, h) => {
    c.fillStyle = TINTAS.verde;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = TINTAS.tinta;
    c.lineCap = 'round';
    c.lineWidth = w * 0.05;
    c.beginPath();
    c.moveTo(w / 2, h);
    c.quadraticCurveTo(w * 0.47, h * 0.5, w / 2, h * 0.1);
    c.stroke();
    // Nervios finitos, a medio pincel.
    c.lineWidth = w * 0.025;
    for (const y of [0.35, 0.55, 0.72]) {
      for (const lado of [-1, 1]) {
        c.beginPath();
        c.moveTo(w / 2, h * (1 - y));
        c.quadraticCurveTo(w * (0.5 + lado * 0.14), h * (1 - y - 0.04), w * (0.5 + lado * 0.24), h * (1 - y - 0.1));
        c.stroke();
      }
    }
  });
  vena.repeat.set(1 / 0.44, 1 / 1.08);
  vena.offset.set(0.5, 0);
  const verde = [plancha('#ffffff', { mapa: vena }), plancha('verde')];
  const geoHoja = geometriaHoja();

  const hojas: Object3D[] = HOJAS.map((h) => {
    const pivote = new Group();
    pivote.rotation.z = Math.PI + h.a;
    pivote.position.z = h.z;
    const hoja = new Mesh(geoHoja, verde);
    hoja.scale.setScalar(h.largo);
    hoja.rotation.set(h.inc, h.giro, 0, 'YXZ');
    pivote.add(hoja);
    ramito.add(pivote);
    return pivote;
  });

  const claro = plancha('papelClaro', { brillo: true });
  const geoBaya = new SphereGeometry(0.085, 16, 12);
  const geoPunto = new SphereGeometry(0.018, 6, 4);
  const tinta = plancha('tinta');
  const bayas: Object3D[] = BAYAS.map(([x, y, z]) => {
    const baya = new Mesh(geoBaya, claro);
    baya.position.set(x, y, z);
    const punto = new Mesh(geoPunto, tinta);
    punto.position.set(0.02, -0.035, 0.06);
    punto.userData.sinContorno = true;
    baya.add(punto);
    ramito.add(baya);
    return baya;
  });

  // El lazo rojo de arriba.
  const lazo = new Group();
  const cinta = plancha('rojo', { brillo: true });
  for (const lado of [-1, 1]) {
    const oreja = new Mesh(new TorusGeometry(0.12, 0.045, 8, 22), cinta);
    oreja.scale.set(1.3, 0.75, 0.55);
    oreja.position.set(lado * 0.15, 0.05, 0.04);
    oreja.rotation.z = lado * 0.32;
    const punta = new Mesh(new CylinderGeometry(0.035, 0.06, 0.3, 8), cinta);
    punta.scale.z = 0.4;
    punta.position.set(lado * 0.08, -0.13, 0.08);
    punta.rotation.z = lado * 0.42;
    lazo.add(oreja, punta);
  }
  const nudo = new Mesh(new SphereGeometry(0.065, 14, 10), cinta);
  nudo.scale.set(1, 0.95, 0.75);
  nudo.position.set(0, 0.04, 0.07);
  lazo.add(nudo);
  lazo.position.y = 0.12;
  ramito.add(lazo);
  entintar(ramito, 0.7);

  // El hilo nace en el amarre (origen) y baja hasta el lazo.
  const geoHilo = new CylinderGeometry(0.012, 0.012, largo, 6);
  geoHilo.translate(0, -largo / 2, 0);
  const hilo = new Mesh(geoHilo, tinta);
  hilo.userData.sinContorno = true;
  const colgante = new Group();
  ramito.position.y = -largo - 0.18;
  colgante.add(hilo, ramito);

  const piezas: { obj: Object3D; desde: number; dura: number }[] = [
    { obj: lazo, desde: 0.1, dura: 0.2 },
    ...hojas.map((obj, i) => ({ obj, desde: 0.2 + i * 0.085, dura: 0.24 })),
    ...bayas.map((obj, i) => ({ obj, desde: 0.66 + i * 0.045, dura: 0.16 })),
  ];

  let vaiven = 0;
  let velocidad = 0;
  return {
    colgante,
    ramito,
    crecer(k) {
      const bajada = Math.min(1, k / 0.14);
      hilo.scale.y = Math.max(0.001, bajada);
      ramito.position.y = (-largo - 0.18) * bajada;
      let salidas = 0;
      for (const p of piezas) {
        const x = (k - p.desde) / p.dura;
        p.obj.scale.setScalar(Math.max(0.001, brote(x)));
        if (x >= 0.35) salidas++;
      }
      return salidas;
    },
    mecer(dt, t) {
      velocidad += -vaiven * 8 * dt;
      velocidad *= Math.exp(-dt * 0.9);
      vaiven += velocidad * dt;
      colgante.rotation.z = vaiven + Math.sin(t * 1.25) * 0.04;
      ramito.rotation.y = Math.sin(t * 0.6) * 0.45;
    },
    empujar(fuerza) {
      velocidad += fuerza;
    },
  };
}

// ── El Colibrí morado ─────────────────────────────────────────
const ALTO_VASO = 1.6;
const radioVaso = (y: number): number => 0.44 + (0.16 * y) / ALTO_VASO;
const LLENO = 1.52;

/** Perfil del batido: pared con puntos parejos (para que la etiqueta no se estire). */
function perfilBatido(): Vector2[] {
  const puntos = [new Vector2(0.0001, 0.03), new Vector2(radioVaso(0.03) - 0.03, 0.03)];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const y = 0.05 + ((LLENO - 0.05) * i) / (n - 1);
    puntos.push(new Vector2(radioVaso(y) - 0.022, y));
  }
  puntos.push(new Vector2(0.0001, LLENO));
  return puntos;
}

/** Un colibrí de tinta, de perfil, para la etiqueta. */
function colibri(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = TINTAS.morado;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = 0.08;
  c.lineJoin = 'round';
  // Cuerpo y cola.
  c.beginPath();
  c.ellipse(0, 0, 0.55, 0.28, -0.35, 0, Math.PI * 2);
  c.moveTo(-0.45, 0.2);
  c.lineTo(-1.05, 0.62);
  c.lineTo(-0.82, 0.3);
  c.closePath();
  c.fill();
  c.stroke();
  // Cabeza, pico largo y ala.
  c.beginPath();
  c.arc(0.48, -0.28, 0.2, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(0.66, -0.32);
  c.lineTo(1.3, -0.48);
  c.stroke();
  c.fillStyle = TINTAS.verde;
  c.beginPath();
  c.moveTo(0.05, -0.15);
  c.quadraticCurveTo(-0.2, -0.95, -0.55, -0.85);
  c.quadraticCurveTo(-0.35, -0.4, 0.05, -0.15);
  c.fill();
  c.stroke();
  c.fillStyle = TINTAS.papelClaro;
  c.beginPath();
  c.arc(0.53, -0.32, 0.05, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function pintarBatido(c: CanvasRenderingContext2D, w: number, h: number, vPared: [number, number]): void {
  c.fillStyle = TINTAS.morado;
  c.fillRect(0, 0, w, h);
  // Semillitas de mora.
  let s = 5;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = TINTAS.tinta;
  for (let i = 0; i < 160; i++) {
    c.beginPath();
    c.ellipse(azar() * w, azar() * h, 2.2, 1.4, azar() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // La etiqueta al frente (u = 0.5, girada hacia ella).
  const y = (1 - (vPared[0] + vPared[1]) / 2) * h;
  const r = h * 0.17;
  c.fillStyle = TINTAS.papelClaro;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = 7;
  c.beginPath();
  c.ellipse(w / 2, y, r * 1.18, r, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  colibri(c, w / 2 - r * 0.05, y - r * 0.42, r * 0.38);
  rotular(c, 'Colibrí', w / 2, y + r * 0.2, { ancho: r * 2, tam: r * 0.46, color: TINTAS.rojo, contorno: TINTAS.tinta, grosor: 5 });
  rotular(c, 'morado', w / 2, y + r * 0.62, { ancho: r * 1.6, tam: r * 0.36, familia: MANO, color: TINTAS.tinta });
}

export interface Colibri {
  /** Todo el vaso (origen en la base). */
  grupo: Group;
  /** Lo que gira con el dedo (batido, tapa, pitillo); el brillo y el contorno del plástico se quedan. */
  vaso: Group;
}

export function crearColibri(): Colibri {
  const grupo = new Group();
  const vaso = new Group();

  // El batido (opaco, entintado: su contorno es el del vaso).
  const perfil = perfilBatido();
  const ultimo = perfil.length - 1;
  const vPared: [number, number] = [2 / ultimo, (ultimo - 1) / ultimo];
  const ancho = 1024;
  const alto = Math.round((ancho * ((LLENO - 0.05) / (2 * Math.PI * 0.5))) / (vPared[1] - vPared[0]));
  const piel = texturaPintada(ancho, alto, (c, w, h) => pintarBatido(c, w, h, vPared));
  const batido = new Mesh(new LatheGeometry(perfil, 48), plancha('#ffffff', { mapa: piel, trama: 5 }));
  batido.rotation.y = Math.PI;
  entintar(batido, 0.8);

  // El plástico: casi transparente, sin contorno propio.
  const plastico = plancha('cian', { transparente: true, opacidad: 0.2 });
  plastico.depthWrite = false;
  const pared = new Mesh(new LatheGeometry([new Vector2(0.0001, 0), new Vector2(radioVaso(0), 0), new Vector2(radioVaso(ALTO_VASO), ALTO_VASO)], 48), plastico);
  pared.userData.sinContorno = true;
  pared.renderOrder = 2;
  const DOMO: [number, number][] = [
    [0.615, ALTO_VASO],
    [0.6, 1.72],
    [0.5, 1.87],
    [0.32, 1.97],
    [0.13, 2.02],
  ];
  const domo = new Mesh(new LatheGeometry([...DOMO.map(([x, y]) => new Vector2(x, y)), new Vector2(0.0001, 2.02)], 48), plastico);
  domo.userData.sinContorno = true;
  domo.renderOrder = 3;

  // El borde de la tapa: un aro claro bien entintado.
  const borde = new Mesh(new TorusGeometry(radioVaso(ALTO_VASO) + 0.012, 0.04, 10, 48), plancha('papelClaro', { brillo: true }));
  borde.rotation.x = Math.PI / 2;
  borde.position.y = ALTO_VASO;
  entintar(borde, 0.7);

  // Pitillo amarillo con rayas rojas.
  const rayas = texturaPintada(64, 512, (c, w, h) => {
    c.fillStyle = TINTAS.amarillo;
    c.fillRect(0, 0, w, h);
    c.fillStyle = TINTAS.rojo;
    for (let y = 0; y < h; y += 48) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + 22);
      c.lineTo(w, y + 40);
      c.lineTo(0, y + 18);
      c.fill();
    }
  });
  const pitillo = new Mesh(new CylinderGeometry(0.055, 0.055, 1.55, 14), plancha('#ffffff', { mapa: rayas, brillo: true }));
  pitillo.position.set(0.1, 1.9, 0);
  pitillo.rotation.z = -0.17;
  entintar(pitillo, 0.75);

  vaso.add(batido, borde, pitillo, pared, domo);

  // Lo que no gira: el contorno del domo (su silueta es la misma desde cualquier lado) y el brillo del plástico.
  const silueta = [...DOMO.map(([x, y]) => new Vector3(x, y, 0)), ...DOMO.slice().reverse().map(([x, y]) => new Vector3(-x, y, 0))];
  const contorno = new Mesh(new TubeGeometry(new CatmullRomCurve3(silueta), 48, 0.02, 6, false), plancha('tinta'));
  contorno.userData.sinContorno = true;
  const brillo = plancha('papelClaro');
  const brillos = [-1.0, -0.84].map((a, i) => {
    const r = radioVaso(0.8) + 0.012;
    const tira = new Mesh(new PlaneGeometry(i ? 0.035 : 0.06, i ? 0.7 : 1.05), brillo);
    tira.position.set(Math.sin(a) * r, 0.8 + i * 0.12, Math.cos(a) * r);
    tira.rotation.y = a;
    tira.userData.sinContorno = true;
    return tira;
  });
  grupo.add(vaso, contorno, ...brillos);
  return { grupo, vaso };
}

// ── En la carta ───────────────────────────────────────────────
/** El Colibrí con el muérdago colgado encima: el vaso gira con el dedo y el muérdago se mece. */
export async function montarMuerdago(lienzo: HTMLCanvasElement): Promise<{ foto(): Promise<Blob | null> }> {
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 7.7, y: 0.4 });
  esc.camara.lookAt(0, -0.15, 0);
  // El muérdago arriba a la izquierda; el vaso abajo a la derecha (el pitillo no se le mete).
  const muerdago = crearMuerdago({ hilo: 1 });
  muerdago.colgante.position.set(-0.5, 2.65, 0.2);
  const colibri = crearColibri();
  colibri.grupo.position.set(0.35, -1.9, 0);
  colibri.grupo.scale.setScalar(0.88);
  esc.escena.add(muerdago.colgante, colibri.grupo);
  const quieto = movimientoReducido();
  colibri.vaso.rotation.y = quieto ? 0 : -Math.PI * 0.8;
  const giro = girarConDedo(lienzo, colibri.vaso, { eje: 'y', giroLibre: quieto ? 0 : 0.2, alSoltar: () => muerdago.empujar(0.3) });
  let llegada = quieto ? 1 : 0;
  esc.alCuadro((dt, t) => {
    if (llegada < 1) {
      llegada = Math.min(1, llegada + dt / 1.4);
      colibri.vaso.rotation.y = -Math.PI * 0.8 * (1 - llegada) ** 3;
    } else giro.actualizar(dt);
    muerdago.mecer(dt, t);
  });
  return { foto: () => esc.foto() };
}
