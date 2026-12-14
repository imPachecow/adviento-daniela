/**
 * La caja de música: caja roja con filetes y tachones amarillos, tapa con
 * bisagra y espejo por dentro, y en la tarima nosotros dos (los mismos de la
 * bola de nieve) que suben y bailan mientras suena «Noche de paz». La llave
 * del costado gira mientras suena.
 */
import { BoxGeometry, CylinderGeometry, Group, Mesh, PlaneGeometry, SphereGeometry, type BufferGeometry, type CanvasTexture } from 'three';
import { movimientoReducido } from '../../imprenta';
import { sonar, tocarMelodia, type Melodia } from '../../sonido';
import { entintar, plancha, rotular, texturaPintada, TINTAS, type Tinta } from '../tres/tinta';
import { crearPareja } from './bola-nieve';

/** «Noche de paz» (Franz Gruber, 1818) en do mayor, 6/8, una octava arriba; un tiempo = una semicorchea. */
export const NOCHE_DE_PAZ: readonly (readonly [string, number])[] = [
  ['G5', 3], ['A5', 1], ['G5', 2], ['E5', 6],
  ['G5', 3], ['A5', 1], ['G5', 2], ['E5', 6],
  ['D6', 4], ['D6', 2], ['B5', 6],
  ['C6', 4], ['C6', 2], ['G5', 6],
  ['A5', 4], ['A5', 2], ['C6', 3], ['B5', 1], ['A5', 2],
  ['G5', 3], ['A5', 1], ['G5', 2], ['E5', 6],
  ['A5', 4], ['A5', 2], ['C6', 3], ['B5', 1], ['A5', 2],
  ['G5', 3], ['A5', 1], ['G5', 2], ['E5', 6],
  ['D6', 4], ['D6', 2], ['F6', 3], ['D6', 1], ['B5', 2],
  ['C6', 6], ['E6', 6],
  ['C6', 3], ['G5', 1], ['E5', 2], ['G5', 3], ['F5', 1], ['D5', 2],
  ['C5', 12],
];
/** «Noche de paz, noche de amor, todo duerme en derredor». */
export const PRIMERA_FRASE = NOCHE_DE_PAZ.slice(0, 14);
export const SEMICORCHEA = 0.16;
/** Lo que dura una melodía en ms (aunque no suene: sin audio, el baile dura lo mismo). */
export const duracion = (notas: readonly (readonly [string, number])[]): number => Math.round(notas.reduce((t, [, n]) => t + n, 0) * SEMICORCHEA * 1000) + 600;

const W = 2;
const H = 0.86;
const D = 1.36;
const Y0 = 0.12; // la caja arranca sobre sus patas
const YT = Y0 + H;
const ABIERTA = 1.95; // rad que se abre la tapa
const BAJO = 0.66; // lo que la tarima se esconde dentro de la caja

/** Cara roja con filete amarillo entre dos líneas de tinta y tachones en las esquinas. */
function pintarMarco(c: CanvasRenderingContext2D, w: number, h: number): void {
  const m = Math.min(w, h) * 0.08;
  const b = Math.min(w, h) * 0.07;
  const l = Math.max(3, Math.min(w, h) * 0.014);
  c.fillStyle = TINTAS.rojo;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TINTAS.tinta;
  c.fillRect(m - l, m - l, w - 2 * m + 2 * l, h - 2 * m + 2 * l);
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(m, m, w - 2 * m, h - 2 * m);
  c.fillStyle = TINTAS.tinta;
  c.fillRect(m + b - l, m + b - l, w - 2 * (m + b) + 2 * l, h - 2 * (m + b) + 2 * l);
  c.fillStyle = TINTAS.rojo;
  c.fillRect(m + b, m + b, w - 2 * (m + b), h - 2 * (m + b));
  // Puntadas de papel en el filete.
  c.fillStyle = TINTAS.papelClaro;
  const p = m + b / 2;
  for (let x = m + b; x < w - m - b; x += b * 0.9) {
    c.fillRect(x, p - l / 2, b * 0.35, l);
    c.fillRect(x, h - p - l / 2, b * 0.35, l);
  }
}

function nota(c: CanvasRenderingContext2D, x: number, y: number, r: number, giro: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(giro);
  c.fillStyle = TINTAS.amarillo;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = r * 0.28;
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.72, -0.4, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(r * 0.86, -r * 0.2);
  c.lineTo(r * 0.86, -r * 3.2);
  c.quadraticCurveTo(r * 2.2, -r * 2.4, r * 1.9, -r * 1.2);
  c.stroke();
  c.restore();
}

function corazonPintado(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.fill();
  c.stroke();
}

/** El frente: el nombre de la playlist entre dos notas. */
function pintarFrente(c: CanvasRenderingContext2D, w: number, h: number, nombre: string): void {
  pintarMarco(c, w, h);
  if (nombre) rotular(c, nombre, w / 2, h * 0.52, { ancho: w * 0.56, tam: h * 0.34, color: TINTAS.amarillo, contorno: TINTAS.tinta, sombra: TINTAS.cian, grosor: h * 0.05 });
  nota(c, w * 0.15, h * 0.62, h * 0.075, 0);
  nota(c, w * 0.85, h * 0.6, h * 0.075, 0.2);
}

/** La tapa por fuera: un corazón grande y notas sueltas. */
function pintarTope(c: CanvasRenderingContext2D, w: number, h: number): void {
  pintarMarco(c, w, h);
  c.fillStyle = TINTAS.amarillo;
  c.strokeStyle = TINTAS.tinta;
  c.lineWidth = h * 0.02;
  corazonPintado(c, w / 2, h * 0.52, h * 0.2);
  nota(c, w * 0.22, h * 0.58, h * 0.05, -0.2);
  nota(c, w * 0.76, h * 0.62, h * 0.05, 0.25);
}

/** El espejo: papel claro, marco amarillo y el brillo en rayas diagonales. */
function pintarEspejo(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = TINTAS.amarillo;
  c.fillRect(0, 0, w, h);
  const m = Math.min(w, h) * 0.09;
  c.fillStyle = TINTAS.tinta;
  c.fillRect(m - 4, m - 4, w - 2 * m + 8, h - 2 * m + 8);
  c.fillStyle = TINTAS.papelClaro;
  c.fillRect(m, m, w - 2 * m, h - 2 * m);
  c.save();
  c.beginPath();
  c.rect(m, m, w - 2 * m, h - 2 * m);
  c.clip();
  c.strokeStyle = TINTAS.cian;
  c.lineCap = 'butt';
  for (const [x, grosor] of [
    [0.28, 0.07],
    [0.38, 0.025],
    [0.7, 0.045],
  ] as const) {
    c.lineWidth = w * grosor;
    c.beginPath();
    c.moveTo(w * x - h * 0.6, h * 1.1);
    c.lineTo(w * x + h * 0.6, -h * 0.1);
    c.stroke();
  }
  c.restore();
}

function malla(geo: BufferGeometry, tinta: Tinta | string, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, plancha(tinta, { brillo: true }));
  m.position.set(x, y, z);
  return m;
}

export interface CajaMusica {
  grupo: Group;
  /** La llave del costado (gira en x). */
  llave: Group;
  /** Abre la tapa (0 cerrada → 1 abierta). */
  abrir(k: number): void;
  /** Sube la tarima con nosotros dos (0 escondida → 1 arriba). */
  subir(k: number): void;
  /** Cada cuadro: mientras suena, bailan y la llave se desenrosca. */
  paso(dt: number, sonando: boolean): void;
}

/** `grosor` adelgaza la tinta (en una pantalla vertical el contorno sale más grueso que el objeto). */
export function crearCajaMusica(op: { nombre: string; grosor?: number }): CajaMusica {
  const g = op.grosor ?? 1;
  const grupo = new Group();
  const marco: CanvasTexture = texturaPintada(512, 320, pintarMarco);
  const lado = plancha('#ffffff', { mapa: marco, brillo: true });
  const frente = plancha('#ffffff', { mapa: texturaPintada(1024, 440, (c, w, h) => pintarFrente(c, w, h, op.nombre)), brillo: true });
  const tope = plancha('#ffffff', { mapa: texturaPintada(1024, 700, pintarTope), brillo: true });
  const liso = plancha('rojo');

  // La caja: caras en el orden de BoxGeometry (+x, −x, +y, −y, +z, −z).
  const caja = new Mesh(new BoxGeometry(W, H, D), [lado, lado, lado, liso, frente, lado]);
  caja.position.y = Y0 + H / 2;
  grupo.add(caja);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      grupo.add(malla(new SphereGeometry(0.13, 16, 10), 'amarillo', x * (W / 2 - 0.16), 0.13, z * (D / 2 - 0.16)));
      for (const y of [Y0 + 0.09, YT - 0.09]) grupo.add(malla(new SphereGeometry(0.06, 12, 8), 'amarillo', x * (W / 2 + 0.005), y, z * (D / 2 + 0.005)));
    }
  }
  // El forro de terciopelo por dentro.
  const forro = malla(new PlaneGeometry(W - 0.24, D - 0.24), 'azulNoche', 0, YT + 0.002, 0);
  forro.rotation.x = -Math.PI / 2;
  forro.userData.sinContorno = true;
  grupo.add(forro);

  // La tapa gira sobre la bisagra de atrás.
  const tapa = new Group();
  tapa.position.set(0, YT, -D / 2);
  const cubierta = new Mesh(new BoxGeometry(W + 0.06, 0.24, D + 0.06), [lado, lado, tope, liso, lado, lado]);
  cubierta.position.set(0, 0.12, D / 2);
  const espejo = new Mesh(new PlaneGeometry(W - 0.34, D - 0.34), plancha('#ffffff', { mapa: texturaPintada(600, 400, pintarEspejo) }));
  espejo.position.set(0, -0.004, D / 2);
  espejo.rotation.x = Math.PI / 2;
  espejo.userData.sinContorno = true;
  tapa.add(cubierta, espejo, malla(new BoxGeometry(0.24, 0.15, 0.06), 'amarillo', 0, 0.03, D + 0.05));
  grupo.add(tapa);

  // La llave de mariposa, al costado derecho.
  const llave = new Group();
  llave.position.set(W / 2, Y0 + H / 2, 0);
  // El eje entra en la caja (su contorno no asoma) y sale por un escudete.
  const eje = malla(new CylinderGeometry(0.045, 0.045, 0.34, 12), 'amarillo', 0.07, 0, 0);
  eje.rotation.z = Math.PI / 2;
  const escudete = malla(new CylinderGeometry(0.1, 0.1, 0.03, 20), 'amarillo', 0.015, 0, 0);
  escudete.rotation.z = Math.PI / 2;
  llave.add(eje, escudete, malla(new SphereGeometry(0.07, 14, 10), 'amarillo', 0.25, 0, 0));
  for (const y of [-1, 1]) {
    const ala = malla(new SphereGeometry(0.15, 18, 12), 'amarillo', 0.27, y * 0.16, 0);
    ala.scale.set(0.32, 1, 0.78);
    llave.add(ala);
  }
  grupo.add(llave);

  // La tarima: sube desde adentro y gira con nosotros dos encima.
  const elevador = new Group();
  elevador.position.set(0, YT - BAJO, 0.04);
  elevador.visible = false; // con la tapa cerrada no caben: aparecen al subir
  const giratorio = new Group();
  const { grupo: pareja, corazon } = crearPareja();
  pareja.scale.setScalar(1.65);
  pareja.position.y = 0.08;
  entintar(pareja, 0.55 * g, true, TINTAS.tinta, null);
  giratorio.add(malla(new CylinderGeometry(0.44, 0.47, 0.08, 40), 'amarillo', 0, 0.04, 0), pareja);
  elevador.add(giratorio);
  grupo.add(elevador);

  entintar(grupo, 0.8 * g);

  let baile = 0;
  let t = 0;
  const alturaCorazon = corazon.position.y;
  return {
    grupo,
    llave,
    abrir(k) {
      tapa.rotation.x = -ABIERTA * k;
    },
    subir(k) {
      elevador.visible = k > 0;
      elevador.position.y = YT - BAJO * (1 - k);
    },
    paso(dt, sonando) {
      t += dt;
      baile += ((sonando ? 1.6 : 0) - baile) * (1 - Math.exp(-dt * 2.2));
      giratorio.rotation.y += baile * dt;
      if (sonando) llave.rotation.x -= dt * 1.2;
      // Un saltico al compás (6/8: dos golpes por compás).
      pareja.position.y = 0.08 + Math.abs(Math.sin(t * Math.PI / (SEMICORCHEA * 6))) * 0.035 * (baile / 1.6);
      corazon.position.y = alturaCorazon + Math.sin(t * 2.2) * 0.02;
    },
  };
}

/** La caja en su carta: se gira con el dedo; «Darle cuerda» la abre y suena «Noche de paz». */
export async function montarCajaMusica(
  lienzo: HTMLCanvasElement,
  op: { nombre: string },
): Promise<{ tocar(): Promise<void>; detener(): void; foto(): Promise<Blob | null> }> {
  const [{ crearEscenario }, { girarConDedo }, { letrasListas }] = await Promise.all([import('../tres/escenario'), import('../tres/giro'), import('../tres/tinta')]);
  await letrasListas();
  const esc = crearEscenario(lienzo, { z: 6.1, y: 2.1 });
  const caja = crearCajaMusica(op);
  const PERFIL = -0.5; // de tres cuartos: se ve la llave
  caja.grupo.position.y = -1.0;
  caja.grupo.rotation.y = PERFIL;
  esc.escena.add(caja.grupo);
  const reducido = movimientoReducido();
  const giro = girarConDedo(lienzo, caja.grupo, { eje: 'y' });

  let sonando = false;
  let abierta = false;
  let melodia: Melodia | null = null;
  let fin: (() => void) | null = null;
  let reloj = 0;
  let vigia = 0;

  esc.alCuadro((dt) => {
    giro.actualizar(dt);
    if (!giro.agarrado() && giro.velocidad() < 0.6) {
      const vuelta = Math.round((caja.grupo.rotation.y - PERFIL) / (Math.PI * 2)) * Math.PI * 2 + PERFIL;
      caja.grupo.rotation.y += (vuelta - caja.grupo.rotation.y) * (1 - Math.exp(-dt * 1.4));
    }
    caja.paso(dt, sonando);
  });

  /** Un tramo de animación dentro del bucle del lienzo (al instante con movimiento reducido). */
  const tramo = (ms: number, fn: (k: number) => void): Promise<void> => {
    if (reducido) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((r) => {
      let k = 0;
      const quitar = esc.alCuadro((dt) => {
        k = Math.min(1, k + (dt * 1000) / ms);
        fn(k);
        if (k >= 1) {
          quitar();
          r();
        }
      });
    });
  };

  let ocupado = false;
  let parar = false;

  function detener(): void {
    parar = ocupado && !sonando;
    melodia?.detener();
    melodia = null;
    sonando = false;
    clearTimeout(reloj);
    clearInterval(vigia);
    fin?.();
    fin = null;
  }

  async function tocar(): Promise<void> {
    if (ocupado) return;
    ocupado = true;
    parar = false;
    try {
      // Tres vueltas de cuerda, con un clic por vuelta.
      const desde = caja.llave.rotation.x;
      let vueltas = 0;
      await tramo(1000, (k) => {
        caja.llave.rotation.x = desde + k * Math.PI * 6;
        if (k * 3 >= vueltas + 1) {
          vueltas++;
          sonar('clavija');
        }
      });
      if (!abierta) {
        abierta = true;
        sonar('papel');
        await tramo(700, (k) => caja.abrir(1 - (1 - k) ** 3));
        await tramo(600, (k) => caja.subir(1 - (1 - k) ** 3));
      }
      if (parar || !lienzo.isConnected) return;
      melodia = tocarMelodia(NOCHE_DE_PAZ, SEMICORCHEA);
      sonando = true;
      await new Promise<void>((r) => {
        fin = r;
        reloj = window.setTimeout(detener, Math.max(melodia?.duracionMs ?? 0, duracion(NOCHE_DE_PAZ)));
        // Si la carta se cierra, la música se calla.
        vigia = window.setInterval(() => !lienzo.isConnected && detener(), 400);
      });
    } finally {
      ocupado = false;
    }
  }

  return { tocar, detener, foto: () => esc.foto() };
}
