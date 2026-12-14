/**
 * «Veinte luces»: una tarjeta de Navidad desplegable de cartulina gruesa. La
 * portada roja rotula la leyenda en Knewave sobre un estallido amarillo; al
 * abrirla (0 → 160°) se levantan sobre sus pliegues un pino de tres pisos con
 * su estrella, los dos de nosotros tomados de la mano con un corazón, y entre
 * las dos hojas se tensa una guirnalda de veinte bombillos que titilan.
 * Todo el estado sale de un solo número: abrir(k) con k de 0 a 1.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Quaternion,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type CanvasTexture,
  type Object3D,
} from 'three';
import { entintar, MANO, plancha, rotular, texturaPintada, TINTAS } from '../tres/tinta';

const ANCHO = 1.5;
const ALTO = 2;
const GRUESO = 0.035;
const HOLGURA = 0.08;
const ABIERTA = (160 * Math.PI) / 180;
const PAPEL = 0.014;
/** Inclinación de la tarjeta hacia atrás: cerrada casi de pie, abierta tendida para lucir lo que sube. */
const INCLINA_CERRADA = 0.28;
const INCLINA_ABIERTA = 0.8;
const BOMBILLOS = 20;
const LARGO_GUIRNALDA = 3.0;
const COLORES = [TINTAS.rojo, TINTAS.amarillo, TINTAS.cian, TINTAS.verde, TINTAS.naranja] as const;

const sub = (k: number, a: number, b: number): number => Math.min(1, Math.max(0, (k - a) / (b - a)));
const suave = (t: number): number => t * t * (3 - 2 * t);

/** Lo que Shape (three) y Path2D (lienzo) tienen en común: un contorno, dos usos. */
interface Trazo {
  moveTo(x: number, y: number): unknown;
  lineTo(x: number, y: number): unknown;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): unknown;
}
type Contorno = (p: Trazo) => void;

function arco(p: Trazo, cx: number, cy: number, r: number, a0: number, a1: number, pasos = 14): void {
  for (let i = 0; i <= pasos; i++) {
    const a = a0 + ((a1 - a0) * i) / pasos;
    p.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
}

function azar(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function estrella(c: CanvasRenderingContext2D | Trazo, x: number, y: number, r: number, puntas: number, interior = 0.45, giro = -Math.PI / 2): void {
  for (let i = 0; i <= puntas * 2; i++) {
    const a = (i * Math.PI) / puntas + giro;
    const rr = i % 2 ? r * interior : r;
    if (i === 0) c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
}

function corazon(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.closePath();
}

function circulo(c: CanvasRenderingContext2D, x: number, y: number, r: number, relleno: string, linea = 0): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = relleno;
  c.fill();
  if (linea) {
    c.lineWidth = linea;
    c.strokeStyle = TINTAS.tinta;
    c.stroke();
  }
}

/** Texto a mano en varios renglones centrados dentro de `ancho` (baja el cuerpo si no cabe en `maxRenglones`). */
function escribirAMano(c: CanvasRenderingContext2D, texto: string, x: number, y: number, ancho: number, tam: number, maxRenglones = 4): void {
  const palabras = texto.trim().split(/\s+/);
  let renglones: string[] = [];
  for (let t = tam; t > 10; t -= 2) {
    c.font = `${t}px ${MANO}`;
    renglones = [];
    let linea = '';
    for (const p of palabras) {
      const prueba = linea ? `${linea} ${p}` : p;
      if (c.measureText(prueba).width > ancho && linea) {
        renglones.push(linea);
        linea = p;
      } else linea = prueba;
    }
    if (linea) renglones.push(linea);
    tam = t;
    if (renglones.length <= maxRenglones && renglones.every((r) => c.measureText(r).width <= ancho)) break;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = TINTAS.tinta;
  const alto = tam * 1.18;
  renglones.forEach((r, i) => c.fillText(r, x, y + (i - (renglones.length - 1) / 2) * alto));
}

// ── Las caras pintadas de la tarjeta ─────────────────────────

/** Portada: roja con copos, guirnalda pintada, estallido amarillo y la leyenda. */
function pintarPortada(c: CanvasRenderingContext2D, w: number, h: number, leyenda: string): void {
  c.fillStyle = TINTAS.rojo;
  c.fillRect(0, 0, w, h);
  const r = azar(47);
  c.strokeStyle = TINTAS.papelClaro;
  c.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = r() * w;
    const y = r() * h;
    const t = w * (0.012 + r() * 0.012);
    c.lineWidth = t * 0.3;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      c.beginPath();
      c.moveTo(x - Math.cos(a) * t, y - Math.sin(a) * t);
      c.lineTo(x + Math.cos(a) * t, y + Math.sin(a) * t);
      c.stroke();
    }
  }
  // Filetes del marco.
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.014;
  c.strokeRect(w * 0.045, w * 0.045, w - w * 0.09, h - w * 0.09);
  c.strokeStyle = TINTAS.amarillo;
  c.lineWidth = w * 0.008;
  c.strokeRect(w * 0.07, w * 0.07, w - w * 0.14, h - w * 0.14);
  // La guirnalda pintada de arriba.
  const y0 = h * 0.11;
  const curva = (t: number): [number, number] => [w * (0.1 + 0.8 * t), y0 + Math.sin(t * Math.PI) * h * 0.06];
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.007;
  c.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [x, y] = curva(i / 40);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.stroke();
  for (let i = 0; i < 9; i++) {
    const [x, y] = curva((i + 0.5) / 9);
    c.fillStyle = TINTAS.verde;
    c.fillRect(x - w * 0.012, y, w * 0.024, w * 0.022);
    c.strokeRect(x - w * 0.012, y, w * 0.024, w * 0.022);
    c.beginPath();
    c.ellipse(x, y + w * 0.052, w * 0.021, w * 0.031, 0, 0, Math.PI * 2);
    c.fillStyle = COLORES[i % COLORES.length]!;
    c.fill();
    c.stroke();
  }
  // Estallido.
  c.fillStyle = TINTAS.amarillo;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.012;
  c.lineJoin = 'miter';
  c.beginPath();
  estrella(c, w * 0.5, h * 0.47, w * 0.43, 16, 0.8, 0.1);
  c.closePath();
  c.fill();
  c.stroke();
  // La leyenda en dos renglones: «Feliz» / «Navidad».
  const palabras = leyenda.trim().split(/\s+/);
  const ultimo = palabras.pop() ?? '';
  const primero = palabras.join(' ');
  const op = { color: TINTAS.rojo, contorno: TINTAS.tinta, sombra: TINTAS.cian };
  if (primero) {
    rotular(c, primero, w * 0.5, h * 0.39, { ...op, ancho: w * 0.56, tam: h * 0.12 });
    rotular(c, ultimo, w * 0.5, h * 0.52, { ...op, ancho: w * 0.66, tam: h * 0.15 });
  } else rotular(c, ultimo, w * 0.5, h * 0.47, { ...op, ancho: w * 0.66, tam: h * 0.15 });
  // Cartela de abajo con acebo y la fecha.
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(w * 0.14, h * 0.78, w * 0.72, h * 0.1);
  c.lineWidth = w * 0.01;
  c.strokeStyle = TINTAS.tinta;
  c.strokeRect(w * 0.14, h * 0.78, w * 0.72, h * 0.1);
  rotular(c, '25 · XII · 2026', w * 0.53, h * 0.83, { ancho: w * 0.42, tam: h * 0.055, familia: MANO, color: TINTAS.tinta });
  for (const [x, s] of [
    [w * 0.2, 1],
    [w * 0.8, -1],
  ] as const) {
    c.fillStyle = TINTAS.verde;
    c.lineWidth = w * 0.007;
    for (const giro of [-0.5, 0.5]) {
      c.save();
      c.translate(x, h * 0.83);
      c.rotate(giro * s);
      c.beginPath();
      c.ellipse(0, -w * 0.04, w * 0.022, w * 0.045, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }
    for (const [dx, dy] of [
      [0, 0],
      [w * 0.022, w * 0.012],
      [-w * 0.02, w * 0.014],
    ]) circulo(c, x + dx, h * 0.835 + dy, w * 0.015, TINTAS.rojo, w * 0.006);
  }
}

/** Las dos hojas de adentro son un solo paisaje: noche estrellada arriba, nieve abajo. */
function pintarAdentro(c: CanvasRenderingContext2D, w: number, h: number, lado: 'izq' | 'der', frase: string): void {
  const horizonte = (x: number): number => h * (0.52 + Math.sin((x / w) * Math.PI * 2 + (lado === 'izq' ? 0 : Math.PI * 2)) * 0.025 + (lado === 'izq' ? 0.02 : 0));
  c.fillStyle = TINTAS.azulNoche;
  c.fillRect(0, 0, w, h);
  const r = azar(lado === 'izq' ? 11 : 23);
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h * 0.46;
    const t = w * (0.008 + r() * 0.014);
    c.fillStyle = i % 4 ? TINTAS.papelClaro : TINTAS.amarillo;
    c.beginPath();
    estrella(c, x, y, t, 4, 0.35);
    c.fill();
  }
  if (lado === 'izq') {
    // Luna creciente.
    circulo(c, w * 0.28, h * 0.17, w * 0.085, TINTAS.amarillo, w * 0.008);
    circulo(c, w * 0.32, h * 0.155, w * 0.07, TINTAS.azulNoche);
  }
  // Nieve con su horizonte entintado y sombras de trama cian.
  c.beginPath();
  c.moveTo(0, horizonte(0));
  for (let x = 0; x <= w; x += w / 40) c.lineTo(x, horizonte(x));
  c.lineTo(w, h);
  c.lineTo(0, h);
  c.closePath();
  c.fillStyle = TINTAS.papelClaro;
  c.fill();
  c.lineWidth = w * 0.01;
  c.strokeStyle = TINTAS.tinta;
  c.stroke();
  c.fillStyle = TINTAS.cian;
  const paso = w * 0.028;
  for (let y = 0; y < h * 0.12; y += paso) {
    for (let x = ((y / paso) % 2) * paso * 0.5; x < w; x += paso) {
      const radio = paso * 0.32 * (1 - y / (h * 0.12));
      if (radio < 0.8) continue;
      circulo(c, x, horizonte(x) + w * 0.012 + y, radio, TINTAS.cian);
    }
  }
  // Pliegue del lomo: una línea de lápiz a lo alto.
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.004;
  c.setLineDash([w * 0.02, w * 0.016]);
  c.beginPath();
  const lomo = lado === 'izq' ? w - w * 0.01 : w * 0.01;
  c.moveTo(lomo, 0);
  c.lineTo(lomo, h);
  c.stroke();
  c.setLineDash([]);
  if (lado === 'izq') {
    // Regalitos en la nieve, a los pies de los dos.
    for (const [x, y, t, color, cinta] of [
      [0.16, 0.9, 0.09, TINTAS.rojo, TINTAS.amarillo],
      [0.27, 0.92, 0.065, TINTAS.cian, TINTAS.rojo],
      [0.78, 0.91, 0.08, TINTAS.amarillo, TINTAS.verde],
    ] as const) {
      const tam = w * t;
      c.fillStyle = color;
      c.fillRect(w * x - tam / 2, h * y - tam, tam, tam);
      c.fillStyle = cinta;
      c.fillRect(w * x - tam * 0.1, h * y - tam, tam * 0.2, tam);
      c.lineWidth = w * 0.006;
      c.strokeStyle = TINTAS.tinta;
      c.strokeRect(w * x - tam / 2, h * y - tam, tam, tam);
      c.beginPath();
      c.ellipse(w * x - tam * 0.16, h * y - tam * 1.08, tam * 0.16, tam * 0.09, -0.4, 0, Math.PI * 2);
      c.ellipse(w * x + tam * 0.16, h * y - tam * 1.08, tam * 0.16, tam * 0.09, 0.4, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }
  if (lado === 'der') {
    escribirAMano(c, frase, w * 0.5, h * 0.86, w * 0.8, h * 0.062, 3);
    c.fillStyle = TINTAS.rojo;
    c.strokeStyle = TINTAS.tinta;
    c.lineWidth = w * 0.006;
    corazon(c, w * 0.86, h * 0.95, w * 0.022);
    c.fill();
    c.stroke();
  }
}

function pintarDorso(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TINTAS.verde;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = w * 0.01;
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.4);
  c.lineTo(w * 0.6, h * 0.56);
  c.lineTo(w * 0.4, h * 0.56);
  c.closePath();
  c.fill();
  c.stroke();
  rotular(c, 'Diciembre de 2026', w * 0.5, h * 0.64, { ancho: w * 0.6, tam: h * 0.04, familia: MANO, color: TINTAS.tinta });
}

// ── Las piezas que se levantan ───────────────────────────────

/** Una pieza de cartulina recortada: el mismo contorno es el troquel y el dibujo de la cara. */
function pieza(contorno: Contorno, pintar: (c: CanvasRenderingContext2D) => void, res = 512): Mesh {
  const forma = new Shape();
  contorno(forma);
  const geo = new ExtrudeGeometry(forma, { depth: PAPEL, bevelEnabled: false, curveSegments: 6 });
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const tw = max.x - min.x;
  const th = max.y - min.y;
  const ancho = Math.round(Math.min(res, (res * tw) / Math.max(tw, th)) / 8) * 8 || 64;
  const alto = Math.round(Math.min(res, (res * th) / Math.max(tw, th)) / 8) * 8 || 64;
  const textura: CanvasTexture = texturaPintada(ancho, alto, (c, w, h) => {
    c.setTransform(w / tw, 0, 0, -h / th, (-min.x * w) / tw, h + (min.y * h) / th);
    const trazo = new Path2D();
    contorno(trazo);
    c.clip(trazo);
    pintar(c);
  });
  // Las tapas de la extrusión traen las coordenadas del contorno como UV.
  textura.repeat.set(1 / tw, 1 / th);
  textura.offset.set(-min.x / tw, -min.y / th);
  return new Mesh(geo, [plancha('#ffffff', { mapa: textura, trama: 4.5 }), plancha('papelClaro')]);
}

/** Un piso del pino (su base en y0, su punta en y1) con un tallo de cartulina que lo sostiene desde el pliegue. */
function pisoPino(y0: number, y1: number, abajo: number, arriba: number, tallo: number, semilla: number, punta = false, tronco: string = TINTAS.papel): Mesh {
  const dientes = (p: Trazo, xa: number, xb: number, n: number): void => {
    for (let j = 1; j <= n; j++) {
      p.lineTo(xa + ((xb - xa) * (j - 0.5)) / n, y0 - 0.05);
      p.lineTo(xa + ((xb - xa) * j) / n, y0);
    }
  };
  const contorno: Contorno = (p) => {
    p.moveTo(-tallo, 0);
    p.lineTo(tallo, 0);
    p.lineTo(tallo, y0);
    dientes(p, tallo, abajo, 3);
    if (punta) p.lineTo(0, y1);
    else {
      p.lineTo(arriba, y1);
      p.lineTo(-arriba, y1);
    }
    p.lineTo(-abajo, y0);
    dientes(p, -abajo, -tallo, 3);
    p.lineTo(-tallo, 0);
  };
  return pieza(contorno, (c) => {
    c.fillStyle = TINTAS.verde;
    c.fillRect(-2, -2, 4, 4);
    // El tallo: tronco en el piso de adelante, cartulina sin pintar en los de atrás.
    c.fillStyle = tronco;
    c.fillRect(-tallo, 0, tallo * 2, y0 - 0.01);
    c.lineWidth = 0.012;
    c.strokeStyle = TINTAS.tinta;
    c.strokeRect(-tallo, -0.01, tallo * 2, y0);
    // Trama de sombra bajo el borde del piso de arriba.
    if (!punta) {
      let fila = 0;
      for (let y = y1 - 0.015; y > y1 - 0.12; y -= 0.02, fila++) {
        for (let x = -abajo + (fila % 2) * 0.01; x < abajo; x += 0.02) circulo(c, x, y, 0.0065 * (1 - (y1 - y) / 0.12), TINTAS.tinta);
      }
    }
    // Guirnalda dorada en diagonal.
    c.lineWidth = 0.03;
    c.strokeStyle = TINTAS.tinta;
    const medio = (y0 + y1) / 2;
    c.beginPath();
    c.moveTo(-abajo, medio - 0.06);
    c.quadraticCurveTo(0, medio - 0.18, abajo, medio + 0.05);
    c.stroke();
    c.lineWidth = 0.018;
    c.strokeStyle = TINTAS.amarillo;
    c.stroke();
    // Bolas.
    const r = azar(semilla);
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const y = y0 + 0.07 + r() * (y1 - y0 - 0.2);
      const anchoAlli = abajo + (arriba - abajo) * ((y - y0) / (y1 - y0));
      const x = (t * 2 - 1) * anchoAlli * 0.78;
      circulo(c, x, y, 0.034, COLORES[(i + semilla) % COLORES.length]!, 0.008);
      circulo(c, x - 0.01, y + 0.011, 0.008, TINTAS.papelClaro);
    }
  });
}

/** Los dos tomados de la mano: ella a la izquierda (gorro rojo, abrigo cian), él a la derecha (bufanda amarilla, abrigo rojo). */
const PAREJA: Contorno = (p) => {
  p.moveTo(-0.37, 0);
  p.lineTo(-0.03, 0);
  p.lineTo(0, 0.17);
  p.lineTo(0.03, 0);
  p.lineTo(0.37, 0);
  p.lineTo(0.3, 0.5);
  arco(p, 0.18, 0.72, 0.15, -0.75, Math.PI + 0.65);
  p.lineTo(0.03, 0.36);
  p.lineTo(-0.03, 0.36);
  arco(p, -0.18, 0.66, 0.155, -0.6, Math.PI + 0.75);
  p.lineTo(-0.3, 0.46);
  p.lineTo(-0.37, 0);
};

function pintarPareja(c: CanvasRenderingContext2D): void {
  const tinta = TINTAS.tinta;
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(-1, -1, 2, 2);
  c.lineJoin = 'round';
  c.lineWidth = 0.012;
  c.strokeStyle = tinta;
  const figura = (x: number, alto: number, abrigo: string, piernas: string): void => {
    // Piernas y botas.
    c.fillStyle = piernas;
    c.fillRect(x - 0.075, 0.03, 0.05, 0.12);
    c.fillRect(x + 0.025, 0.03, 0.05, 0.12);
    c.strokeRect(x - 0.075, 0.03, 0.05, 0.12);
    c.strokeRect(x + 0.025, 0.03, 0.05, 0.12);
    c.fillStyle = tinta;
    c.fillRect(x - 0.09, 0.025, 0.07, 0.035);
    c.fillRect(x + 0.02, 0.025, 0.07, 0.035);
    // Abrigo.
    c.beginPath();
    c.moveTo(x - 0.15, 0.12);
    c.lineTo(x - 0.1, 0.44 * alto);
    c.quadraticCurveTo(x, 0.49 * alto, x + 0.1, 0.44 * alto);
    c.lineTo(x + 0.15, 0.12);
    c.closePath();
    c.fillStyle = abrigo;
    c.fill();
    c.stroke();
    for (const y of [0.2, 0.28, 0.36]) circulo(c, x, y * alto, 0.013, TINTAS.amarillo, 0.006);
  };
  // Las manos juntas en el medio.
  c.lineWidth = 0.035;
  c.beginPath();
  c.moveTo(-0.08, 0.36);
  c.quadraticCurveTo(-0.02, 0.27, 0, 0.27);
  c.quadraticCurveTo(0.02, 0.27, 0.08, 0.4);
  c.stroke();
  c.lineWidth = 0.012;
  figura(-0.18, 1, TINTAS.cian, TINTAS.azulNoche);
  figura(0.18, 1.08, TINTAS.rojo, TINTAS.tinta);
  circulo(c, 0, 0.27, 0.028, TINTAS.papel, 0.01);
  // Ella: pelo largo a los lados de la cara, gorro rojo con pompón.
  c.fillStyle = tinta;
  c.beginPath();
  c.moveTo(-0.29, 0.5);
  c.quadraticCurveTo(-0.3, 0.76, -0.18, 0.77);
  c.quadraticCurveTo(-0.06, 0.76, -0.07, 0.5);
  c.quadraticCurveTo(-0.1, 0.47, -0.12, 0.52);
  c.lineTo(-0.24, 0.52);
  c.quadraticCurveTo(-0.26, 0.47, -0.29, 0.5);
  c.fill();
  circulo(c, -0.18, 0.655, 0.085, TINTAS.papel, 0.01);
  c.fillStyle = TINTAS.rojo;
  c.beginPath();
  c.moveTo(-0.28, 0.69);
  c.quadraticCurveTo(-0.18, 0.86, -0.08, 0.69);
  c.closePath();
  c.fill();
  c.stroke();
  circulo(c, -0.18, 0.79, 0.028, TINTAS.amarillo, 0.008);
  // Él: cara, pelo corto, bufanda amarilla.
  circulo(c, 0.18, 0.72, 0.09, TINTAS.papel, 0.01);
  c.fillStyle = tinta;
  c.beginPath();
  c.moveTo(0.09, 0.74);
  c.quadraticCurveTo(0.12, 0.84, 0.2, 0.82);
  c.quadraticCurveTo(0.28, 0.82, 0.27, 0.73);
  c.quadraticCurveTo(0.2, 0.78, 0.09, 0.74);
  c.fill();
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(0.09, 0.59, 0.18, 0.045);
  c.strokeRect(0.09, 0.59, 0.18, 0.045);
  c.fillRect(0.2, 0.47, 0.045, 0.13);
  c.strokeRect(0.2, 0.47, 0.045, 0.13);
  // Ojos felices y cachetes.
  for (const [x, y] of [
    [-0.18, 0.65],
    [0.18, 0.71],
  ] as const) {
    c.lineWidth = 0.01;
    for (const dx of [-0.032, 0.032]) {
      c.beginPath();
      c.arc(x + dx, y + 0.005, 0.014, Math.PI * 0.15, Math.PI * 0.85);
      c.stroke();
    }
    circulo(c, x - 0.05, y - 0.03, 0.014, TINTAS.rojo);
    circulo(c, x + 0.05, y - 0.03, 0.014, TINTAS.rojo);
    c.beginPath();
    c.arc(x, y - 0.012, 0.03, Math.PI * 1.2, Math.PI * 1.8);
    c.stroke();
  }
}

const CORAZON: Contorno = (p) => {
  p.moveTo(-0.015, 0);
  p.lineTo(0.015, 0);
  p.lineTo(0.015, 0.72);
  p.quadraticCurveTo(0.13, 0.72, 0.13, 0.82);
  p.quadraticCurveTo(0.13, 0.9, 0.065, 0.9);
  p.quadraticCurveTo(0.02, 0.9, 0, 0.86);
  p.quadraticCurveTo(-0.02, 0.9, -0.065, 0.9);
  p.quadraticCurveTo(-0.13, 0.9, -0.13, 0.82);
  p.quadraticCurveTo(-0.13, 0.72, -0.015, 0.72);
  p.lineTo(-0.015, 0);
};

/** Brillo de bombillo a la manera de la historieta: aro lleno y rayitos. Blanco: el sprite lo tiñe. */
let halo: CanvasTexture | null = null;
function texturaHalo(): CanvasTexture {
  halo ??= texturaPintada(128, 128, (c, w) => {
    const centro = w / 2;
    c.strokeStyle = '#ffffff';
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(centro, centro, centro * 0.4, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 8;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      c.beginPath();
      c.moveTo(centro + Math.cos(a) * centro * 0.56, centro + Math.sin(a) * centro * 0.56);
      c.lineTo(centro + Math.cos(a) * centro * 0.86, centro + Math.sin(a) * centro * 0.86);
      c.stroke();
    }
  });
  return halo;
}

// ── La tarjeta ────────────────────────────────────────────────

interface Bisagra {
  grupo: Group;
  desde: number;
  hasta: number;
}

export interface Tarjeta {
  /** La tarjeta entera; su origen es el lomo. */
  grupo: Group;
  /** 0 = cerrada · 1 = abierta, con todo levantado y la guirnalda tensa. */
  abrir(k: number): void;
  /** Hace titilar los bombillos. */
  titilar(t: number): void;
}

export function crearTarjeta(op: { portada: string; frase: string }): Tarjeta {
  const grupo = new Group();
  const canto = plancha('papelClaro');

  // La hoja de atrás (derecha al abrir) y la portada, que gira sobre el lomo.
  const portada = texturaPintada(768, 1024, (c, w, h) => pintarPortada(c, w, h, op.portada));
  const izquierda = texturaPintada(768, 1024, (c, w, h) => pintarAdentro(c, w, h, 'izq', op.frase));
  const derecha = texturaPintada(768, 1024, (c, w, h) => pintarAdentro(c, w, h, 'der', op.frase));
  const dorso = texturaPintada(384, 512, pintarDorso);
  const cara = (t: CanvasTexture) => plancha('#ffffff', { mapa: t, trama: 5 });
  const base = new Mesh(new BoxGeometry(ANCHO, ALTO, GRUESO), [canto, canto, canto, canto, cara(derecha), cara(dorso)]);
  base.position.set(ANCHO / 2, 0, -GRUESO / 2);
  const hojaTapa = new Mesh(new BoxGeometry(ANCHO, ALTO, GRUESO), [canto, canto, canto, canto, cara(portada), cara(izquierda)]);
  hojaTapa.position.set(ANCHO / 2, 0, GRUESO / 2);
  const tapa = new Group();
  tapa.position.z = HOLGURA;
  tapa.add(hojaTapa);
  grupo.add(base, tapa);
  entintar(base, 0.8);
  entintar(hojaTapa, 0.8);

  const bisagras: Bisagra[] = [];
  const montar = (padre: Object3D, pieza: Object3D, x: number, y: number, z: number, desde: number, hasta: number): Group => {
    const g = new Group();
    g.position.set(x, y, z);
    g.add(pieza);
    padre.add(g);
    bisagras.push({ grupo: g, desde, hasta });
    return g;
  };

  // El pino, en la hoja derecha: tres pisos en tres pliegues, de adelante hacia atrás.
  const xPino = ANCHO * 0.52;
  // Acostados, ninguno se asoma por el borde de la tarjeta cerrada (pliegue + alto < ALTO / 2).
  montar(grupo, pisoPino(0.1, 0.5, 0.5, 0.23, 0.07, 1, false, TINTAS.chocolate), xPino, -0.42, 0.002, 0.16, 0.66);
  montar(grupo, pisoPino(0.32, 0.72, 0.4, 0.16, 0.06, 2), xPino, -0.27, 0.018, 0.22, 0.74);
  const copa = montar(grupo, pisoPino(0.52, 0.92, 0.3, 0.07, 0.05, 3, true), xPino, -0.12, 0.034, 0.28, 0.82);
  const estrellaCopa = pieza(
    (p) => {
      estrella(p, 0, 0.96, 0.12, 5, 0.45);
    },
    (c) => {
      c.fillStyle = TINTAS.amarillo;
      c.fillRect(-1, 0, 2, 2);
      c.fillStyle = TINTAS.papelClaro;
      c.beginPath();
      estrella(c, -0.02, 0.98, 0.035, 5, 0.45);
      c.fill();
    },
    256,
  );
  estrellaCopa.position.z = 0.003;
  copa.children[0]!.add(estrellaCopa);

  // Nosotros, en la hoja de la portada: un sostén girado media vuelta para que miren hacia adentro.
  const sosten = new Group();
  sosten.rotation.y = Math.PI;
  sosten.position.set(ANCHO * 0.5, 0, 0);
  tapa.add(sosten);
  montar(sosten, pieza(CORAZON, (c) => {
    c.fillStyle = TINTAS.papel;
    c.fillRect(-1, -1, 2, 2);
    c.fillStyle = TINTAS.rojo;
    c.fillRect(-1, 0.7, 2, 1);
    c.fillStyle = TINTAS.papelClaro;
    circulo(c, -0.06, 0.85, 0.018, TINTAS.papelClaro);
  }, 256), 0, -0.26, 0.02, 0.3, 0.84);
  montar(sosten, pieza(PAREJA, pintarPareja, 768), 0, -0.46, 0.002, 0.2, 0.74);
  entintar(grupo, 0.55);

  // La guirnalda: de la esquina alta de una hoja a la de la otra, con veinte bombillos.
  const luces = new Group();
  grupo.add(luces);
  const hilo = plancha('tinta');
  const tramoHilo = new CylinderGeometry(0.009, 0.009, 1, 5);
  const tramos = Array.from({ length: BOMBILLOS + 1 }, () => {
    const m = new Mesh(tramoHilo, hilo);
    m.userData.sinContorno = true;
    luces.add(m);
    return m;
  });
  const casquillo = new CylinderGeometry(0.022, 0.026, 0.05, 8);
  const vidrio = new SphereGeometry(0.05, 12, 10);
  const verde = plancha('verde');
  const vidrios = new Map(COLORES.map((c) => [c, plancha(c, { brillo: true, trama: 3.5 })]));
  const bombillos = Array.from({ length: BOMBILLOS }, (_, i) => {
    const color = COLORES[i % COLORES.length]!;
    const g = new Group();
    const tapita = new Mesh(casquillo, verde);
    tapita.position.y = -0.025;
    const bulbo = new Mesh(vidrio, vidrios.get(color)!);
    bulbo.scale.set(1, 1.35, 1);
    bulbo.position.y = -0.105;
    entintar(tapita, 0.35, false, TINTAS.tinta, null);
    entintar(bulbo, 0.35, false, TINTAS.tinta, null);
    const brillo = new Sprite(new SpriteMaterial({ map: texturaHalo(), color, transparent: true, depthWrite: false }));
    brillo.position.y = -0.105;
    brillo.scale.setScalar(0.25);
    g.add(tapita, bulbo, brillo);
    luces.add(g);
    return { g, brillo, bulbo };
  });

  const A = new Vector3();
  const B = new Vector3();
  const caida = new Vector3(0, -1, 0.35).normalize();
  const puntos = Array.from({ length: BOMBILLOS + 2 }, () => new Vector3());
  const arriba = new Vector3(0, 1, 0);
  const q = new Quaternion();
  const dir = new Vector3();
  let encendidos = 0;

  function tenderGuirnalda(angulo: number, aparece: number): void {
    const x = ANCHO - 0.1;
    const y = ALTO / 2 - 0.04;
    A.set(x * Math.cos(angulo), y, x * Math.sin(angulo) + HOLGURA - 0.005);
    B.set(x, y, 0.005);
    const d = A.distanceTo(B);
    luces.visible = aparece > 0 && d > 0.5;
    if (!luces.visible) return;
    const flecha = Math.sqrt(Math.max(0, (3 * d * (LARGO_GUIRNALDA - d)) / 8));
    for (let i = 0; i < puntos.length; i++) {
      const t = i / (puntos.length - 1);
      puntos[i]!.lerpVectors(A, B, t).addScaledVector(caida, flecha * 4 * t * (1 - t));
    }
    for (let i = 0; i < tramos.length; i++) {
      const a = puntos[i]!;
      const b = puntos[i + 1]!;
      dir.subVectors(b, a);
      const largo = dir.length();
      tramos[i]!.position.lerpVectors(a, b, 0.5);
      tramos[i]!.scale.set(1, largo, 1);
      tramos[i]!.quaternion.copy(q.setFromUnitVectors(arriba, dir.normalize()));
    }
    bombillos.forEach((b, i) => {
      b.g.position.copy(puntos[i + 1]!);
      b.g.scale.setScalar(suave(sub(aparece, i / BOMBILLOS / 2, 0.5 + i / BOMBILLOS / 2)));
    });
  }

  return {
    grupo,
    abrir(k) {
      const angulo = ABIERTA * suave(sub(k, 0, 0.8));
      tapa.rotation.y = -angulo;
      grupo.rotation.x = -(INCLINA_CERRADA + (INCLINA_ABIERTA - INCLINA_CERRADA) * suave(k));
      // Cerrada, se centra la portada; abierta, el lomo.
      grupo.position.x = -(ANCHO / 2) * (1 - suave(sub(k, 0, 0.8))) - 0.04 * suave(k);
      grupo.position.y = 0.22 * (1 - suave(k));
      for (const b of bisagras) b.grupo.rotation.x = (INCLINA_ABIERTA + 0.06) * suave(sub(k, b.desde, b.hasta));
      encendidos = sub(k, 0.7, 1);
      tenderGuirnalda(angulo, sub(k, 0.45, 1));
    },
    titilar(t) {
      // Persecución: de cada cuatro, uno se apaga y la sombra corre por la guirnalda.
      const paso = Math.floor(t * 3.2);
      bombillos.forEach((b, i) => {
        const prendido = (i + paso) % 4 !== 0;
        b.brillo.visible = encendidos > 0 && prendido;
        b.brillo.scale.setScalar(0.25 * encendidos);
        b.bulbo.scale.set(prendido ? 1.06 : 0.94, prendido ? 1.42 : 1.28, prendido ? 1.06 : 0.94);
      });
    },
  };
}

// ── La tarjeta en su carta ────────────────────────────────────

/** La tarjeta en la carta: gira con el dedo y vuelve de frente; tocarla o el botón la abren y la cierran. */
export async function montarTarjeta(
  lienzo: HTMLCanvasElement,
  op: { portada: string; frase: string; alTocar?: () => void },
): Promise<{ abrir(abierta: boolean): void; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }, { sonar }, { movimientoReducido }] = await Promise.all([
    import('../tres/escenario'),
    import('../tres/giro'),
    import('../tres/tinta'),
    import('../../sonido'),
    import('../../imprenta'),
  ]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 4.4, y: 1.15 });
  esc.camara.lookAt(0, 0.22, 0);
  const tarjeta = crearTarjeta(op);
  const giro = new Group();
  giro.add(tarjeta.grupo);
  esc.escena.add(giro);
  const dedo = girarConDedo(lienzo, giro, { eje: 'y' });

  let k = 0;
  let objetivo = 0;
  tarjeta.abrir(0);
  esc.alCuadro((dt, t) => {
    dedo.actualizar(dt);
    // Suelta, vuelve sola a quedar de frente.
    if (!dedo.agarrado() && dedo.velocidad() < 0.4) {
      const r = Math.atan2(Math.sin(giro.rotation.y), Math.cos(giro.rotation.y));
      giro.rotation.y = r * Math.exp(-dt * 1.3);
    }
    if (k !== objetivo) {
      const antes = k;
      k = objetivo > k ? Math.min(objetivo, k + dt / 2.1) : Math.max(objetivo, k - dt / 1.4);
      if (antes < 0.7 && k >= 0.7) sonar('campana');
      tarjeta.abrir(k);
    }
    tarjeta.titilar(t);
  });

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
    abrir(abierta) {
      objetivo = abierta ? 1 : 0;
      sonar('papel');
      if (movimientoReducido()) {
        k = objetivo;
        tarjeta.abrir(k);
        tarjeta.titilar(0);
        esc.dibujar();
      }
    },
    foto: () => esc.foto(),
  };
}
