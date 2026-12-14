/**
 * La media de Navidad: una media roja acolchada (talón y punta amarillos, puño
 * de peluche claro) que cuelga de su presilla y se mece. Adentro, tres cosas
 * que asoman: un bastón de caramelo, un carbón con carita y un boleto. En la
 * carta, cada «Meter la mano» saca una de un brinco y la deja en el piso.
 */
import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  type Object3D,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { movimientoReducido } from '../../imprenta';
import { crearEscenario } from '../tres/escenario';
import { girarConDedo } from '../tres/giro';
import { entintar, letrasListas, MANO, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

/** Azar con semilla: la media es siempre la misma. */
function azar(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Una textura para las caras de un extruido: se estira a la caja de la forma. */
function aLaCaja(t: ReturnType<typeof texturaPintada>, x0: number, y0: number, ancho: number, alto: number): void {
  t.repeat.set(1 / ancho, 1 / alto);
  t.offset.set(-x0 / ancho, -y0 / alto);
}

// ── La media ──────────────────────────────────────────────────
function formaMedia(): Shape {
  const s = new Shape();
  s.moveTo(-0.45, 0.05);
  s.lineTo(-0.45, -1.45);
  s.quadraticCurveTo(-0.47, -2.05, 0.05, -2.05);
  s.lineTo(0.75, -2.05);
  s.quadraticCurveTo(1.2, -2.05, 1.2, -1.75);
  s.quadraticCurveTo(1.2, -1.42, 0.8, -1.4);
  s.lineTo(0.6, -1.38);
  s.quadraticCurveTo(0.45, -1.36, 0.45, -1.15);
  s.lineTo(0.45, 0.05);
  s.closePath();
  return s;
}

function formaPunta(): Shape {
  const s = new Shape();
  s.moveTo(0.75, -2.05);
  s.quadraticCurveTo(1.2, -2.05, 1.2, -1.75);
  s.quadraticCurveTo(1.2, -1.42, 0.8, -1.4);
  s.lineTo(0.78, -1.398);
  s.quadraticCurveTo(0.66, -1.72, 0.75, -2.05);
  return s;
}

function formaTalon(): Shape {
  const s = new Shape();
  s.moveTo(-0.45, -1.45);
  s.quadraticCurveTo(-0.47, -2.05, 0.05, -2.05);
  s.quadraticCurveTo(-0.06, -1.62, -0.45, -1.45);
  return s;
}

function formaPuno(): Shape {
  const s = new Shape();
  s.moveTo(-0.6, 0.1);
  s.quadraticCurveTo(-0.6, 0.18, -0.52, 0.18);
  s.lineTo(0.52, 0.18);
  s.quadraticCurveTo(0.6, 0.18, 0.6, 0.1);
  // Borde de abajo ondulado, como de peluche (onda suave: sin picos que rompan el contorno).
  for (let i = 0; i <= 40; i++) {
    const x = 0.6 - (i / 40) * 1.2;
    s.lineTo(x, -0.4 - Math.sin((i / 40) * Math.PI * 4) * 0.035);
  }
  s.closePath();
  return s;
}

const COLCHON = { bevelEnabled: true, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 18 };

function pintarTejido(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.rojo;
  c.fillRect(0, 0, w, h);
  const r = azar(7);
  c.fillStyle = TINTAS.papelClaro;
  c.strokeStyle = TINTAS.papelClaro;
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h;
    const t = w * (0.018 + r() * 0.012);
    if (i % 4 === 0) {
      // Corazoncito.
      c.beginPath();
      c.moveTo(x, y + t * 0.9);
      c.bezierCurveTo(x - t * 1.5, y - t * 0.1, x - t * 0.9, y - t * 1.2, x, y - t * 0.45);
      c.bezierCurveTo(x + t * 0.9, y - t * 1.2, x + t * 1.5, y - t * 0.1, x, y + t * 0.9);
      c.fill();
    } else {
      // Copo: tres trazos cruzados.
      c.lineWidth = t * 0.32;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + r();
        c.beginPath();
        c.moveTo(x - Math.cos(a) * t, y - Math.sin(a) * t);
        c.lineTo(x + Math.cos(a) * t, y + Math.sin(a) * t);
        c.stroke();
      }
    }
  }
}

function pintarPeluche(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(0, 0, w, h);
  const r = azar(3);
  c.strokeStyle = TINTAS.tinta;
  c.lineCap = 'round';
  c.lineWidth = w * 0.006;
  // Rizos de pincel: trazos cortos en gancho.
  for (let i = 0; i < 42; i++) {
    const x = r() * w;
    const y = r() * h;
    const t = w * 0.02;
    c.beginPath();
    c.arc(x, y, t, Math.PI * (0.2 + r() * 0.3), Math.PI * (1 + r() * 0.3));
    c.stroke();
  }
}

// ── Lo que hay adentro ────────────────────────────────────────
/** Bastón de caramelo: un tubo en J con rayas en espiral. */
function crearBaston(): Group {
  const puntos: Vector3[] = [];
  for (let i = 0; i <= 6; i++) puntos.push(new Vector3(0, -1.0 + (i / 6) * 1.25, 0));
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    puntos.push(new Vector3(0.18 + Math.cos(a) * 0.18, 0.25 + Math.sin(a) * 0.18, 0));
  }
  puntos.push(new Vector3(0.36, 0.14, 0));
  const curva = new CatmullRomCurve3(puntos);
  const rayas = texturaPintada(1024, 64, (c, w, h) => {
    c.fillStyle = TINTAS.papelClaro;
    c.fillRect(0, 0, w, h);
    const paso = w / 22;
    for (let x = -paso; x < w + paso; x += paso) {
      c.fillStyle = TINTAS.rojo;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + paso * 0.42, 0);
      c.lineTo(x + paso * 1.42, h);
      c.lineTo(x + paso, h);
      c.fill();
    }
  });
  rayas.wrapS = RepeatWrapping;
  const material = plancha('#ffffff', { mapa: rayas, brillo: true });
  const baston = new Group();
  baston.add(new Mesh(new TubeGeometry(curva, 80, 0.065, 12, false), material));
  for (const p of [puntos[0]!, puntos[puntos.length - 1]!]) {
    const tapa = new Mesh(new SphereGeometry(0.065, 12, 8), plancha('papelClaro'));
    tapa.position.copy(p);
    baston.add(tapa);
  }
  entintar(baston, 0.7);
  return baston;
}

/** Un carbón tosco (caras planas) con carita. */
function crearCarbon(): Group {
  const geo = new IcosahedronGeometry(0.24, 1);
  const r = azar(11);
  const pos = geo.attributes.position!;
  // Los vértices repetidos se mueven igual: la piedra no se abre.
  const movidos = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const clave = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let f = movidos.get(clave);
    if (f === undefined) movidos.set(clave, (f = 0.82 + r() * 0.32));
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.88, pos.getZ(i) * f);
  }
  // Geometría sin índices: las normales salen por cara (piedra facetada).
  geo.computeVertexNormals();
  const piedra = plancha('#4a443a', { brillo: true, trama: 4 });
  const carbon = new Group();
  carbon.add(new Mesh(geo, piedra));
  for (const lado of [-1, 1]) {
    const ojo = new Mesh(new SphereGeometry(0.048, 12, 8), plancha('papelClaro'));
    ojo.position.set(lado * 0.075, 0.03, 0.205);
    ojo.scale.z = 0.6;
    const nina = new Mesh(new SphereGeometry(0.024, 10, 6), plancha('tinta'));
    nina.position.set(0.006, -0.008, 0.04);
    nina.userData.sinContorno = true;
    ojo.add(nina);
    carbon.add(ojo);
  }
  entintar(carbon, 0.75);
  return carbon;
}

/** «Una tocada de nalga gratis» → dos renglones parejos. */
function partir(texto: string): [string, string] {
  const p = texto.trim().split(/\s+/);
  if (p.length < 3) return [texto, ''];
  let mejor = 1;
  for (let i = 1; i < p.length; i++) {
    const dif = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length);
    if (dif < Math.abs(p.slice(0, mejor).join(' ').length - p.slice(mejor).join(' ').length)) mejor = i;
  }
  return [p.slice(0, mejor).join(' '), p.slice(mejor).join(' ')];
}

/** El boleto: cartón amarillo con talón perforado y el título del vale. */
function crearBoleto(titulo: string): Group {
  const cara = texturaPintada(512, 256, (c, w, h) => {
    c.fillStyle = TINTAS.amarillo;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = TINTAS.tinta;
    c.lineWidth = 10;
    c.strokeRect(5, 5, w - 10, h - 10);
    c.lineWidth = 3;
    c.strokeRect(18, 18, w - 36, h - 36);
    // Talón perforado.
    c.setLineDash([10, 9]);
    c.beginPath();
    c.moveTo(w * 0.24, 18);
    c.lineTo(w * 0.24, h - 18);
    c.stroke();
    c.setLineDash([]);
    c.save();
    c.translate(w * 0.13, h / 2);
    c.rotate(-Math.PI / 2);
    rotular(c, 'BOLETO', 0, 0, { ancho: h * 0.7, tam: 40, color: TINTAS.rojo, contorno: TINTAS.tinta, grosor: 5 });
    c.restore();
    const [uno, dos] = partir(titulo);
    rotular(c, 'Admite una', w * 0.62, h * 0.2, { ancho: w * 0.6, tam: 28, familia: MANO, color: TINTAS.tinta });
    rotular(c, uno, w * 0.62, dos ? h * 0.45 : h * 0.55, { ancho: w * 0.66, tam: 50, color: TINTAS.tinta, sombra: TINTAS.rojo });
    if (dos) rotular(c, dos, w * 0.62, h * 0.7, { ancho: w * 0.66, tam: 50, color: TINTAS.tinta, sombra: TINTAS.rojo });
    rotular(c, 'Nº 0001', w * 0.86, h * 0.86, { ancho: w * 0.2, tam: 22, familia: MANO, color: TINTAS.tinta });
  });
  const canto = plancha('amarillo');
  const frente = plancha('#ffffff', { mapa: cara });
  const boleto = new Group();
  boleto.add(new Mesh(new BoxGeometry(0.72, 0.36, 0.014), [canto, canto, canto, canto, frente, frente]));
  entintar(boleto, 0.6);
  return boleto;
}

// ── El conjunto ───────────────────────────────────────────────
export interface Media {
  /** Lo que cuelga del hilo (se mece alrededor de la presilla). */
  colgante: Group;
  /** La media con lo que tiene adentro (gira con el dedo). */
  media: Group;
  /** Bastón, carbón y boleto, en ese orden. */
  cosas: [Group, Group, Group];
  /** Cuánto asoma cada cosa por el puño (0: escondida, 1: asomada). */
  asomar(i: number, k: number): void;
  /** Un meneo de la media (algo se mueve adentro), k de 0 a 1. */
  menear(k: number): void;
  mecer(dt: number, t: number): void;
  empujar(fuerza: number): void;
}

/** Dónde asoma cada cosa (en la media) y cuánto baja al esconderse. */
const ASOMA: { pos: [number, number, number]; giro: [number, number, number] }[] = [
  { pos: [-0.3, 0.22, 0.02], giro: [0, 0, 0.16] },
  { pos: [0.08, 0.36, 0.08], giro: [0.2, 0.3, 0] },
  { pos: [0.4, 0.4, -0.1], giro: [0, 0.15, -0.55] },
];
const HONDO = 0.5;

export function crearMedia(op: { boleto: string }): Media {
  const media = new Group();

  const tejido = texturaPintada(512, 640, pintarTejido);
  aLaCaja(tejido, -0.47, -2.05, 1.67, 2.1);
  const rojo = plancha('rojo');
  const cuerpoGeo = new ExtrudeGeometry(formaMedia(), { ...COLCHON, depth: 0.34, bevelSize: 0.09 });
  cuerpoGeo.translate(0, 0, -0.17);
  const cuerpo = new Mesh(cuerpoGeo, [plancha('#ffffff', { mapa: tejido }), rojo]);

  const amarillo = plancha('amarillo');
  const remiendo = (forma: Shape): Mesh => {
    const g = new ExtrudeGeometry(forma, { ...COLCHON, depth: 0.36, bevelSize: 0.105 });
    g.translate(0, 0, -0.18);
    return new Mesh(g, amarillo);
  };

  const peluche = texturaPintada(256, 128, pintarPeluche);
  aLaCaja(peluche, -0.6, -0.52, 1.2, 0.7);
  const punoGeo = new ExtrudeGeometry(formaPuno(), { ...COLCHON, depth: 0.46, bevelThickness: 0.13, bevelSize: 0.1 });
  punoGeo.translate(0, 0, -0.23);
  const claro = plancha('papelClaro', { trama: 4.5 });
  const puno = new Mesh(punoGeo, [plancha('#ffffff', { mapa: peluche, trama: 4.5 }), claro]);

  const presilla = new Mesh(new TorusGeometry(0.13, 0.045, 10, 26), plancha('rojo', { brillo: true }));
  presilla.position.set(-0.5, 0.36, 0);
  media.add(cuerpo, remiendo(formaPunta()), remiendo(formaTalon()), puno, presilla);
  entintar(media, 0.85);

  const cosas: [Group, Group, Group] = [crearBaston(), crearCarbon(), crearBoleto(op.boleto)];
  const escala = [0.82, 1, 1];
  cosas.forEach((c, i) => {
    c.scale.setScalar(escala[i]!);
    c.rotation.set(...ASOMA[i]!.giro);
    media.add(c);
  });
  const asomar = (i: number, k: number): void => {
    const [x, y, z] = ASOMA[i]!.pos;
    cosas[i]!.position.set(x, y - HONDO * (1 - k), z);
  };
  cosas.forEach((_, i) => asomar(i, 1));

  // El colgante gira alrededor de la presilla.
  const colgante = new Group();
  const hilo = new Mesh(new CylinderGeometry(0.014, 0.014, 6, 6), plancha('tinta'));
  hilo.userData.sinContorno = true;
  hilo.position.y = 3;
  media.position.set(0.5, -0.49, 0);
  colgante.add(media, hilo);

  let vaiven = 0;
  let velocidad = 0;
  return {
    colgante,
    media,
    cosas,
    asomar,
    menear(k) {
      const onda = Math.sin(k * Math.PI * 7) * (1 - k);
      media.rotation.z = onda * 0.1;
      media.scale.set(1 - onda * 0.04, 1 + onda * 0.05, 1);
    },
    mecer(dt, t) {
      velocidad += -vaiven * 7 * dt;
      velocidad *= Math.exp(-dt * 0.8);
      vaiven += velocidad * dt;
      colgante.rotation.z = vaiven + Math.sin(t * 1.1) * 0.03;
    },
    empujar(fuerza) {
      velocidad += fuerza;
    },
  };
}

// ── En la carta ───────────────────────────────────────────────
/** Dónde queda cada cosa ya sacada (en la escena) y cómo. */
const PISO: { pos: [number, number, number]; giro: [number, number, number]; escala: number }[] = [
  { pos: [-0.88, -1.12, 0.5], giro: [0, 0, -Math.PI / 2 + 0.12], escala: 0.66 },
  { pos: [0.08, -1.2, 0.55], giro: [0.1, -0.2, 0], escala: 1.2 },
  { pos: [0.98, -1.12, 0.5], giro: [0, -0.25, 0.14], escala: 1.2 },
];

interface Vuelo {
  objeto: Object3D;
  desde: Vector3;
  hasta: Vector3;
  giroDesde: Vector3;
  giroHasta: Vector3;
  escalaDesde: number;
  escalaHasta: number;
  k: number;
  listo: () => void;
}

export async function montarMedia(
  lienzo: HTMLCanvasElement,
  op: { boleto: string; sacadas: number; alTocar: () => void },
): Promise<{ foto(): Promise<Blob | null>; sacar(i: number, reducido: boolean): Promise<void> }> {
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 6.6, y: 0.2 });
  const m = crearMedia(op);
  m.colgante.position.set(-0.45, 1.5, 0);
  m.colgante.scale.setScalar(0.8);
  esc.escena.add(m.colgante);
  const giro = girarConDedo(lienzo, m.media, { eje: 'y', giroLibre: movimientoReducido() ? 0 : 0.16, alSoltar: () => m.empujar(0.25) });

  // Cada cosa en el piso, con el momento en que cayó (su vaivén empieza suave).
  const enElPiso = new Map<number, number>();
  let ahora = 0;
  const ponerEnPiso = (i: number): void => {
    const c = m.cosas[i]!;
    esc.escena.add(c);
    const p = PISO[i]!;
    c.position.set(...p.pos);
    c.rotation.set(...p.giro);
    c.scale.setScalar(p.escala);
    enElPiso.set(i, ahora - 2);
  };
  for (let i = 0; i < Math.min(3, op.sacadas); i++) ponerEnPiso(i);

  // Un toque (no un arrastre) sobre la media también mete la mano.
  let toque: { x: number; y: number; t: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) toque = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  lienzo.addEventListener('pointerup', (e) => {
    if (toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 8 && performance.now() - toque.t < 500) op.alTocar();
    toque = null;
  });

  const vuelos = new Set<Vuelo>();
  esc.alCuadro((dt, t) => {
    ahora = t;
    giro.actualizar(dt);
    m.mecer(dt, t);
    for (const [i, cayo] of enElPiso) {
      const c = m.cosas[i]!;
      const vaiven = Math.min(1, (t - cayo) / 1.5);
      c.position.y = PISO[i]!.pos[1] + Math.sin((t - cayo) * 1.8) * 0.03 * vaiven;
      c.rotation.y = PISO[i]!.giro[1] + Math.sin((t - cayo) * 0.7) * 0.45 * vaiven;
    }
    for (const v of vuelos) {
      v.k = Math.min(1, v.k + dt / 1.05);
      const k = v.k;
      const s = 1 - (1 - k) ** 2;
      // Brinco en arco: sube, cruza y cae a su sitio.
      const alto = Math.max(v.desde.y, v.hasta.y) + 1.1;
      const a = (1 - s) ** 2;
      const b = 2 * (1 - s) * s;
      const c2 = s * s;
      v.objeto.position.set(
        a * v.desde.x + b * (v.desde.x + v.hasta.x) * 0.5 + c2 * v.hasta.x,
        a * v.desde.y + b * alto + c2 * v.hasta.y,
        a * v.desde.z + b * 0.9 + c2 * v.hasta.z,
      );
      v.objeto.rotation.set(
        v.giroDesde.x + (v.giroHasta.x - v.giroDesde.x) * s,
        v.giroDesde.y + (v.giroHasta.y - v.giroDesde.y) * s + Math.PI * 2 * s,
        v.giroDesde.z + (v.giroHasta.z - v.giroDesde.z) * s,
      );
      v.objeto.scale.setScalar(v.escalaDesde + (v.escalaHasta - v.escalaDesde) * s);
      if (k >= 1) {
        vuelos.delete(v);
        v.listo();
      }
    }
  });

  return {
    foto: () => esc.foto(),
    sacar: (i, reducido) =>
      new Promise((listo) => {
        if (enElPiso.has(i)) return listo();
        if (reducido) {
          ponerEnPiso(i);
          esc.dibujar();
          return listo();
        }
        const c = m.cosas[i]!;
        esc.escena.attach(c);
        m.empujar(0.7);
        const p = PISO[i]!;
        vuelos.add({
          objeto: c,
          desde: c.position.clone(),
          hasta: new Vector3(...p.pos),
          giroDesde: new Vector3(c.rotation.x, c.rotation.y, c.rotation.z),
          giroHasta: new Vector3(...p.giro),
          escalaDesde: c.scale.x,
          escalaHasta: p.escala,
          k: 0,
          listo: () => {
            enElPiso.set(i, ahora);
            listo();
          },
        });
      }),
  };
}
