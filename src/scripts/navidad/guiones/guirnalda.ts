/**
 * Cinemática de las veinte luces: el velo se aclara y, desde la viñeta 20 (que
 * ella acaba de rodear de bombillos), salen cordones de luces que cruzan la
 * pantalla como un alumbrado; cae la noche, entra volando la tarjeta, se abre
 * y se levanta lo de adentro. «¡POP!» y el título.
 */
import { Group } from 'three';
import { sonar } from '../../sonido';
import { cartaDe, nevada, suave, tramo, vaiven, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearTarjeta } from '../objetos/guirnalda';
import type { Escenario } from '../tres/escenario';
import { TINTAS } from '../tres/tinta';

const SVG = 'http://www.w3.org/2000/svg';
const COLORES = [TINTAS.rojo, TINTAS.amarillo, TINTAS.cian, TINTAS.verde, TINTAS.naranja];
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

function nodo<K extends keyof SVGElementTagNameMap>(tag: K, atributos: Record<string, string | number>): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
  return n;
}

/**
 * El alumbrado: cordones que salen del punto de origen hacia los bordes, con
 * bombillos colgando que se prenden a medida que el cordón avanza. Brillo de
 * imprenta: anillo lleno y trama de puntos del color del bombillo, sin desenfoque.
 */
function alumbrado(e: Escena, origen: { x: number; y: number; ancho: number; alto: number }): SVGSVGElement {
  const ancho = innerWidth;
  const alto = innerHeight;
  const svg = nodo('svg', { class: 'guirnalda-alumbrado', viewBox: `0 0 ${ancho} ${alto}`, 'aria-hidden': 'true' });
  const defs = nodo('defs', {});
  COLORES.forEach((c, i) => {
    const p = nodo('pattern', { id: `guirnalda-trama-${i}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    p.append(nodo('circle', { cx: 3, cy: 3, r: 1.6, fill: c }));
    defs.append(p);
  });
  svg.append(defs);

  // Los cordones: rayos hacia el borde, con su comba.
  const cordones = ancho < 640 ? 7 : 10;
  const curvas: { o: [number, number]; c: [number, number]; f: [number, number]; largo: number }[] = [];
  // En pantalla (y hacia abajo): de 160° a 380°, por arriba. Abajo queda libre para el título.
  for (let i = 0; i < cordones; i++) {
    const a = Math.PI * (160 / 180) + ((i + 0.5) * Math.PI * (220 / 180)) / cordones;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    // Hasta dónde llega el rayo antes de salirse (con 30 px de margen).
    const tx = dx > 0 ? (ancho + 30 - origen.x) / dx : dx < 0 ? (-30 - origen.x) / dx : Infinity;
    const ty = dy > 0 ? (alto + 30 - origen.y) / dy : dy < 0 ? (-30 - origen.y) / dy : Infinity;
    const t = Math.min(tx, ty);
    // Cada cordón nace en el borde de la viñeta (donde están sus veinte luces), no en su centro.
    const borde = Math.min(dx ? origen.ancho / 2 / Math.abs(dx) : Infinity, dy ? origen.alto / 2 / Math.abs(dy) : Infinity) + 6;
    const o: [number, number] = [origen.x + dx * borde, origen.y + dy * borde];
    const f: [number, number] = [origen.x + dx * t, origen.y + dy * t];
    const largo = Math.hypot(f[0] - o[0], f[1] - o[1]);
    const medio: [number, number] = [(o[0] + f[0]) / 2, (o[1] + f[1]) / 2];
    const c: [number, number] = [medio[0] - dy * largo * 0.09, medio[1] + largo * 0.16 * Math.abs(dx) + dx * largo * 0.09];
    curvas.push({ o, c, f, largo });
  }
  // Unos 110 bombillos en total, repartidos por largo.
  const total = curvas.reduce((s, k) => s + k.largo, 0);
  const paso = Math.max(36, total / 110);

  let n = 0;
  for (const k of curvas) {
    const cordon = nodo('path', { d: `M${k.o[0]} ${k.o[1]}Q${k.c[0]} ${k.c[1]} ${k.f[0]} ${k.f[1]}`, class: 'guirnalda-alumbrado__cordon', pathLength: 1 });
    svg.append(cordon);
    const ms = k.largo * 1.5;
    if (!e.reducida) cordon.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, easing: 'linear', fill: 'backwards' });
    const punto = (t: number): [number, number] => {
      const v = 1 - t;
      return [v * v * k.o[0] + 2 * v * t * k.c[0] + t * t * k.f[0], v * v * k.o[1] + 2 * v * t * k.c[1] + t * t * k.f[1]];
    };
    const cuantos = Math.floor(k.largo / paso);
    for (let j = 1; j <= cuantos; j++) {
      const t = j / (cuantos + 0.5);
      const [x, y] = punto(t);
      const i = n++ % COLORES.length;
      const g = nodo('g', { class: 'guirnalda-bombillo' });
      g.style.setProperty('--fase', `${(n % 3) * 0.3}s`);
      const halo = nodo('g', { class: 'guirnalda-bombillo__halo' });
      halo.append(
        nodo('circle', { cx: x, cy: y + 11, r: 16, fill: `url(#guirnalda-trama-${i})` }),
        nodo('circle', { cx: x, cy: y + 11, r: 11.5, fill: 'none', stroke: COLORES[i]!, 'stroke-width': 2.5 }),
      );
      g.append(
        halo,
        nodo('rect', { x: x - 3.5, y: y - 1, width: 7, height: 6, fill: TINTAS.verde, stroke: TINTAS.tinta, 'stroke-width': 1.4 }),
        nodo('ellipse', { cx: x, cy: y + 11, rx: 5.5, ry: 7.5, fill: COLORES[i]!, stroke: TINTAS.tinta, 'stroke-width': 1.6 }),
      );
      svg.append(g);
      if (!e.reducida) g.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: ms * t, duration: 260, easing: SALIDA, fill: 'backwards' });
    }
  }
  return svg;
}

export async function guion(e: Escena, esc: Escenario, ctx: Contexto): Promise<void> {
  const sorpresa = cartaDe('guirnalda')?.sorpresa;
  const textos = sorpresa?.tipo === 'postal-luces' ? sorpresa : { portada: '', frase: '' };

  // ── 1 · El alumbrado sale de la viñeta 20, sobre la plana a la vista.
  const vineta = ctx.vineta instanceof HTMLElement ? ctx.vineta.getBoundingClientRect() : null;
  const origen =
    vineta && vineta.width > 0
      ? { x: vineta.left + vineta.width / 2, y: vineta.top + vineta.height / 2, ancho: vineta.width, alto: vineta.height }
      : { x: innerWidth / 2, y: innerHeight * 0.42, ancho: Math.min(220, innerWidth * 0.5), alto: Math.min(160, innerHeight * 0.2) };
  e.dialogo.classList.add('guirnalda-escena');
  if (!e.reducida) e.dialogo.classList.add('navidad-escena--transparente');
  const luces = alumbrado(e, origen);
  // Detrás del lienzo: cuando entre la tarjeta, el alumbrado queda al fondo.
  e.dialogo.insertBefore(luces, e.lienzo);
  sonar('campana');
  await e.esperar(e.reducida ? 700 : 2300);

  // ── 2 · Cae la noche.
  e.dialogo.classList.remove('navidad-escena--transparente');
  const nieve = nevada(esc.escena, 160);
  await e.esperar(350);

  // ── 3 · Entra volando la tarjeta, cerrada.
  const camara = esc.camara;
  const alto = 2 * camara.position.z * Math.tan((camara.fov * Math.PI) / 360);
  const ancho = alto * camara.aspect;
  const tam = Math.min((0.8 * ancho) / 3.0, (0.6 * alto) / 2.0);
  const tarjeta = crearTarjeta(textos);
  const giro = new Group();
  giro.add(tarjeta.grupo);
  giro.scale.setScalar(tam);
  const yFinal = (camara.aspect < 1 ? 0.02 : 0.07) * alto - 0.18 * tam;
  esc.escena.add(giro);
  tarjeta.abrir(0);
  let mecer = false;
  esc.alCuadro((dt, t) => {
    nieve(dt);
    tarjeta.titilar(t);
    if (mecer) giro.rotation.y = Math.sin(t * 0.7) * (camara.aspect < 1 ? 0.06 : 0.12);
  });
  sonar('papel');
  await tramo(esc, e, 1000, (k) => {
    giro.position.set(0, -alto * 0.9 + (yFinal + alto * 0.9) * k, 1.5 * (1 - k));
    giro.rotation.set(0.5 * (1 - k), -Math.PI * 2 * (1 - k), 0.35 * (1 - k));
  });
  await e.esperar(250);

  // ── 4 · Se abre: sube el pino, los dos, el corazón, y se tensa la guirnalda.
  sonar('papel');
  let popeo = false;
  let tintineo = false;
  await tramo(
    esc,
    e,
    2200,
    (k) => {
      tarjeta.abrir(k);
      if (!popeo && k > 0.62) {
        popeo = true;
        void e.onomatopeya('¡POP!', { x: '76%', y: '20%', giro: 8, tinta: 'rojo' });
      }
      if (!tintineo && k > 0.8 && !e.reducida) {
        tintineo = true;
        sonar('campana');
      }
    },
    vaiven,
  );
  if (!popeo) void e.onomatopeya('¡POP!', { x: '76%', y: '20%', giro: 8, tinta: 'rojo' });
  mecer = !e.reducida;
  await tramo(esc, e, 400, (k) => (giro.position.y = yFinal + Math.sin(k * Math.PI) * 0.05), suave);
  await e.titulo('¡Veinte luces!', 'Prendiste el alumbrado: esta tarjeta es para ti.');
  await e.esperar(2200);
}
