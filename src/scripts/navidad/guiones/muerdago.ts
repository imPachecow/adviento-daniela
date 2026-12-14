/**
 * Cinemática del muérdago: con la plana todavía a la vista, en la mitad del
 * hilo que ella tendió entre las viñetas 10 y 2 brota un muérdago hoja por
 * hoja; un corazón sale de cada viñeta, corren por el hilo y se encuentran
 * debajo («¡MUAK!»). Se apaga la luz, entra girando el Colibrí morado con su
 * cupón y el muérdago vuela a colgarse en la cabecera.
 */
import { Vector3 } from 'three';
import { sonar } from '../../sonido';
import { cartaDe, rebote, suave, tramo, volarALaCabecera, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearColibri, crearMuerdago } from '../objetos/muerdago';
import type { Escenario } from '../tres/escenario';

const SVG = 'http://www.w3.org/2000/svg';

interface Punto {
  x: number;
  y: number;
}

function centro(nodo: unknown): Punto | null {
  if (!(nodo instanceof Element)) return null;
  const c = nodo.getBoundingClientRect();
  return c.width > 0 ? { x: c.left + c.width / 2, y: c.top + c.height / 2 } : null;
}

const limitar = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** Punto de la curva cuadrática del hilo (t de 0 a 1). */
const enHilo = (a: Punto, c: Punto, b: Punto, t: number): Punto => ({
  x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

function nodoSvg<K extends keyof SVGElementTagNameMap>(tag: K, atributos: Record<string, string | number>): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
  return n;
}

function corazon(): SVGSVGElement {
  const s = nodoSvg('svg', { viewBox: '0 0 40 36', class: 'muerdago-corazon', 'aria-hidden': 'true' });
  s.append(
    nodoSvg('path', { class: 'muerdago-corazon__cuerpo', d: 'M20 33C4 22 0 12 7 6C13 1 19 4 20 9C21 4 27 1 33 6C40 12 36 22 20 33Z' }),
    nodoSvg('path', { class: 'muerdago-corazon__brillo', d: 'M9 11Q10 7 14 7' }),
  );
  return s;
}

/** El muérdago de la cabecera, para el vuelo final. */
function dibujoMuerdago(): SVGSVGElement {
  const s = nodoSvg('svg', { viewBox: '0 0 34 30', class: 'colgado-muerdago' });
  const original = document.querySelector('.colgado-muerdago');
  if (original) for (const hijo of original.children) s.append(hijo.cloneNode(true));
  return s;
}

function apagar(nodo: Element): Promise<void> {
  if (typeof nodo.animate !== 'function') {
    nodo.remove();
    return Promise.resolve();
  }
  return nodo
    .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' })
    .finished.then(
      () => nodo.remove(),
      () => nodo.remove(),
    );
}

export async function guion(e: Escena, esc: Escenario, ctx: Contexto): Promise<void> {
  const s = cartaDe('muerdago')?.sorpresa;
  const vale = s?.tipo === 'muerdago' ? s.vale.titulo : '';
  const W = e.lienzo.clientWidth || innerWidth;
  const H = e.lienzo.clientHeight || innerHeight;

  // Pantalla ↔ mundo (plano z = 0, cámara recta a z = 7).
  const alto = Math.tan((esc.camara.fov * Math.PI) / 360) * esc.camara.position.z;
  const ancho = alto * esc.camara.aspect;
  const aMundo = (p: Punto): Vector3 => new Vector3((p.x / W) * 2 * ancho - ancho, alto - (p.y / H) * 2 * alto, 0);
  const aPantalla = (mundo: number): number => (mundo * H) / (2 * alto);

  // El hilo de la viñeta 10 a la 2 (sin viñetas, como en ?escena=, uno de mentiras).
  const a = centro(ctx.desde) ?? { x: W * 0.18, y: H * 0.3 };
  const b = centro(ctx.hasta) ?? { x: W * 0.82, y: H * 0.24 };
  const caida = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.15);
  const mitad = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  // El amarre (mitad de la curva) queda a la vista, con sitio debajo para el beso.
  const escalaRamito = Math.min(0.72, (ancho * 0.8) / 1.5);
  const largoRamito = aPantalla((0.35 + 0.18 + 1.15) * escalaRamito);
  const margenX = limitar(aPantalla(0.8 * escalaRamito) / W + 0.04, 0.12, 0.45);
  const amarre = {
    x: limitar(mitad.x, W * margenX, W * (1 - margenX)),
    y: limitar(mitad.y + caida / 2, H * 0.12, H * 0.78 - largoRamito - 60),
  };
  const control = { x: 2 * amarre.x - mitad.x, y: 2 * amarre.y - mitad.y };

  // El velo se abre: se ve la plana con su hilo.
  e.dialogo.classList.add('muerdago-escena');
  const lamina = nodoSvg('svg', { class: 'muerdago-hilo', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  lamina.append(
    nodoSvg('path', { class: 'navidad-hilo__hilo', d: `M${a.x} ${a.y}Q${control.x} ${control.y} ${b.x} ${b.y}` }),
    nodoSvg('circle', { class: 'navidad-hilo__nudo', cx: a.x, cy: a.y, r: 5 }),
    nodoSvg('circle', { class: 'navidad-hilo__nudo', cx: b.x, cy: b.y, r: 5 }),
  );
  e.capa.append(lamina);
  // El hilo de la plana queda debajo del nuestro (idéntico): se esconde para que no se vea doble.
  if (ctx.hilo instanceof SVGElement) ctx.hilo.style.visibility = 'hidden';

  const muerdago = crearMuerdago({ hilo: 0.35 });
  muerdago.colgante.position.copy(aMundo(amarre));
  muerdago.colgante.scale.setScalar(escalaRamito);
  muerdago.crecer(0);
  esc.escena.add(muerdago.colgante);
  esc.alCuadro((dt, t) => muerdago.mecer(dt, t));

  await e.esperar(450);
  // Brota: baja el hilito, el lazo, las hojas una por una y revientan las bayas.
  sonar('papel');
  let salidas = 0;
  await tramo(esc, e, 2100, (k) => {
    const n = muerdago.crecer(k);
    if (n > salidas) {
      salidas = n;
      sonar('clavija');
    }
  }, (k) => k);
  muerdago.empujar(0.8);
  await e.esperar(400);

  // Un corazón sale de cada viñeta y corren por el hilo.
  const uno = corazon();
  const otro = corazon();
  e.capa.append(uno, otro);
  const poner = (n: SVGSVGElement, p: Punto, escala: number, giro: number): void => {
    n.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${escala}) rotate(${giro}deg)`;
  };
  poner(uno, a, 0.001, 0);
  poner(otro, b, 0.001, 0);
  sonar('papel');
  await tramo(esc, e, 1700, (k) => {
    const brota = Math.min(1, k * 5);
    poner(uno, enHilo(a, control, b, 0.38 * k), brota, Math.sin(k * 18) * 10);
    poner(otro, enHilo(a, control, b, 1 - 0.38 * k), brota, -Math.sin(k * 18) * 10);
  }, suave);
  // Brincan del hilo y se encuentran debajo del muérdago.
  const beso = { x: amarre.x, y: amarre.y + largoRamito + 34 };
  const desdeUno = enHilo(a, control, b, 0.38);
  const desdeOtro = enHilo(a, control, b, 0.62);
  await tramo(esc, e, 650, (k) => {
    const salto = Math.sin(Math.PI * k) * 40;
    poner(uno, { x: desdeUno.x + (beso.x - 19 - desdeUno.x) * k, y: desdeUno.y + (beso.y - desdeUno.y) * k - salto }, 1, 14 * k);
    poner(otro, { x: desdeOtro.x + (beso.x + 19 - desdeOtro.x) * k, y: desdeOtro.y + (beso.y - desdeOtro.y) * k - salto }, 1, -14 * k);
  }, (k) => k * k * (3 - 2 * k));
  sonar('campana');
  void e.onomatopeya('¡MUAK!', { x: `${(limitar(beso.x, W * 0.3, W * 0.7) / W) * 100}%`, y: `${(Math.min(beso.y + 70, H * 0.86) / H) * 100}%`, giro: -8, tinta: 'rojo' });
  const muak = e.capa.lastElementChild;
  await tramo(esc, e, 700, (k) => {
    const late = 1 + Math.sin(Math.PI * Math.min(1, k * 2)) * 0.35;
    poner(uno, { x: beso.x - 19 + k * 6, y: beso.y }, late, 14);
    poner(otro, { x: beso.x + 19 - k * 6, y: beso.y }, late, -14);
  });
  await e.esperar(900);

  // Se apaga la luz: el muérdago sube al centro y entra el Colibrí.
  e.dialogo.classList.add('muerdago-escena--oscura');
  void Promise.all([lamina, uno, otro, muak].filter((n): n is Element => Boolean(n)).map(apagar));
  const colibri = crearColibri();
  // El vaso (con pitillo mide ~2.7) entre el muérdago y el título.
  const escalaVaso = Math.min(0.62, (alto * 0.85) / 2.7, (ancho * 0.9) / 1.3);
  const baseVaso = -alto * 0.4;
  colibri.grupo.scale.setScalar(escalaVaso);
  colibri.grupo.position.set(0, -alto - 3, 0);
  esc.escena.add(colibri.grupo);
  const desdeRamito = muerdago.colgante.position.clone();
  const arriba = new Vector3(0, alto * 0.98, 0);
  const escalaArriba = Math.min(0.8, (alto * 0.98 - (baseVaso + 2.75 * escalaVaso) - 0.1) / 1.7);
  await tramo(esc, e, 900, (k) => {
    muerdago.colgante.position.lerpVectors(desdeRamito, arriba, k);
    muerdago.colgante.scale.setScalar(escalaRamito + (escalaArriba - escalaRamito) * k);
  });
  sonar('rotativa');
  await tramo(esc, e, 1400, (k) => {
    colibri.grupo.position.y = -alto - 3 + (baseVaso + alto + 3) * k;
    colibri.vaso.rotation.y = -Math.PI * 4 * (1 - k) - 0.35;
  }, rebote);
  muerdago.empujar(0.5);

  // Su cupón, estampado encima.
  const cupon = document.createElement('div');
  cupon.className = 'muerdago-cupon';
  const rotuloCupon = document.createElement('p');
  rotuloCupon.className = 'muerdago-cupon__rotulo';
  rotuloCupon.textContent = 'Cupón';
  const tituloCupon = document.createElement('p');
  tituloCupon.className = 'muerdago-cupon__titulo';
  tituloCupon.textContent = vale;
  cupon.append(rotuloCupon, tituloCupon);
  if (vale) {
    e.capa.append(cupon);
    sonar('sello');
    if (!e.saltada() && !e.reducida && typeof cupon.animate === 'function') {
      await cupon
        .animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(1.7) rotate(-16deg)' }, { opacity: 1, transform: 'translate(-50%, -50%) rotate(-6deg)' }], {
          duration: 340,
          easing: 'cubic-bezier(0.2, 0.9, 0.1, 1)',
          fill: 'backwards',
        })
        .finished.catch(() => undefined);
    }
  }
  await e.esperar(500);
  await e.titulo('Bajo el muérdago', 'El beso te lo cobro en persona; el Colibrí, cuando quieras.');
  await e.esperar(2200);

  // El muérdago se va a colgar en la cabecera.
  document.documentElement.dataset.muerdago = 'si';
  void apagar(cupon);
  await tramo(esc, e, 450, (k) => muerdago.colgante.scale.setScalar(escalaArriba * (1 - k * 0.92)));
  await volarALaCabecera(e, '[data-colgado="muerdago"]', dibujoMuerdago());
  await e.esperar(300);
}
