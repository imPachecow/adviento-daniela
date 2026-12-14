/**
 * «Se le cayó al trineo»: el trineo rojo de patines dorados con su saco (para
 * la cinemática) y la caja envuelta en papel cian con lazo rojo que trae
 * adentro el boleto. La caja se desenvuelve por etapas con un solo número
 * (0 = envuelta, 1 = abierta): la carta, el movimiento reducido y la segunda
 * visita llegan al mismo cuadro final.
 */
import {
  BackSide,
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { entintar, MANO, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

const sub = (k: number, a: number, b: number): number => Math.min(1, Math.max(0, (k - a) / (b - a)));
const suave = (t: number): number => t * t * (3 - 2 * t);
const salida = (t: number): number => 1 - (1 - t) ** 3;

function estrella(c: CanvasRenderingContext2D, x: number, y: number, r: number, puntas: number, interior = 0.42): void {
  c.beginPath();
  for (let i = 0; i < puntas * 2; i++) {
    const a = (i * Math.PI) / puntas - Math.PI / 2;
    const rr = i % 2 ? r * interior : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

function corazon(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.closePath();
}

/** Papel de regalo: cian con estrellas de papel y bolitas amarillas. */
/** Cartón por dentro: papel con trama de tinta (más gruesa en las paredes que en el fondo). */
function cartonEnSombra(c: CanvasRenderingContext2D, w: number, h: number, radio: number): void {
  c.fillStyle = TINTAS.papel;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TINTAS.tinta;
  const paso = w / 10;
  for (let y = 0; y <= h; y += paso) for (let x = (y / paso) % 2 ? paso / 2 : 0; x <= w; x += paso) {
    c.beginPath();
    c.arc(x, y, paso * radio, 0, Math.PI * 2);
    c.fill();
  }
}

function papelRegalo(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.cian;
  c.fillRect(0, 0, w, h);
  const paso = w / 4;
  c.lineWidth = w * 0.006;
  c.strokeStyle = TINTAS.tinta;
  for (let fila = -1; fila <= 4; fila++) {
    for (let col = -1; col <= 4; col++) {
      const x = col * paso + (fila % 2 ? paso / 2 : 0) + paso / 4;
      const y = fila * paso + paso / 3;
      c.fillStyle = TINTAS.papelClaro;
      estrella(c, x, y, paso * 0.17, 4, 0.36);
      c.fill();
      c.stroke();
      c.fillStyle = TINTAS.amarillo;
      c.beginPath();
      c.arc(x + paso / 2, y + paso / 2, paso * 0.07, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }
}

/** «Una comida hecha por nosotros, junticos» → dos renglones parejos. */
function partirEnDos(texto: string): [string, string] {
  const p = texto.trim().split(/\s+/);
  if (p.length < 3) return [texto.trim(), ''];
  let corte = 1;
  let dif = Infinity;
  for (let i = 1; i < p.length; i++) {
    const d = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length);
    if (d < dif) {
      dif = d;
      corte = i;
    }
  }
  return [p.slice(0, corte).join(' '), p.slice(corte).join(' ')];
}

/** El boleto de frente: título del vale en dos renglones, talón perforado «Admite a dos». */
function pintarBoleto(c: CanvasRenderingContext2D, w: number, h: number, titulo: string, detalle: string): void {
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(0, 0, w, h);
  // Grano de trama roja en el talón (amarillo + trama roja = naranja de imprenta).
  const talon = w * 0.79;
  c.fillStyle = TINTAS.rojo;
  for (let y = 0; y < h; y += h * 0.035) for (let x = talon + ((y / (h * 0.035)) % 2) * h * 0.0175; x < w; x += h * 0.035) {
    c.beginPath();
    c.arc(x, y, h * 0.008, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = h * 0.02;
  c.strokeRect(h * 0.045, h * 0.045, w - h * 0.09, h - h * 0.09);
  c.lineWidth = h * 0.007;
  c.strokeRect(h * 0.085, h * 0.085, w - h * 0.17, h - h * 0.17);
  c.setLineDash([h * 0.035, h * 0.03]);
  c.lineWidth = h * 0.012;
  c.beginPath();
  c.moveTo(talon, h * 0.05);
  c.lineTo(talon, h * 0.95);
  c.stroke();
  c.setLineDash([]);
  const centro = (h * 0.09 + talon) / 2;
  const ancho = talon - h * 0.26;
  rotular(c, 'B O L E T O', centro, h * 0.21, { ancho, tam: h * 0.1, familia: MANO, color: TINTAS.tinta });
  const [uno, dos] = partirEnDos(titulo);
  const op = { ancho, tam: h * 0.19, color: TINTAS.rojo, contorno: TINTAS.tinta, sombra: TINTAS.cian };
  if (dos) {
    rotular(c, uno, centro, h * 0.42, op);
    rotular(c, dos, centro, h * 0.62, op);
  } else rotular(c, uno, centro, h * 0.52, { ...op, tam: h * 0.24 });
  if (detalle) rotular(c, detalle, centro, h * 0.81, { ancho, tam: h * 0.08, familia: MANO, color: TINTAS.tinta });
  // Talón: «Admite a dos» de lado y un corazón.
  c.save();
  c.translate((talon + w - h * 0.09) / 2, h * 0.5);
  c.rotate(-Math.PI / 2);
  rotular(c, 'ADMITE A DOS', 0, -h * 0.04, { ancho: h * 0.72, tam: h * 0.085, familia: MANO, color: TINTAS.tinta });
  c.restore();
  c.fillStyle = TINTAS.rojo;
  c.lineWidth = h * 0.01;
  corazon(c, (talon + w - h * 0.09) / 2 + h * 0.055, h * 0.5, h * 0.045);
  c.fill();
  c.stroke();
}

function pintarDorsoBoleto(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = h * 0.02;
  c.strokeRect(h * 0.045, h * 0.045, w - h * 0.09, h - h * 0.09);
  c.fillStyle = TINTAS.rojo;
  c.lineWidth = h * 0.016;
  corazon(c, w / 2, h * 0.48, h * 0.2);
  c.fill();
  c.stroke();
  rotular(c, 'N.º 49', w / 2, h * 0.84, { ancho: w * 0.3, tam: h * 0.09, familia: MANO, color: TINTAS.tinta });
}

/** Sombra de imprenta: puntos de tinta que se achican hacia el borde. Sin desenfoque. */
let texturaSombra: ReturnType<typeof texturaPintada> | null = null;
export function sombraDeTrama(ancho: number, fondo: number): Mesh {
  texturaSombra ??= texturaPintada(256, 256, (c, w, h) => {
    c.fillStyle = TINTAS.tinta;
    const paso = 11;
    for (let y = 0; y < h + paso; y += paso) {
      for (let x = (y / paso) % 2 ? paso / 2 : 0; x < w + paso; x += paso) {
        const d = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2));
        const r = (1 - d) * paso * 0.42;
        if (r < 0.6) continue;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  const m = new Mesh(new PlaneGeometry(ancho, fondo), new MeshBasicMaterial({ map: texturaSombra, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
  m.userData.sinContorno = true;
  return m;
}

export interface Regalo {
  /** Origen en el piso, bajo el centro de la caja. */
  grupo: Group;
  /** La sombra de trama en el piso (se apaga mientras la caja va por el aire). */
  sombra: Mesh;
  /** El boleto (si la caja lo trae): sube al abrirla. */
  boleto: Mesh | null;
  /** Altura del boleto ya afuera (para mecerlo). */
  boletoArriba: number;
  /** 0 = envuelta · 1 = abierta, con el boleto afuera. */
  desenvolver(k: number): void;
}

const ANCHO = 1.1;
const ALTO = 0.78;
const TAPA = 0.24;

export function crearRegalo(op: { boleto?: { titulo: string; detalle?: string | undefined } } = {}): Regalo {
  const papel = texturaPintada(512, 512, papelRegalo);
  const conPapel = plancha('#ffffff', { mapa: papel, trama: 5 });
  const cian = plancha('cian', { trama: 5 });
  const oculto = new MeshBasicMaterial({ visible: false });
  const rojo = plancha('rojo', { brillo: true, trama: 4.5 });
  const grupo = new Group();
  const sombra = sombraDeTrama(ANCHO * 1.9, ANCHO * 1.9);
  grupo.add(sombra);

  // La caja, abierta por arriba; por dentro, cartón de papel.
  const caja = new Group();
  const base = new Mesh(new BoxGeometry(ANCHO, ALTO, ANCHO), [conPapel, conPapel, oculto, cian, conPapel, conPapel]);
  base.position.y = ALTO / 2;
  // Por dentro: paredes en sombra de trama y fondo más claro, y el filo de tinta de la boca.
  const pared = plancha('#ffffff', { mapa: texturaPintada(128, 128, (c, w, h) => cartonEnSombra(c, w, h, 0.34)) });
  const fondo = plancha('#ffffff', { mapa: texturaPintada(128, 128, (c, w, h) => cartonEnSombra(c, w, h, 0.18)) });
  pared.side = BackSide;
  fondo.side = BackSide;
  const interior = new Mesh(new BoxGeometry(ANCHO - 0.03, ALTO - 0.015, ANCHO - 0.03), [pared, pared, oculto, fondo, pared, pared]);
  interior.position.y = ALTO / 2 + 0.0075;
  interior.userData.sinContorno = true;
  const boca = new Shape();
  boca.moveTo(-ANCHO / 2, -ANCHO / 2);
  boca.lineTo(ANCHO / 2, -ANCHO / 2);
  boca.lineTo(ANCHO / 2, ANCHO / 2);
  boca.lineTo(-ANCHO / 2, ANCHO / 2);
  const hueco = new Path();
  const r = ANCHO / 2 - 0.035;
  hueco.moveTo(-r, -r);
  hueco.lineTo(-r, r);
  hueco.lineTo(r, r);
  hueco.lineTo(r, -r);
  boca.holes.push(hueco);
  const filo = new Mesh(new ShapeGeometry(boca), new MeshBasicMaterial({ color: TINTAS.tinta }));
  filo.rotation.x = -Math.PI / 2;
  filo.position.y = ALTO + 0.002;
  filo.userData.sinContorno = true;
  caja.add(base, interior, filo);

  // Las cuatro caídas de cinta de la caja: al soltarse, se abren como pétalos.
  const caidas: Group[] = [];
  for (let i = 0; i < 4; i++) {
    const lado = new Group();
    lado.rotation.y = (i * Math.PI) / 2;
    const bisagra = new Group();
    bisagra.position.z = ANCHO / 2 + 0.008;
    const cinta = new Mesh(new BoxGeometry(0.2, ALTO, 0.014), rojo);
    cinta.position.y = ALTO / 2;
    bisagra.add(cinta);
    lado.add(bisagra);
    caja.add(lado);
    caidas.push(bisagra);
  }

  // La tapa.
  const tapa = new Group();
  const arribaTapa = ALTO - 0.06 + TAPA / 2;
  tapa.position.y = arribaTapa;
  const tapaCaja = new Mesh(new BoxGeometry(ANCHO + 0.08, TAPA, ANCHO + 0.08), [cian, cian, conPapel, cian, cian, cian]);
  tapa.add(tapaCaja);

  // El lazo de la tapa: la cruz de cinta, sus caídas y el moño. Se va todo junto.
  const lazo = new Group();
  lazo.position.y = arribaTapa;
  const lado = ANCHO / 2 + 0.04;
  const cruzX = new Mesh(new BoxGeometry(ANCHO + 0.1, 0.014, 0.2), rojo);
  const cruzZ = new Mesh(new BoxGeometry(0.2, 0.016, ANCHO + 0.1), rojo);
  cruzX.position.y = TAPA / 2 + 0.007;
  cruzZ.position.y = TAPA / 2 + 0.008;
  lazo.add(cruzX, cruzZ);
  for (let i = 0; i < 4; i++) {
    const giro = new Group();
    giro.rotation.y = (i * Math.PI) / 2;
    const tira = new Mesh(new BoxGeometry(0.2, TAPA + 0.012, 0.014), rojo);
    tira.position.z = lado + 0.007;
    giro.add(tira);
    lazo.add(giro);
  }
  const mono = new Group();
  mono.position.y = TAPA / 2 + 0.01;
  // Cuatro lazadas en cruz (se ven llenas desde cualquier lado) y dos colas.
  const aro = new TorusGeometry(0.16, 0.05, 10, 26);
  for (let i = 0; i < 4; i++) {
    const brazo = new Group();
    brazo.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    const lazada = new Mesh(aro, rojo);
    lazada.scale.set(1.1, 0.78, 0.9);
    lazada.position.set(0.16, 0.12, 0);
    lazada.rotation.z = -0.5;
    brazo.add(lazada);
    mono.add(brazo);
  }
  for (const s of [-1, 1]) {
    const cola = new Mesh(new BoxGeometry(0.11, 0.014, 0.38), rojo);
    cola.position.set(s * 0.12, 0.012, 0.18);
    cola.rotation.y = s * -0.42;
    mono.add(cola);
  }
  const nudo = new Mesh(new SphereGeometry(0.08, 16, 12), rojo);
  nudo.scale.set(1.1, 0.85, 1);
  nudo.position.y = 0.07;
  mono.add(nudo);
  lazo.add(mono);

  grupo.add(caja, tapa, lazo);

  // El boleto, de pie dentro de la caja.
  let boleto: Mesh | null = null;
  if (op.boleto) {
    const frente = texturaPintada(1024, 572, (c, w, h) => pintarBoleto(c, w, h, op.boleto!.titulo, op.boleto!.detalle ?? ''));
    const dorso = texturaPintada(512, 286, pintarDorsoBoleto);
    const canto = plancha('amarillo');
    boleto = new Mesh(new BoxGeometry(0.9, 0.5, 0.016), [canto, canto, canto, canto, plancha('#ffffff', { mapa: frente, trama: 5 }), plancha('#ffffff', { mapa: dorso, trama: 5 })]);
    boleto.position.y = 0.3;
    grupo.add(boleto);
  }
  entintar(grupo, 0.75);
  const BOLETO_ARRIBA = ALTO + 0.72;

  return {
    grupo,
    sombra,
    boleto,
    boletoArriba: BOLETO_ARRIBA,
    desenvolver(k) {
      // 1 · El moño se sacude.
      const a = sub(k, 0, 0.14);
      mono.rotation.z = Math.sin(a * Math.PI * 5) * (1 - a) * 0.2;
      mono.scale.setScalar(1 + Math.sin(a * Math.PI) * 0.14);
      // 2 · El lazo se suelta: salta, se va de lado y se sale del cuadro.
      const b = sub(k, 0.12, 0.42);
      lazo.position.set(2.8 * b * b, arribaTapa + Math.sin(b * Math.PI) * 0.55 - b * b * 1.4, 0.4 * b);
      lazo.rotation.set(0, b * 1.4, -b * 2.6);
      lazo.visible = b < 1;
      // 3 · Las caídas de la caja se abren y quedan en el piso.
      const c = sub(k, 0.24, 0.46);
      for (const caida of caidas) {
        caida.rotation.x = (Math.PI / 2) * c * c;
        caida.position.y = 0.008 * c;
      }
      // 4 · La tapa salta girando y queda recostada detrás de la caja.
      const d = sub(k, 0.38, 0.72);
      const e = suave(d);
      tapa.position.set(0.06 * e, arribaTapa + (0.56 - arribaTapa) * e + Math.sin(d * Math.PI) * 1.05, (-ANCHO / 2 - 0.3) * e);
      tapa.rotation.set(1.18 * e, Math.PI * 2 * e, Math.sin(d * Math.PI) * 0.45 + 0.05 * e);
      // 5 · El boleto sube, da media vuelta y queda de frente.
      if (boleto) {
        const f = salida(sub(k, 0.6, 1));
        boleto.position.y = 0.3 + (BOLETO_ARRIBA - 0.3) * f;
        boleto.position.z = 0.08 * f;
        boleto.rotation.y = -Math.PI * (1 - f);
        boleto.rotation.z = Math.sin(f * Math.PI) * 0.16;
        // Adentro cabe justo; afuera se agranda para que se lea.
        boleto.scale.setScalar(1 + 0.5 * f);
      }
    },
  };
}

// ── El trineo ────────────────────────────────────────────────

/** Perfil del trineo de lado (la punta mira a +x). */
function perfil(): Shape {
  const s = new Shape();
  s.moveTo(-0.72, 0.12);
  s.lineTo(-0.79, 0.62);
  s.quadraticCurveTo(-0.81, 0.88, -0.6, 0.88);
  s.quadraticCurveTo(-0.46, 0.88, -0.5, 0.7);
  s.lineTo(-0.47, 0.47);
  s.lineTo(0.3, 0.43);
  s.quadraticCurveTo(0.55, 0.43, 0.63, 0.63);
  s.quadraticCurveTo(0.69, 0.8, 0.83, 0.75);
  s.quadraticCurveTo(0.92, 0.66, 0.8, 0.6);
  s.quadraticCurveTo(0.74, 0.3, 0.5, 0.12);
  s.lineTo(-0.72, 0.12);
  return s;
}

/** El costado pintado: rojo con filete dorado y una estrella de papel. */
function pintarCostado(c: CanvasRenderingContext2D, w: number, h: number, min: Vector3, tam: Vector3): void {
  // Las coordenadas del perfil, directo sobre el lienzo.
  c.setTransform(w / tam.x, 0, 0, -h / tam.y, (-min.x * w) / tam.x, h + (min.y * h) / tam.y);
  const trazo = new Path2D();
  const puntos = perfil().getPoints(24);
  puntos.forEach((p, i) => (i ? trazo.lineTo(p.x, p.y) : trazo.moveTo(p.x, p.y)));
  trazo.closePath();
  c.fillStyle = TINTAS.rojo;
  c.fillRect(min.x, min.y, tam.x, tam.y);
  c.save();
  c.clip(trazo);
  c.lineJoin = 'round';
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = 0.15;
  c.stroke(trazo);
  c.strokeStyle = TINTAS.amarillo;
  c.lineWidth = 0.1;
  c.stroke(trazo);
  c.restore();
  // Volutas doradas y la estrella.
  c.lineWidth = 0.022;
  c.strokeStyle = TINTAS.amarillo;
  c.beginPath();
  c.moveTo(-0.55, 0.22);
  c.bezierCurveTo(-0.3, 0.38, -0.1, 0.18, 0.1, 0.28);
  c.bezierCurveTo(0.25, 0.35, 0.38, 0.27, 0.42, 0.2);
  c.stroke();
  c.save();
  c.translate(-0.08, 0.3);
  c.scale(1, -1);
  c.fillStyle = TINTAS.papelClaro;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = 0.014;
  estrella(c, 0, 0, 0.085, 5);
  c.fill();
  c.stroke();
  c.restore();
}

export interface Trineo {
  grupo: Group;
  /** El regalo que viaja en la parte de atrás (se cae). */
  regalo: Regalo;
  /** Punto (local) de donde salen las chispas, detrás de los patines. */
  cola: Vector3;
}

export function crearTrineo(): Trineo {
  const grupo = new Group();
  const forma = perfil();
  const geo = new ExtrudeGeometry(forma, { depth: 0.62, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, -0.31);
  geo.computeBoundingBox();
  const caja = geo.boundingBox!;
  const min = caja.min.clone();
  const tam = caja.max.clone().sub(caja.min);
  // Las tapas de la extrusión traen las coordenadas del perfil como UV: se ajustan a la textura.
  const costado = texturaPintada(512, 384, (c, w, h) => pintarCostado(c, w, h, min, tam));
  costado.repeat.set(1 / tam.x, 1 / tam.y);
  costado.offset.set(-min.x / tam.x, -min.y / tam.y);
  const cuerpo = new Mesh(geo, [plancha('#ffffff', { mapa: costado, brillo: true }), plancha('rojo')]);
  grupo.add(cuerpo);

  const oro = plancha('amarillo', { brillo: true });
  for (const z of [-0.27, 0.27]) {
    const curva = new CatmullRomCurve3(
      [
        [-0.88, 0.08],
        [-0.8, -0.03],
        [-0.3, -0.05],
        [0.45, -0.05],
        [0.8, -0.01],
        [0.98, 0.17],
        [0.96, 0.37],
        [0.83, 0.42],
        [0.77, 0.33],
      ].map(([x, y]) => new Vector3(x, y, z)),
    );
    grupo.add(new Mesh(new TubeGeometry(curva, 56, 0.036, 8), oro));
    for (const x of [-0.5, 0.32]) {
      const pata = new Mesh(new CylinderGeometry(0.026, 0.026, 0.19, 8), oro);
      pata.position.set(x, 0.04, z);
      grupo.add(pata);
    }
  }

  // El saco de regalos: papel de costal, cuello amarrado y regalitos asomados.
  const saco = new Mesh(new SphereGeometry(0.36, 20, 14), plancha('papel'));
  saco.scale.set(1.12, 0.95, 0.95);
  saco.position.set(-0.22, 0.74, 0);
  const cuello = new Mesh(new CylinderGeometry(0.1, 0.16, 0.14, 14), plancha('papel'));
  cuello.position.set(-0.2, 1.08, 0);
  const amarre = new Mesh(new TorusGeometry(0.11, 0.025, 8, 20), plancha('rojo'));
  amarre.rotation.x = Math.PI / 2;
  amarre.position.set(-0.2, 1.06, 0);
  const regalito = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), plancha('amarillo'));
  regalito.position.set(-0.08, 1.16, 0.06);
  regalito.rotation.set(0.3, 0.5, -0.4);
  const otro = new Mesh(new BoxGeometry(0.17, 0.17, 0.17), plancha('verde'));
  otro.position.set(-0.32, 1.17, -0.04);
  otro.rotation.set(-0.2, 0.3, 0.5);
  grupo.add(saco, cuello, amarre, regalito, otro);
  entintar(grupo, 0.8);

  // El regalo de verdad viaja atrás, al borde: es el que se cae.
  const regalo = crearRegalo();
  regalo.grupo.scale.setScalar(0.3);
  regalo.grupo.position.set(0.2, 0.43, 0.1);
  regalo.grupo.rotation.set(0.1, 0.5, 0.15);
  regalo.sombra.visible = false;
  grupo.add(regalo.grupo);

  return { grupo, regalo, cola: new Vector3(-0.85, 0.05, 0) };
}

// ── La caja en su carta ───────────────────────────────────────

/** La caja en la carta: gira con el dedo; tocarla (o «¡Ábrelo!») la desenvuelve. */
export async function montarRegalo(
  lienzo: HTMLCanvasElement,
  op: { boleto: { titulo: string; detalle?: string | undefined }; abierto: boolean; alTocar?: () => void },
): Promise<{ abrir(): Promise<void>; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }, { sonar }, { movimientoReducido }] = await Promise.all([
    import('../tres/escenario'),
    import('../tres/giro'),
    import('../tres/tinta'),
    import('../../sonido'),
    import('../../imprenta'),
  ]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 5.1, y: 1.7 });
  esc.camara.lookAt(0, 0.16, 0);
  const regalo = crearRegalo({ boleto: op.boleto });
  const giro = new Group();
  giro.add(regalo.grupo);
  giro.position.y = -0.62;
  giro.rotation.y = -0.6;
  esc.escena.add(giro);
  // El boleto sube por el eje de giro: fuera del giro, siempre queda de frente.
  if (regalo.boleto) esc.escena.add(regalo.boleto);
  const boletoBase = giro.position.y;
  const dedo = girarConDedo(lienzo, giro, { eje: 'y', giroLibre: 0.14 });

  let k = op.abierto ? 1 : 0;
  let objetivo = k;
  let terminar: (() => void) | null = null;
  const poner = (valor: number): void => {
    regalo.desenvolver(valor);
    if (regalo.boleto) regalo.boleto.position.y += boletoBase;
  };
  poner(k);
  const ETAPAS: [number, Parameters<typeof sonar>[0]][] = [
    [0.12, 'papel'],
    [0.4, 'clavija'],
    [0.62, 'campana'],
  ];
  esc.alCuadro((dt, t) => {
    dedo.actualizar(dt);
    if (k < objetivo) {
      const antes = k;
      k = Math.min(objetivo, k + dt / 3.4);
      for (const [umbral, efecto] of ETAPAS) if (antes < umbral && k >= umbral) sonar(efecto);
      poner(k);
      if (k >= objetivo) {
        terminar?.();
        terminar = null;
      }
    } else if (k >= 1 && regalo.boleto) {
      // Ya afuera, el boleto flota.
      regalo.boleto.position.y = boletoBase + regalo.boletoArriba + Math.sin(t * 1.7) * 0.035;
      regalo.boleto.rotation.z = Math.sin(t * 1.1) * 0.04;
    }
  });

  // Tocar la caja (sin arrastrar) la abre; Enter o espacio también.
  let toque: { x: number; y: number; t: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => (toque = { x: e.clientX, y: e.clientY, t: performance.now() }));
  lienzo.addEventListener('pointerup', (e) => {
    if (toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 8 && performance.now() - toque.t < 500) op.alTocar?.();
    toque = null;
  });
  lienzo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    op.alTocar?.();
  });

  return {
    abrir() {
      if (objetivo >= 1) return Promise.resolve();
      objetivo = 1;
      if (movimientoReducido()) {
        k = 1;
        poner(1);
        esc.dibujar();
        return Promise.resolve();
      }
      return new Promise((r) => (terminar = r));
    },
    foto: () => esc.foto(),
  };
}
