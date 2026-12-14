/**
 * El chocolate caliente: taza cian de lunares sobre su plato amarillo, el
 * chocolate con una espuma escrita a mano (se reescribe al revolver), tres
 * hilos de vapor y la cuchara. Al girar la taza, el líquido se queda quieto
 * (como en una taza de verdad), así la espuma siempre se lee.
 */
import {
  BoxGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type CanvasTexture,
} from 'three';
import { movimientoReducido } from '../../imprenta';
import { crearEscenario } from '../tres/escenario';
import { girarConDedo } from '../tres/giro';
import { entintar, letrasListas, MANO, plancha, texturaPintada, TINTAS } from '../tres/tinta';

const FONDO_TAZA = 0.07; // la taza se apoya en el plato
const NIVEL = FONDO_TAZA + 1.07; // altura del chocolate
const RADIO_LIQUIDO = 0.588;

// ── La taza ───────────────────────────────────────────────────
/** Perfil de la taza (radio, altura): pared de afuera pareja para que los lunares no se estiren. */
const PERFIL: [number, number][] = [
  [0.0001, 0],
  [0.5, 0],
  [0.6, 0.025],
  [0.625, 0.1],
  [0.635, 0.36],
  [0.645, 0.62],
  [0.655, 0.88],
  [0.665, 1.14],
  [0.645, 1.185],
  [0.615, 1.185],
  [0.595, 1.14],
  [0.58, 0.7],
  [0.54, 0.2],
  [0.4, 0.13],
  [0.0001, 0.13],
];
const V_PARED = [3 / 14, 7 / 14];

function pintarTaza(c: CanvasRenderingContext2D, w: number, h: number): void {
  const fila = (v: number): number => (1 - v) * h;
  c.fillStyle = TINTAS.cian;
  c.fillRect(0, 0, w, h);
  // Por dentro, loza clara.
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(0, 0, w, fila(8.4 / 14));
  // Franja roja bajo el borde, con filetes de tinta.
  const arriba = fila(V_PARED[1]! - 0.012);
  c.fillStyle = TINTAS.tinta;
  c.fillRect(0, arriba, w, h * 0.034);
  c.fillStyle = TINTAS.rojo;
  c.fillRect(0, arriba + h * 0.006, w, h * 0.022);
  // Lunares en tresbolillo (12 columnas: cierran la vuelta sin costura).
  c.fillStyle = TINTAS.papelClaro;
  const paso = w / 12;
  const y0 = fila(V_PARED[1]!) + h * 0.09;
  const y1 = fila(V_PARED[0]!) - h * 0.02;
  const filas = 3;
  for (let f = 0; f < filas; f++) {
    const y = y0 + ((y1 - y0) * f) / (filas - 1);
    for (let k = 0; k <= 12; k++) {
      const x = k * paso + (f % 2 ? paso / 2 : 0);
      c.beginPath();
      c.arc(x, y, paso * 0.2, 0, Math.PI * 2);
      c.fill();
    }
  }
}

// ── La espuma ─────────────────────────────────────────────────
function partirEnLineas(c: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const lineas: string[] = [];
  let linea = '';
  for (const palabra of texto.trim().split(/\s+/)) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (linea && c.measureText(prueba).width > ancho) {
      lineas.push(linea);
      linea = palabra;
    } else linea = prueba;
  }
  if (linea) lineas.push(linea);
  return lineas;
}

/** El cuerpo más grande con el que el texto cabe dentro del círculo de espuma. */
function maquetar(c: CanvasRenderingContext2D, texto: string, r: number): { tam: number; lineas: string[] } {
  for (let tam = Math.round(r * 0.4); tam > 14; tam -= 2) {
    c.font = `${tam}px ${MANO}`;
    const lineas = partirEnLineas(c, texto, r * 1.5);
    const paso = tam * 1.02;
    const alto = lineas.length * paso;
    if (alto > r * 1.3) continue;
    const caben = lineas.every((l, i) => {
      const y = Math.abs(-alto / 2 + (i + 0.5) * paso) + tam * 0.42;
      return c.measureText(l).width <= 2 * Math.sqrt(Math.max(0, r * r - y * y)) * 0.9;
    });
    if (caben) return { tam, lineas };
  }
  c.font = `14px ${MANO}`;
  return { tam: 14, lineas: partirEnLineas(c, texto, r * 1.5) };
}

function corazon(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.fill();
}

/**
 * La superficie del chocolate: borde con trama (la sombra del borde de la taza),
 * la espuma con su labio y la letra a mano. `n` letras escritas; `remolino`
 * borra la letra con la espiral de la cuchara (0–1).
 */
function pintarEspuma(c: CanvasRenderingContext2D, s: number, texto: string, n: number, remolino: number): void {
  const m = s / 2;
  c.clearRect(0, 0, s, s);
  c.fillStyle = TINTAS.chocolate;
  c.fillRect(0, 0, s, s);
  // Trama de sombra en el borde: puntos más grandes cuanto más afuera.
  c.fillStyle = TINTAS.tinta;
  const paso = s / 64;
  for (let y = 0; y < s; y += paso) {
    for (let x = (y / paso) % 2 ? paso / 2 : 0; x < s; x += paso) {
      const d = Math.hypot(x - m, y - m) / m;
      if (d < 0.86 || d > 1.02) continue;
      c.beginPath();
      c.arc(x, y, paso * 0.48 * Math.min(1, (d - 0.86) / 0.12), 0, Math.PI * 2);
      c.fill();
    }
  }
  // La espuma: un círculo con el borde ondulado.
  const r = m * 0.84;
  const borde = (a: number): number => r * (1 + 0.035 * Math.sin(a * 6 + 1) + 0.02 * Math.sin(a * 11));
  c.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    c.lineTo(m + Math.cos(a) * borde(a), m + Math.sin(a) * borde(a));
  }
  c.closePath();
  c.fillStyle = TINTAS.papel;
  c.fill();
  c.lineWidth = s * 0.012;
  c.strokeStyle = TINTAS.chocolate;
  c.stroke();
  // Labio de crema por dentro.
  c.globalAlpha = 0.35;
  c.beginPath();
  c.arc(m, m, r * 0.9, 0, Math.PI * 2);
  c.lineWidth = s * 0.008;
  c.stroke();
  c.globalAlpha = 1;

  // La letra, en chocolate (como sirope sobre la espuma).
  const { tam, lineas } = maquetar(c, texto, r * 0.92);
  c.font = `${tam}px ${MANO}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = TINTAS.chocolate;
  c.strokeStyle = TINTAS.chocolate;
  c.lineWidth = tam * 0.07;
  c.lineJoin = 'round';
  c.globalAlpha = 1 - remolino;
  const alto = lineas.length * tam * 1.02;
  let quedan = n;
  lineas.forEach((l, i) => {
    if (quedan <= 0) return;
    const y = m - alto / 2 + (i + 0.5) * tam * 1.02 - tam * 0.08;
    const ancho = c.measureText(l).width;
    const trozo = l.slice(0, quedan);
    quedan -= l.length + 1;
    // Alineado a la izquierda de la línea completa: las letras no bailan al escribirse.
    c.textAlign = 'left';
    c.strokeText(trozo, m - ancho / 2, y);
    c.fillText(trozo, m - ancho / 2, y);
  });
  if (n >= texto.length) corazon(c, m, m + alto / 2 + tam * 0.35, tam * 0.28);
  c.globalAlpha = 1;

  // La espiral de la cuchara.
  if (remolino > 0) {
    c.globalAlpha = remolino;
    c.strokeStyle = TINTAS.chocolate;
    c.lineCap = 'round';
    c.lineWidth = s * 0.022;
    for (const brazo of [0, Math.PI]) {
      c.beginPath();
      for (let i = 0; i <= 80; i++) {
        const k = i / 80;
        const a = brazo + k * Math.PI * 3.2;
        c.lineTo(m + Math.cos(a) * r * 0.85 * k, m + Math.sin(a) * r * 0.85 * k);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}

// ── El vapor ──────────────────────────────────────────────────
/** Un hilo de vapor: tubo en S que se adelgaza en las puntas. */
function hiloDeVapor(alto: number, onda: number, fase: number): Mesh {
  const puntos: Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    puntos.push(new Vector3(Math.sin(k * Math.PI * 1.6 + fase) * onda, k * alto, Math.cos(k * Math.PI * 1.2 + fase) * onda * 0.4));
  }
  const curva = new CatmullRomCurve3(puntos);
  const tramos = 28;
  const radiales = 6;
  const geo = new TubeGeometry(curva, tramos, 0.045, radiales, false);
  const pos = geo.attributes.position!;
  const centro = new Vector3();
  const v = new Vector3();
  for (let i = 0; i <= tramos; i++) {
    const k = i / tramos;
    curva.getPointAt(k, centro);
    const grosor = Math.sin(Math.PI * k) ** 0.7 * (1 - k * 0.45);
    for (let j = 0; j <= radiales; j++) {
      const idx = i * (radiales + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(centro).multiplyScalar(grosor).add(centro);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  const malla = new Mesh(geo, plancha('papelClaro', { trama: 4.5 }));
  entintar(malla, 0.6, false, TINTAS.tinta, null);
  return malla;
}

// ── La cuchara ────────────────────────────────────────────────
function crearCuchara(): Group {
  const cuchara = new Group();
  const material = plancha('papelClaro', { brillo: true });
  const cazo = new Mesh(new SphereGeometry(0.15, 18, 12), material);
  cazo.scale.set(1, 1.4, 0.32);
  const mango = new Mesh(new BoxGeometry(0.075, 1.05, 0.03), material);
  mango.position.y = 0.66;
  const punta = new Mesh(new SphereGeometry(0.07, 12, 8), material);
  punta.scale.set(1, 1.3, 0.4);
  punta.position.y = 1.18;
  cuchara.add(cazo, mango, punta);
  entintar(cuchara, 0.7);
  return cuchara;
}

/** Pose de la cuchara: posición del cazo y hacia dónde apunta el mango. */
interface Pose {
  pos: Vector3;
  eje: Vector3;
}
const ARRIBA = new Vector3(0, 1, 0);
const REPOSO: Pose = { pos: new Vector3(0.42, FONDO_TAZA + 0.03, 0.8), eje: new Vector3(0.8, 0.06, -0.6).normalize() };
function poseRevolviendo(a: number): Pose {
  const r = 0.3;
  return {
    pos: new Vector3(Math.cos(a) * r, NIVEL - 0.1, Math.sin(a) * r),
    eje: new Vector3(Math.cos(a) * 0.38, 1, Math.sin(a) * 0.38).normalize(),
  };
}
function ponerPose(cuchara: Group, p: Pose): void {
  cuchara.position.copy(p.pos);
  cuchara.quaternion.setFromUnitVectors(ARRIBA, p.eje);
}
const mezclar = (a: Pose, b: Pose, k: number, salto: number): Pose => ({
  pos: a.pos.clone().lerp(b.pos, k).setY(a.pos.y + (b.pos.y - a.pos.y) * k + Math.sin(Math.PI * k) * salto),
  eje: a.eje.clone().lerp(b.eje, k).normalize(),
});
const entre = (k: number, a: number, b: number): number => Math.min(1, Math.max(0, (k - a) / (b - a)));
const suaveS = (k: number): number => k * k * (3 - 2 * k);

// ── Corazones (para la cinemática) ────────────────────────────
export function corazon3d(): Mesh {
  const s = new Shape();
  s.moveTo(0, -0.45);
  s.bezierCurveTo(-0.75, 0.05, -0.45, 0.6, 0, 0.22);
  s.bezierCurveTo(0.45, 0.6, 0.75, 0.05, 0, -0.45);
  const geo = new ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 14 });
  geo.center();
  const malla = new Mesh(geo, plancha('rojo', { brillo: true }));
  entintar(malla, 0.8, false);
  return malla;
}

// ── El conjunto ───────────────────────────────────────────────
export interface Chocolate {
  /** Todo: plato, taza, líquido, vapor y cuchara (origen en la base del plato). */
  grupo: Group;
  /** La taza (cuerpo y oreja): lo que se gira con el dedo. */
  taza: Group;
  /** Repinta la espuma con `n` letras escritas (todas, si se omite). */
  escribir(texto: string, n?: number, remolino?: number): void;
  /** Un paso de la revuelta (k de 0 a 1): la cuchara entra, da vueltas y vuelve al plato; la espuma gira y se reescribe. */
  revolver(k: number, antes: string, despues: string): void;
  /** El vapor sube y se mece. */
  vapor(dt: number, t: number): void;
}

export function crearChocolate(texto: string): Chocolate {
  const grupo = new Group();

  // Plato.
  const plato = new Mesh(
    new LatheGeometry([new Vector2(0.0001, 0), new Vector2(0.78, 0), new Vector2(0.98, 0.05), new Vector2(1.06, 0.13), new Vector2(1.01, 0.15), new Vector2(0.8, 0.09), new Vector2(0.64, FONDO_TAZA), new Vector2(0.0001, FONDO_TAZA)], 48),
    plancha('amarillo', { brillo: true }),
  );
  entintar(plato, 0.7);
  grupo.add(plato);

  // Taza.
  const taza = new Group();
  taza.position.y = FONDO_TAZA;
  const ancho = 1024;
  const alto = Math.round((ancho * (1.04 / (2 * Math.PI * 0.645))) / (V_PARED[1]! - V_PARED[0]!));
  const piel = texturaPintada(ancho, alto, pintarTaza);
  const cuerpo = new Mesh(new LatheGeometry(PERFIL.map(([x, y]) => new Vector2(x, y)), 64), plancha('#ffffff', { mapa: piel, brillo: true }));
  const oreja = new Mesh(new TorusGeometry(0.3, 0.078, 12, 28, Math.PI * 1.15), plancha('cian', { brillo: true }));
  oreja.rotation.z = -Math.PI * 0.575;
  oreja.position.set(0.7, 0.6, 0);
  taza.add(cuerpo, oreja);
  entintar(taza, 0.8);
  grupo.add(taza);

  // El chocolate con su espuma (no gira con la taza).
  const LADO = 512;
  const espumaTex: CanvasTexture = texturaPintada(LADO, LADO, (c) => pintarEspuma(c, LADO, texto, texto.length, 0));
  const espuma = new Mesh(new CircleGeometry(RADIO_LIQUIDO, 56), plancha('#ffffff', { mapa: espumaTex, trama: 4 }));
  espuma.rotation.x = -Math.PI / 2;
  espuma.position.y = NIVEL;
  grupo.add(espuma);
  const lienzoEspuma = espumaTex.image as HTMLCanvasElement;
  let ultimo = '';
  const escribir = (t: string, n = t.length, remolino = 0): void => {
    const clave = `${t}|${n}|${remolino.toFixed(2)}`;
    if (clave === ultimo) return;
    ultimo = clave;
    pintarEspuma(lienzoEspuma.getContext('2d')!, LADO, t, n, remolino);
    espumaTex.needsUpdate = true;
  };

  // Vapor.
  // Detrás de la letra: el vapor no tapa la espuma.
  const vapores = [hiloDeVapor(0.85, 0.1, 0), hiloDeVapor(0.7, 0.09, 2.1), hiloDeVapor(0.78, 0.11, 4.2)];
  const lugares = [new Vector3(-0.26, 0, -0.3), new Vector3(0.24, 0, -0.34), new Vector3(0, 0, -0.42)];
  vapores.forEach((v, i) => {
    v.position.copy(lugares[i]!).setY(NIVEL + 0.05);
    grupo.add(v);
  });

  // Cuchara, en el plato.
  const cuchara = crearCuchara();
  ponerPose(cuchara, REPOSO);
  grupo.add(cuchara);

  return {
    grupo,
    taza,
    escribir,
    revolver(k, antes, despues) {
      // Cuchara: 0–0.14 entra, 0.14–0.8 tres vueltas, 0.8–1 vuelve al plato.
      const vueltas = 3;
      const inicio = poseRevolviendo(0);
      if (k < 0.14) ponerPose(cuchara, mezclar(REPOSO, inicio, suaveS(k / 0.14), 0.9));
      else if (k < 0.8) ponerPose(cuchara, poseRevolviendo(suaveS(entre(k, 0.14, 0.8)) * Math.PI * 2 * vueltas));
      else ponerPose(cuchara, mezclar(poseRevolviendo(Math.PI * 2 * vueltas), REPOSO, suaveS(entre(k, 0.8, 1)), 0.7));
      // El líquido sigue a la cuchara; da vueltas enteras para que la letra nueva quede derecha.
      espuma.rotation.z = -suaveS(entre(k, 0.12, 0.9)) * Math.PI * 2 * 2;
      // La letra vieja se borra en espiral; la nueva se escribe al final.
      const remolino = Math.min(entre(k, 0.14, 0.34), 1 - entre(k, 0.6, 0.78));
      if (k < 0.47) escribir(antes, antes.length, remolino);
      else escribir(despues, Math.round(despues.length * entre(k, 0.66, 0.98)), remolino);
    },
    vapor(_dt, t) {
      vapores.forEach((v, i) => {
        const ciclo = (t * 0.32 + i / 3) % 1;
        v.position.y = NIVEL + 0.02 + ciclo * 0.35;
        v.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * ciclo)));
        v.rotation.y = t * 0.4 + i * 2.1;
      });
    },
  };
}

/** El chocolate en su carta: se gira la taza con el dedo; «Revolverlo» reescribe la espuma. */
export async function montarChocolate(
  lienzo: HTMLCanvasElement,
  op: { texto: string },
): Promise<{ foto(): Promise<Blob | null>; revolver(antes: string, despues: string, reducido: boolean): Promise<void> }> {
  await letrasListas();
  // Desde arriba, para leer la espuma.
  const esc = crearEscenario(lienzo, { z: 3.95, y: 4.7 });
  esc.camara.lookAt(0, 0.55, 0);
  const ch = crearChocolate(op.texto);
  ch.grupo.position.y = 0;
  esc.escena.add(ch.grupo);
  const FRENTE = -0.45; // la oreja a la derecha, un poco hacia ella
  ch.taza.rotation.y = FRENTE - Math.PI * 0.75;
  const quieta = movimientoReducido();
  const giro = girarConDedo(lienzo, ch.taza, { eje: 'y', giroLibre: quieta ? 0 : 0.12 });
  let llegada = quieta ? 1 : 0;
  if (quieta) ch.taza.rotation.y = FRENTE;
  let accion: ((dt: number) => void) | null = null;
  esc.alCuadro((dt, t) => {
    if (llegada < 1) {
      llegada = Math.min(1, llegada + dt / 1.3);
      ch.taza.rotation.y = FRENTE - Math.PI * 0.75 * (1 - llegada) ** 3;
    } else giro.actualizar(dt);
    ch.vapor(dt, t);
    accion?.(dt);
  });
  return {
    foto: () => esc.foto(),
    revolver: (antes, despues, reducido) =>
      new Promise((listo) => {
        if (reducido) {
          ch.escribir(despues);
          esc.dibujar();
          listo();
          return;
        }
        let k = 0;
        accion = (dt) => {
          k = Math.min(1, k + dt / 3.4);
          ch.revolver(k, antes, despues);
          if (k >= 1) {
            accion = null;
            listo();
          }
        };
      }),
  };
}
