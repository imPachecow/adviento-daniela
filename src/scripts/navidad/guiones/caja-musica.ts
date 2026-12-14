/**
 * Cinemática de la caja de música: primer plano de la llave que da siete
 * vueltas (un clic por vuelta, como las siete vueltas que ella le dio a la
 * viñeta 7), la cámara se aleja, la tapa se abre, nosotros dos subimos a
 * bailar y suena la primera frase de «Noche de paz» con notas que flotan.
 */
import { Vector3 } from 'three';
import { sonar, sonidoActivo, tocarMelodia, type Melodia } from '../../sonido';
import { cartaDe, nevada, rebote, tramo, vaiven, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearCajaMusica, duracion, PRIMERA_FRASE, SEMICORCHEA } from '../objetos/caja-musica';
import type { Escenario } from '../tres/escenario';
import { despintar } from './bola-nieve';

/** Medio ancho y medio alto de la caja abierta (con la llave). */
const ANCHO = 1.45;
const ALTO = 1.3;
const SVG = 'http://www.w3.org/2000/svg';
const NOTAS = [
  '<ellipse cx="9" cy="26" rx="6.5" ry="4.8" transform="rotate(-20 9 26)"/><path d="M14.5 24.5V3.5C19 6 23 9 21.5 16C20.5 12 18 10.5 14.5 10.5"/>',
  '<ellipse cx="7" cy="27" rx="5.8" ry="4.4" transform="rotate(-20 7 27)"/><ellipse cx="21" cy="24" rx="5.8" ry="4.4" transform="rotate(-20 21 24)"/><path d="M11.8 25.6V6L25.8 3V22.6M11.8 6L25.8 3V8L11.8 11Z"/>',
];
const COLORES = ['var(--amarillo)', 'var(--papel-claro)', 'var(--cian)', 'var(--rojo)'];

/** Dónde cae en la pantalla un punto del mundo. */
function enPantalla(esc: Escenario, p: Vector3): { x: number; y: number } {
  const v = p.clone().project(esc.camara);
  const caja = esc.lienzo.getBoundingClientRect();
  return { x: ((v.x + 1) / 2) * caja.width, y: ((1 - v.y) / 2) * caja.height };
}

/** Un «clic» de la cuerda que salta junto a la llave y se va. */
function clic(e: Escena, x: number, y: number, vuelta: number): void {
  const n = document.createElement('p');
  n.className = 'navidad-caja__clic';
  n.textContent = vuelta === 7 ? '¡clic!' : 'clic';
  n.style.left = `${x}px`;
  n.style.top = `${y}px`;
  n.style.setProperty('--giro', `${vuelta % 2 ? -8 : 6}deg`);
  n.addEventListener('animationend', () => n.remove());
  e.capa.append(n);
}

/** Notas de papel que suben desde la tarima mientras suena. Devuelve cómo pararlas. */
function soltarNotas(e: Escena, origen: () => { x: number; y: number }): () => void {
  if (e.reducida) return () => undefined;
  let i = 0;
  const reloj = setInterval(() => {
    if (e.saltada()) return;
    const { x, y } = origen();
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 30 34');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'navidad-caja__nota');
    s.innerHTML = NOTAS[i % 2]!;
    s.style.left = `${x + (Math.random() - 0.5) * 180}px`;
    s.style.top = `${y}px`;
    s.style.setProperty('--color-nota', COLORES[i % COLORES.length]!);
    s.style.setProperty('--deriva', `${(Math.random() - 0.5) * 140}px`);
    s.style.setProperty('--giro', `${(Math.random() - 0.5) * 40}deg`);
    s.addEventListener('animationend', () => s.remove());
    e.capa.append(s);
    i++;
  }, 300);
  return () => clearInterval(reloj);
}

export async function guion(e: Escena, esc: Escenario, _ctx: Contexto): Promise<void> {
  const sorpresa = cartaDe('caja-musica')?.sorpresa;
  const nombre = sorpresa?.tipo === 'caja-musica' ? sorpresa.nombre : '';
  const nieve = nevada(esc.escena, 260, 18, 12);
  const caja = crearCajaMusica({ nombre, grosor: Math.min(1, esc.camara.aspect * 1.45) });
  caja.grupo.position.y = -1.15;
  esc.escena.add(caja.grupo);

  // Cámara: del primer plano de la llave al plano general, que cabe en cualquier pantalla.
  const camara = esc.camara;
  const llave = new Vector3();
  caja.grupo.updateMatrixWorld();
  caja.llave.getWorldPosition(llave);
  llave.x += 0.25;
  const cercaMira = llave.clone().add(new Vector3(-0.45, 0.05, 0));
  const cerca = new Vector3(2.3, 0.8, 2.3);
  const cercaDesde = new Vector3();
  const desde = new Vector3();
  const centro = new Vector3();
  const mira = new Vector3();
  let toma = 0; // 0 = la llave de cerca, 1 = la caja entera
  let vuelta = 0.6;
  let sonando = false;
  const tan = (): number => Math.tan((camara.fov * Math.PI) / 360);
  const encuadrar = (): void => {
    const d = Math.max(ALTO / (tan() * 0.6), ANCHO / (tan() * camara.aspect * 0.86));
    const y = -d * tan() * 0.14;
    desde.set(Math.sin(vuelta) * d, y + d * 0.24, Math.cos(vuelta) * d);
    // En vertical se ve muy poco de lado: el primer plano se aleja.
    cercaDesde.copy(cerca).multiplyScalar(Math.max(1, 0.85 / camara.aspect)).add(llave);
    camara.position.lerpVectors(cercaDesde, desde, toma);
    centro.set(0, y, 0);
    camara.lookAt(mira.lerpVectors(cercaMira, centro, toma));
  };
  esc.alCuadro((dt) => {
    nieve(dt);
    encuadrar();
    caja.paso(dt, sonando);
  });

  let melodia: Melodia | null = null;
  let pararNotas = (): void => undefined;
  try {
    await e.esperar(250);
    // Siete vueltas de cuerda, un clic por vuelta.
    if (e.reducida) {
      caja.llave.rotation.x = -Math.PI * 14;
      sonar('clavija');
    } else {
      for (let v = 1; v <= 7 && !e.saltada(); v++) {
        await tramo(esc, e, 290, (k) => (caja.llave.rotation.x = -Math.PI * 2 * (v - 1 + k)), (k) => k);
        sonar('clavija');
        const p = enPantalla(esc, llave);
        clic(e, p.x + (v % 2 ? -90 : 90), p.y - 120, v);
      }
    }
    await e.esperar(200);
    // La cámara se aleja y la tapa se abre.
    await tramo(esc, e, 1100, (k) => (toma = k), vaiven);
    void e.onomatopeya('¡CLAC!', { x: '26%', y: '20%', giro: -8, tinta: 'rojo' });
    await tramo(esc, e, 650, (k) => caja.abrir(k), rebote);
    // Suena la primera frase y subimos a bailar.
    if (sonidoActivo() && !e.saltada()) melodia = tocarMelodia(PRIMERA_FRASE, SEMICORCHEA);
    const empezo = performance.now();
    sonando = true;
    const tarima = new Vector3(0, 1.9, 0);
    pararNotas = soltarNotas(e, () => enPantalla(esc, caja.grupo.localToWorld(tarima.clone())));
    await tramo(esc, e, 800, (k) => caja.subir(k), rebote);
    despintar(e);
    // Vuelta lenta alrededor mientras bailan.
    await tramo(esc, e, 2600, (k) => (vuelta = 0.6 - 1.0 * k), (k) => k * k * (3 - 2 * k));
    await e.titulo('La caja de música', nombre ? `…y nuestra playlist: «${nombre}».` : '…y una playlist para los dos.');
    // Que termine la frase.
    await e.esperar(Math.max(1500, duracion(PRIMERA_FRASE) - (performance.now() - empezo)));
  } finally {
    pararNotas();
    melodia?.detener();
    sonando = false;
  }
}
