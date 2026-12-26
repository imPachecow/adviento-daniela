/**
 * Las doce uvas: un racimo morado de doce uvas con su brillo de pincel, que
 * cuelga de un sarmiento leñoso con dos hojas de parra y un zarcillo en
 * espiral. Se mece y gira con el dedo; tocar una uva la arranca de un tirón
 * (se suelta del pedúnculo y sube girando hacia ella).
 *
 * Las doce uvas son una sola malla instanciada, con sus dos cascos de tinta
 * (el negro y el cian fuera de registro) instanciados también: doce uvas,
 * tres dibujos. Todo el racimo son doce dibujos por cuadro.
 */
import {
  BackSide,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type MeshToonMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { movimientoReducido } from '../../imprenta';
import { crearEscenario } from '../tres/escenario';
import { girarConDedo } from '../tres/giro';
import { entintar, plancha, texturaPintada, TINTAS } from '../tres/tinta';

const TOTAL_UVAS = 12;
const RADIO_UVA = 0.23;

/** Azar con semilla: el racimo es siempre el mismo. */
function azar(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// ── Dónde va cada uva ─────────────────────────────────────────
/** Anillos alrededor del raquis, de arriba abajo (z positivo mira a ella): 4 + 4 + 3 + 1. */
const ANILLOS = [
  { y: -0.48, r: 0.37, n: 4, a0: 0.4 },
  { y: -0.9, r: 0.33, n: 4, a0: 1.18 },
  { y: -1.37, r: 0.27, n: 3, a0: 0.15 },
  { y: -1.78, r: 0, n: 1, a0: 0 },
];

interface Uva {
  pos: Vector3;
  escala: number;
}

function posiciones(): Uva[] {
  const r = azar(31);
  const uvas: Uva[] = [];
  for (const a of ANILLOS) {
    for (let j = 0; j < a.n; j++) {
      const ang = a.a0 + (j * Math.PI * 2) / a.n;
      uvas.push({
        pos: new Vector3(Math.sin(ang) * a.r, a.y + (r() - 0.5) * 0.06, Math.cos(ang) * a.r),
        escala: 0.93 + r() * 0.12,
      });
    }
  }
  return uvas;
}

// ── El casco de tinta, en versión instanciada ─────────────────
/*
 * El mismo contorno de pincel de tinta.ts (casco invertido de grosor casi
 * constante en pantalla), con instanceMatrix para que doce uvas se entinten en
 * un solo dibujo, y opacidad para el fundido de movimiento reducido.
 */
const VERTICE_CASCO = `
  uniform float uGrosor;
  uniform vec2 uDesfase;
  uniform float uEmpuje;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 nl = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      nl = mat3(instanceMatrix) * nl;
    #endif
    vec4 mv = modelViewMatrix * local;
    vec3 n = normalize(normalMatrix * nl);
    float escala = max(-mv.z, 0.5) * 0.01;
    mv.xyz += n * uGrosor * escala;
    mv.xy += uDesfase * escala * (uGrosor / 0.9);
    mv.z -= uEmpuje;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAGMENTO_CASCO = `
  uniform vec3 uColor;
  uniform float uOpacidad;
  void main() { gl_FragColor = vec4(uColor, uOpacidad); }
`;

function casco(grosor: number, color: string, registro: boolean, transparente = false): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uGrosor: { value: grosor },
      uColor: { value: new Color(color) },
      uDesfase: { value: registro ? [0.62, -0.46] : [0, 0] },
      uEmpuje: { value: registro ? 0.03 : 0 },
      uOpacidad: { value: 1 },
    },
    vertexShader: VERTICE_CASCO,
    fragmentShader: FRAGMENTO_CASCO,
    side: BackSide,
    transparent: transparente,
  });
}

const GROSOR_UVA = 0.8;

/**
 * La plancha morada con el brillo de pincel de la casa, retocado para una uva:
 * el reflejo se mide desde la cámara (así cae arriba a la izquierda, de frente)
 * y la mancha es más ancha (en una esfera chiquita, la de siempre no se ve).
 * Si la caja de tinta cambia su brillo, esto no hace nada y queda el de siempre.
 */
function morado(transparente = false): MeshToonMaterial {
  const m = plancha('morado', { brillo: true, transparente });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('reflect(vista, normalize(normal))', 'reflect(-vista, normalize(normal))').replace(', 38.0);', ', 7.0);');
  };
  const clave = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${clave}-uva`;
  return m;
}

// ── La hoja de parra ──────────────────────────────────────────
/** Cinco lóbulos en punta (ángulo desde la punta, alto) y dientes en el borde. */
const LOBULOS: [number, number][] = [
  [0, 1],
  [0.95, 0.82],
  [-0.95, 0.82],
  [1.9, 0.55],
  [-1.9, 0.55],
];
const CENTRO_HOJA = 0.07;

function radioHoja(th: number, dientes = true): number {
  let r = 0.15;
  for (const [c, h] of LOBULOS) r += h * 0.3 * Math.exp(-Math.abs(th - c) / 0.3);
  if (dientes) r *= 1 + 0.04 * Math.sin(th * 34);
  // El seno del pecíolo: cerca de abajo la hoja se hunde hacia el centro.
  return r * (0.2 + 0.8 * Math.min(1, (Math.PI - Math.abs(th)) / 0.55));
}

const puntoHoja = (th: number, dientes = true): [number, number] => {
  const r = radioHoja(th, dientes);
  return [Math.sin(th) * r, CENTRO_HOJA + Math.cos(th) * r];
};

function formaHoja(): Shape {
  const s = new Shape();
  const n = 180;
  for (let i = 0; i <= n; i++) {
    const [x, y] = puntoHoja(-Math.PI + (i / n) * Math.PI * 2);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}

const CAJA_HOJA = { x0: -0.4, y0: 0, ancho: 0.8, alto: 0.62 };

/** Verde de plancha con los nervios a pincel, del pecíolo a cada lóbulo. */
function texturaHoja(): ReturnType<typeof texturaPintada> {
  const t = texturaPintada(256, 200, (c, w, h) => {
    const aU = (x: number): number => ((x - CAJA_HOJA.x0) / CAJA_HOJA.ancho) * w;
    const aV = (y: number): number => (1 - (y - CAJA_HOJA.y0) / CAJA_HOJA.alto) * h;
    c.fillStyle = TINTAS.verde;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = TINTAS.tinta;
    c.lineCap = 'round';
    const [x0, y0] = [0, CENTRO_HOJA - radioHoja(Math.PI, false) + 0.02];
    for (const [ang, alto] of LOBULOS) {
      const [xp, yp] = puntoHoja(ang, false);
      const [xf, yf] = [x0 + (xp - x0) * 0.86, y0 + (yp - y0) * 0.86];
      c.lineWidth = w * (0.008 + alto * 0.01);
      c.beginPath();
      c.moveTo(aU(x0), aV(y0));
      c.quadraticCurveTo(aU((x0 + xf) / 2 + (yf - y0) * 0.05), aV((y0 + yf) / 2), aU(xf), aV(yf));
      c.stroke();
      // Nervios finitos a cada lado del nervio del lóbulo.
      c.lineWidth = w * 0.006;
      for (const f of [0.4, 0.64]) {
        const [xm, ym] = [x0 + (xf - x0) * f, y0 + (yf - y0) * f];
        for (const lado of [-1, 1]) {
          const a = Math.atan2(yf - y0, xf - x0) + lado * 0.75;
          c.beginPath();
          c.moveTo(aU(xm), aV(ym));
          c.lineTo(aU(xm + Math.cos(a) * 0.07 * alto), aV(ym + Math.sin(a) * 0.07 * alto));
          c.stroke();
        }
      }
    }
  });
  t.repeat.set(1 / CAJA_HOJA.ancho, 1 / CAJA_HOJA.alto);
  t.offset.set(-CAJA_HOJA.x0 / CAJA_HOJA.ancho, -CAJA_HOJA.y0 / CAJA_HOJA.alto);
  return t;
}

/**
 * Una hoja gruesita, un poco ahuecada: los bordes se van hacia atrás y la punta
 * se levanta. Las normales de la cara se quedan planas: la plancha la pinta pareja.
 */
function geometriaHoja(): ExtrudeGeometry {
  const geo = new ExtrudeGeometry(formaHoja(), { depth: 0.016, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 1, curveSegments: 4 });
  const pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) - x * x * 0.3 + y * y * 0.25);
  }
  return geo;
}

// ── El racimo ─────────────────────────────────────────────────
type Trio = [number, number, number];
/** Las dos hojas en el sarmiento: una grande a la izquierda y una chica atrás a la derecha. */
const HOJAS: { pos: Trio; giro: Trio; escala: number }[] = [
  { pos: [-0.5, 0.06, 0.05], giro: [-0.25, 0.25, 0.95], escala: 1.15 },
  { pos: [0.42, 0.07, -0.1], giro: [-0.35, -0.3, -0.85], escala: 0.8 },
];
const SARMIENTO = [new Vector3(-0.62, 0.05, -0.06), new Vector3(-0.3, -0.03, 0), new Vector3(0, 0.01, 0.03), new Vector3(0.32, 0.06, 0), new Vector3(0.58, 0.0, -0.06)];
const RAQUIS = [new Vector3(0, 0.01, 0.03), new Vector3(0.03, -0.2, 0.01), new Vector3(0, -0.45, 0), new Vector3(-0.01, -0.95, 0), new Vector3(0, -1.6, 0)];

/** Sarmiento, raquis y los doce pedúnculos con su nudito: una sola pieza de madera. */
function geometriaMadera(uvas: Uva[]): BufferGeometry {
  const piezas: BufferGeometry[] = [
    new TubeGeometry(new CatmullRomCurve3(SARMIENTO), 40, 0.055, 7, false),
    new TubeGeometry(new CatmullRomCurve3(RAQUIS), 40, 0.04, 6, false),
  ];
  for (const p of [SARMIENTO[0]!, SARMIENTO[SARMIENTO.length - 1]!]) piezas.push(new SphereGeometry(0.055, 8, 6).translate(p.x, p.y, p.z));
  for (const u of uvas) {
    const radial = new Vector3(u.pos.x, 0, u.pos.z);
    const largo = radial.length();
    if (largo > 0) radial.divideScalar(largo);
    const r = RADIO_UVA * u.escala;
    // Nace del raquis un poco más arriba y entra a la uva por arriba y por dentro.
    const desde = new Vector3(0, Math.min(u.pos.y + 0.2, -0.3), 0);
    const hasta = u.pos.clone().addScaledVector(radial, -r * 0.25).add(new Vector3(0, r * 0.95, 0));
    const medio = desde.clone().lerp(hasta, 0.5).add(new Vector3(0, 0.07, 0)).addScaledVector(radial, 0.04);
    piezas.push(new TubeGeometry(new QuadraticBezierCurve3(desde, medio, hasta), 6, 0.014, 5, false));
    // El nudito donde la uva estaba agarrada (se ve cuando ya la arrancó).
    piezas.push(new SphereGeometry(0.026, 7, 5).translate(hasta.x, hasta.y, hasta.z));
  }
  const madera = mergeGeometries(piezas);
  for (const g of piezas) g.dispose();
  return madera;
}

/** El zarcillo: sale del sarmiento y se enrosca en espiral plana (se lee como un rizo de pincel). */
function geometriaZarcillo(): TubeGeometry {
  const fin = SARMIENTO[SARMIENTO.length - 1]!;
  const puntos = [fin.clone(), new Vector3(fin.x + 0.1, fin.y - 0.06, fin.z + 0.02)];
  const centro = new Vector3(fin.x + 0.26, fin.y - 0.2, fin.z + 0.04);
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    const a = Math.PI * 0.95 + t * Math.PI * 4.2;
    const r = 0.17 * (1 - t * 0.8);
    puntos.push(new Vector3(centro.x + Math.cos(a) * r, centro.y + Math.sin(a) * r, centro.z + t * 0.1));
  }
  return new TubeGeometry(new CatmullRomCurve3(puntos), 120, 0.016, 5, false);
}

// ── En la carta ───────────────────────────────────────────────
export interface Uvas {
  /** El racimo lleno (aunque ya se lo haya comido), sobre fondo transparente. */
  foto(): Promise<Blob | null>;
  /** La uva que queda más de frente (para el botón «Arrancar una uva»). */
  siguiente(quitadas: number): number;
  /** Arranca la uva i: se resuelve cuando se suelta del pedúnculo (el vuelo sigue solo). */
  arrancar(i: number, reducido: boolean): Promise<void>;
  /** Vuelve a colgar el racimo lleno. */
  colgar(reducido: boolean): Promise<void>;
}

interface Vuelo {
  malla: Mesh;
  t: number;
  desde: Vector3;
  dir: Vector3;
  escala: Vector3;
  reducido: boolean;
  soltar: (() => void) | null;
  /** Materiales propios (solo el fundido): se liberan al terminar. */
  propios: Material[];
}

const TIRON = 0.2;
const VUELO = 0.95;
const FUNDIDO = 0.35;
const ARRIBA = 0.85;
/** El giro en que las hojas quedan de frente. */
const FRENTE = -0.25;

export async function montarUvas(lienzo: HTMLCanvasElement, op: { quitadas: number; alTocar: (i: number) => void }): Promise<Uvas> {
  const esc = crearEscenario(lienzo, { z: 5.9, y: 0.21 });
  const datos = posiciones();

  // Lo que cuelga: el amarre del hilo está en el origen (sobre el sarmiento).
  const colgante = new Group();
  colgante.position.y = ARRIBA;
  const racimo = new Group();
  colgante.add(racimo);
  esc.escena.add(colgante);

  const hilo = new Mesh(new CylinderGeometry(0.011, 0.011, 4, 6).translate(0, 2, 0), plancha('tinta'));
  hilo.userData.sinContorno = true;
  colgante.add(hilo);

  const madera = new Mesh(geometriaMadera(datos), plancha(TINTAS.chocolate, { trama: 4.5 }));
  racimo.add(madera);

  // Dos hojas de parra (una grande adelante, una chica atrás) fundidas en una pieza.
  const hojaGeo = geometriaHoja();
  const hojas = mergeGeometries(
    HOJAS.map(({ pos, giro, escala }) =>
      hojaGeo.clone().applyMatrix4(new Matrix4().compose(new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...giro)), new Vector3(escala, escala, escala))),
    ),
  );
  hojaGeo.dispose();
  racimo.add(new Mesh(hojas, plancha('#ffffff', { mapa: texturaHoja() })));
  entintar(racimo, 0.7);

  const zarcillo = new Mesh(geometriaZarcillo(), plancha('verde'));
  racimo.add(zarcillo);
  entintar(zarcillo, 0.5, false, TINTAS.tinta, null);

  // Las doce uvas: plancha morada con brillo de pincel, y sus dos cascos.
  const geoUva = new SphereGeometry(RADIO_UVA, 22, 16);
  const piel = morado();
  const uvas = new InstancedMesh(geoUva, piel, TOTAL_UVAS);
  const tinta = new InstancedMesh(geoUva, casco(GROSOR_UVA, TINTAS.tinta, false), TOTAL_UVAS);
  const cian = new InstancedMesh(geoUva, casco(GROSOR_UVA, TINTAS.cian, true), TOTAL_UVAS);
  // Los tres comparten la misma lista de matrices: se sube una vez por cuadro.
  tinta.instanceMatrix = uvas.instanceMatrix;
  cian.instanceMatrix = uvas.instanceMatrix;
  tinta.renderOrder = -1;
  cian.renderOrder = -2;
  for (const m of [uvas, tinta, cian]) {
    m.frustumCulled = false;
    racimo.add(m);
  }

  const matriz = new Matrix4();
  const quieta = new Quaternion();
  const matrizUva = (i: number, m: Matrix4): Matrix4 => {
    const u = datos[i]!;
    return m.compose(u.pos, quieta, new Vector3(u.escala, u.escala * 1.08, u.escala));
  };
  const cero = new Matrix4().makeScale(0, 0, 0);
  let quitadas = op.quitadas & 0xfff;
  function ponerUvas(mascara: number): void {
    for (let i = 0; i < TOTAL_UVAS; i++) uvas.setMatrixAt(i, (mascara >> i) & 1 ? cero : matrizUva(i, matriz));
    uvas.instanceMatrix.needsUpdate = true;
    uvas.computeBoundingSphere();
  }
  ponerUvas(quitadas);

  const reducidoAlMontar = movimientoReducido();
  const giro = girarConDedo(lienzo, racimo, { eje: 'y', giroLibre: reducidoAlMontar ? 0 : 0.12, alSoltar: () => empujar(0.12) });
  racimo.rotation.y = FRENTE;

  // El vaivén: un péndulo blandito alrededor del amarre.
  let vaiven = 0;
  let velocidad = 0;
  const empujar = (f: number): void => {
    velocidad += f;
  };

  // ── Tocar una uva ──
  const rayo = new Raycaster();
  const enPantalla = new Vector3();
  function uvaEn(x: number, y: number): number {
    const caja = lienzo.getBoundingClientRect();
    rayo.setFromCamera(new Vector2(((x - caja.left) / caja.width) * 2 - 1, -((y - caja.top) / caja.height) * 2 + 1), esc.camara);
    racimo.updateMatrixWorld(true);
    const golpe = rayo.intersectObject(uvas, false).find((g) => g.instanceId !== undefined && !((quitadas >> g.instanceId) & 1));
    if (golpe?.instanceId !== undefined) return golpe.instanceId;
    // El dedo es gordo: vale la uva más cercana si el toque cayó casi encima.
    let mejor = -1;
    let distancia = caja.width * 0.075;
    for (let i = 0; i < TOTAL_UVAS; i++) {
      if ((quitadas >> i) & 1) continue;
      enPantalla.copy(datos[i]!.pos).applyMatrix4(racimo.matrixWorld).project(esc.camara);
      const d = Math.hypot(caja.left + ((enPantalla.x + 1) / 2) * caja.width - x, caja.top + ((1 - enPantalla.y) / 2) * caja.height - y);
      if (d < distancia) {
        distancia = d;
        mejor = i;
      }
    }
    return mejor;
  }

  let toque: { x: number; y: number; t: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) toque = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  lienzo.addEventListener('pointerup', (e) => {
    const t = toque;
    toque = null;
    if (!t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8 || performance.now() - t.t > 500) return;
    const i = uvaEn(e.clientX, e.clientY);
    if (i >= 0) op.alTocar(i);
    else empujar(0.25);
  });

  // ── Vuelos de las uvas arrancadas ──
  const vuelos = new Set<Vuelo>();
  function quitarVuelo(v: Vuelo): void {
    // Si se quita antes de soltarse (al volver a colgar), la carta no se queda esperando.
    v.soltar?.();
    vuelos.delete(v);
    esc.escena.remove(v.malla);
    for (const m of v.propios) m.dispose();
  }

  // ── El racimo que vuelve a bajar ──
  let bajada: { t: number; listo: () => void } | null = null;
  /** Segundos en que el racimo se vuelve de frente (al quedarse solito y al volver a colgarlo). */
  let encarar = 0;

  esc.alCuadro((dt, t) => {
    giro.actualizar(dt);
    if (encarar > 0) {
      encarar -= dt;
      if (!giro.agarrado()) {
        const frente = Math.round((racimo.rotation.y - FRENTE) / (Math.PI * 2)) * Math.PI * 2 + FRENTE;
        racimo.rotation.y += (frente - racimo.rotation.y) * (1 - Math.exp(-dt * 2.5));
      }
    }
    velocidad += -vaiven * 6 * dt;
    velocidad *= Math.exp(-dt * 0.9);
    vaiven += velocidad * dt;
    colgante.rotation.z = vaiven + (reducidoAlMontar ? 0 : Math.sin(t * 0.9) * 0.022);
    colgante.rotation.x = reducidoAlMontar ? 0 : Math.sin(t * 0.63) * 0.02;

    if (bajada) {
      bajada.t = Math.min(1, bajada.t + dt / 0.85);
      colgante.position.y = ARRIBA + 3 * (1 - bajada.t) ** 3;
      if (bajada.t >= 1) {
        const listo = bajada.listo;
        bajada = null;
        empujar(0.3);
        listo();
      }
    }

    for (const v of vuelos) {
      v.t += dt;
      const m = v.malla;
      if (v.reducido) {
        const o = Math.max(0, 1 - v.t / FUNDIDO);
        for (const mat of v.propios) {
          if ((mat as ShaderMaterial).uniforms?.uOpacidad) (mat as ShaderMaterial).uniforms.uOpacidad!.value = o;
          else mat.opacity = o;
        }
        if (v.t >= FUNDIDO) quitarVuelo(v);
        continue;
      }
      if (v.t < TIRON) {
        // El tirón: la uva se estira hacia ella antes de soltarse.
        const k = Math.sin((v.t / TIRON) * (Math.PI / 2));
        m.position.copy(v.desde).addScaledVector(v.dir, 0.17 * k);
        m.scale.set(v.escala.x * (1 - 0.05 * k), v.escala.y * (1 + 0.14 * k), v.escala.z * (1 - 0.05 * k));
        continue;
      }
      if (v.soltar) {
        // ¡Se soltó! El racimo se devuelve del jalón.
        v.soltar();
        v.soltar = null;
        empujar(-v.dir.x * 0.55 - 0.08);
        m.scale.copy(v.escala);
      }
      const s = v.t - TIRON;
      m.position.set(v.desde.x + v.dir.x * (0.17 + s * 0.9), v.desde.y + v.dir.y * 0.17 + 2.7 * s - 0.9 * s * s, v.desde.z + v.dir.z * 0.17 + 3.3 * s);
      m.rotation.x += dt * 9;
      m.rotation.z += dt * 4 * Math.sign(v.dir.x || 1);
      if (s >= VUELO) quitarVuelo(v);
    }
  });

  const posMundo = new Vector3();
  const rachisMundo = new Vector3();
  return {
    foto() {
      // La postal es del racimo lleno: se pinta un cuadro con todas y se devuelve como estaba.
      const antes = quitadas;
      ponerUvas(0);
      for (const v of vuelos) v.malla.visible = false;
      const png = esc.foto();
      for (const v of vuelos) v.malla.visible = true;
      ponerUvas(antes);
      return png;
    },
    siguiente(mascara) {
      racimo.updateMatrixWorld(true);
      let mejor = -1;
      let z = -Infinity;
      for (let i = 0; i < TOTAL_UVAS; i++) {
        if ((mascara >> i) & 1) continue;
        posMundo.copy(datos[i]!.pos).applyMatrix4(racimo.matrixWorld);
        // De frente y, a igualdad, la de más arriba.
        const puntaje = posMundo.z + posMundo.y * 0.15;
        if (puntaje > z) {
          z = puntaje;
          mejor = i;
        }
      }
      return mejor;
    },
    arrancar: (i, reducido) =>
      new Promise((listo) => {
        if ((quitadas >> i) & 1) return listo();
        quitadas |= 1 << i;
        if (quitadas === 0xfff) encarar = 4.5;
        racimo.updateMatrixWorld(true);
        const mundo = matrizUva(i, new Matrix4()).premultiply(racimo.matrixWorld);
        ponerUvas(quitadas);
        const propios: Material[] = reducido
          ? [morado(true), casco(GROSOR_UVA, TINTAS.tinta, false, true), casco(GROSOR_UVA, TINTAS.cian, true, true)]
          : [];
        const [relleno, ...contornos] = reducido ? propios : [piel, tinta.material, cian.material];
        const malla = new Mesh(geoUva, relleno as MeshToonMaterial);
        const fuera = contornos.map((mat, k) => {
          const c = new Mesh(geoUva, mat);
          c.renderOrder = -1 - k;
          return c;
        });
        malla.add(...fuera);
        mundo.decompose(malla.position, malla.quaternion, malla.scale);
        esc.escena.add(malla);
        // Hacia dónde jala: afuera del raquis, hacia ella y un poquito abajo.
        posMundo.copy(malla.position);
        rachisMundo.set(0, datos[i]!.pos.y + 0.1, 0).applyMatrix4(racimo.matrixWorld);
        const dir = posMundo.clone().sub(rachisMundo).setY(0).normalize().multiplyScalar(0.6).add(new Vector3(0, -0.35, 0.75)).normalize();
        empujar(dir.x * 0.25);
        vuelos.add({ malla, t: 0, desde: malla.position.clone(), dir, escala: malla.scale.clone(), reducido, soltar: reducido ? null : listo, propios });
        if (reducido) {
          esc.dibujar();
          listo();
        }
      }),
    colgar: (reducido) =>
      new Promise((listo) => {
        for (const v of [...vuelos]) quitarVuelo(v);
        quitadas = 0;
        ponerUvas(0);
        encarar = 2.5;
        bajada?.listo();
        bajada = null;
        if (reducido) {
          colgante.position.y = ARRIBA;
          esc.dibujar();
          return listo();
        }
        bajada = { t: 0, listo };
      }),
  };
}
