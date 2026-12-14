/**
 * Cinemática del trineo: de noche, el trineo sale de donde ella lo tocó y
 * cruza el cielo dejando chispas; a mitad de camino se le cae un regalo, que
 * da vueltas en el aire, cae en la nieve con un «¡PUM!» y una nubecita, y la
 * cámara se le acerca.
 */
import { Mesh, MeshBasicMaterial, Shape, ShapeGeometry, SphereGeometry, Vector3, type Object3D } from 'three';
import { sonar } from '../../sonido';
import { nevada, tramo, vaiven, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearTrineo } from '../objetos/trineo';
import type { Escenario } from '../tres/escenario';
import { entintar, plancha, TINTAS } from '../tres/tinta';

/** Chispas de estrella que deja el trineo (amarillo y papel; viven menos de un segundo). */
function chispas(escena: Object3D, tam: number): { soltar(p: Vector3): void; mover(dt: number): void } {
  const forma = new Shape();
  for (let i = 0; i <= 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 ? 0.32 : 1;
    if (i) forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new ShapeGeometry(forma);
  const tintas = [new MeshBasicMaterial({ color: TINTAS.amarillo }), new MeshBasicMaterial({ color: TINTAS.papelClaro })];
  const fondo = new MeshBasicMaterial({ color: TINTAS.tinta });
  const pool = Array.from({ length: 34 }, (_, i) => {
    const m = new Mesh(geo, tintas[i % 2]!);
    // Contorno de tinta: la misma estrella, un poco más grande, detrás.
    const borde = new Mesh(geo, fondo);
    borde.scale.setScalar(1.45);
    borde.position.z = -0.01;
    m.add(borde);
    m.visible = false;
    escena.add(m);
    return { m, vida: 0, vy: 0 };
  });
  let siguiente = 0;
  return {
    soltar(p) {
      const c = pool[siguiente++ % pool.length]!;
      c.m.position.copy(p).add(new Vector3((Math.random() - 0.5) * tam, (Math.random() - 0.5) * tam, 0.05));
      c.m.rotation.z = Math.random() * Math.PI;
      c.vida = 1;
      c.vy = -0.2 - Math.random() * 0.25;
      c.m.scale.setScalar(tam * 0.55);
      c.m.visible = true;
    },
    mover(dt) {
      for (const c of pool) {
        if (c.vida <= 0) continue;
        c.vida -= dt / 0.85;
        c.m.visible = c.vida > 0;
        c.m.position.y += c.vy * dt * tam * 4;
        c.m.rotation.z += dt * 2.5;
        c.m.scale.setScalar(tam * 0.55 * Math.max(0, c.vida) * (0.75 + 0.25 * Math.sin(c.vida * 20)));
      }
    },
  };
}

export async function guion(e: Escena, esc: Escenario, ctx: Contexto): Promise<void> {
  const camara = esc.camara;
  const alto = 2 * camara.position.z * Math.tan((camara.fov * Math.PI) / 360);
  const ancho = alto * camara.aspect;
  // En el celular el cielo es una tajada angosta: todo se achica con el ancho.
  const f = Math.min(1, ancho / 2.6);
  const piso = -alto * 0.19;

  // Abajo queda la nieve (papel): el título se entinta en negro, como sobre la plana.
  e.dialogo.classList.add('trineo-escena');
  const nieve = nevada(esc.escena);
  // Loma de nieve, otra loma atrás y la luna.
  const loma = new Mesh(new SphereGeometry(1, 56, 24), plancha('papelClaro', { trama: 6 }));
  loma.scale.set(Math.max(6, ancho * 1.3), 1.4, 1.6);
  loma.position.set(0, piso - 1.4, -0.4);
  entintar(loma, 0.9, false, TINTAS.tinta, null);
  // Otra loma atrás, más alta y en papel, para que el paisaje tenga fondo.
  const fondo = new Mesh(new SphereGeometry(1, 48, 20), plancha('papel', { trama: 6 }));
  fondo.scale.set(Math.max(5, ancho * 0.9), 1.2, 1);
  fondo.position.set(ancho * 0.35, piso - 0.95, -3.2);
  entintar(fondo, 0.9, false, TINTAS.tinta, null);
  const luna = new Mesh(new SphereGeometry(0.34 * Math.max(0.6, f), 24, 16), plancha('amarillo', { brillo: true }));
  luna.position.set(-ancho * 0.42, alto * 0.5, -3);
  entintar(luna, 0.9);
  esc.escena.add(loma, fondo, luna);

  // El trineo, desde donde ella lo tocó (o desde fuera, a la izquierda).
  const trineo = crearTrineo();
  const regalo = trineo.regalo;
  const tamTrineo = 0.62 * f;
  const boton = ctx.trineo instanceof HTMLElement ? ctx.trineo.getBoundingClientRect() : null;
  const inicio = boton && boton.width > 0
    ? new Vector3((((boton.left + boton.width / 2) / innerWidth) * 2 - 1) * (ancho / 2), -(((boton.top + boton.height / 2) / innerHeight) * 2 - 1) * (alto / 2), 0)
    : new Vector3(-ancho / 2 - 1.2 * f, alto * 0.12, 0);
  const tamInicio = boton && boton.width > 0 ? Math.max(0.05, (boton.height / innerHeight) * alto) : tamTrineo;
  const sentido = inicio.x > ancho * 0.25 ? -1 : 1;
  const cima = new Vector3(0, alto * 0.42, 0);
  const fin = new Vector3(sentido * (ancho / 2 + 1.6 * f), alto * 0.2, 0);
  trineo.grupo.rotation.set(0.22, sentido > 0 ? 0.38 : Math.PI - 0.38, 0);
  esc.escena.add(trineo.grupo);
  const estela = chispas(esc.escena, 0.22 * f);

  const punto = new Vector3();
  const tangente = new Vector3();
  const cola = new Vector3();
  let volando = true;
  let reloj = 0;
  function volar(u: number): void {
    const v = 1 - u;
    punto.set(0, 0, 0).addScaledVector(inicio, v * v).addScaledVector(cima, 2 * v * u).addScaledVector(fin, u * u);
    tangente.subVectors(cima, inicio).multiplyScalar(2 * v).addScaledVector(new Vector3().subVectors(fin, cima), 2 * u);
    trineo.grupo.position.copy(punto);
    trineo.grupo.rotation.z = Math.max(-0.5, Math.min(0.5, Math.atan2(tangente.y, Math.abs(tangente.x)))) + Math.sin(reloj * 9) * 0.04;
    // Crece de lo que medía el botón a su tamaño en el cielo.
    trineo.grupo.scale.setScalar(tamInicio + (tamTrineo - tamInicio) * Math.min(1, u / 0.3));
  }
  volar(0);

  let chispaCada = 0;
  esc.alCuadro((dt) => {
    reloj += dt;
    nieve(dt);
    estela.mover(dt);
    if (!volando || e.reducida) return;
    chispaCada -= dt;
    if (chispaCada <= 0) {
      chispaCada = 0.035;
      trineo.grupo.localToWorld(cola.copy(trineo.cola));
      estela.soltar(cola);
    }
  });

  await e.esperar(250);
  sonar('campana');
  // Primera mitad del vuelo.
  await tramo(esc, e, 1500, (k) => volar(k * 0.5), (k) => k);

  // Se le cae el regalo.
  sonar('papel');
  esc.escena.attach(regalo.grupo);
  const desde = regalo.grupo.position.clone();
  const giroDesde = regalo.grupo.rotation.clone();
  const escalaDesde = regalo.grupo.scale.x;
  const tamRegalo = 0.6 * f;
  const llegada = new Vector3(0, piso - 0.04, 0.3);
  void tramo(esc, e, 1500, (k) => volar(0.5 + k * 0.5), (k) => k).then(() => {
    volando = false;
    trineo.grupo.visible = false;
  });
  await tramo(
    esc,
    e,
    1100,
    (k) => {
      regalo.grupo.position.set(desde.x + (llegada.x - desde.x) * k, desde.y + (llegada.y - desde.y) * k * k, desde.z + (llegada.z - desde.z) * k);
      regalo.grupo.rotation.set(giroDesde.x + (Math.PI * 2 - giroDesde.x) * k, giroDesde.y + (-0.55 - giroDesde.y) * k, giroDesde.z + (-Math.PI * 2 - giroDesde.z) * k);
      regalo.grupo.scale.setScalar(escalaDesde + (tamRegalo - escalaDesde) * k);
    },
    (k) => k,
  );
  regalo.grupo.rotation.set(0, -0.55, 0);
  regalo.sombra.visible = true;

  // ¡PUM! en la nieve: se aplasta, salta un poquito y levanta una nubecita.
  sonar('retumbo');
  const enPantalla = llegada.clone().project(camara);
  const xPum = Math.min(82, Math.max(18, ((enPantalla.x + 1) / 2) * 100 + 16));
  const yPum = Math.min(70, Math.max(16, ((1 - enPantalla.y) / 2) * 100 - 16));
  void e.onomatopeya('¡PUM!', { x: `${xPum}%`, y: `${yPum}%`, giro: -9, tinta: 'amarillo' });
  const bolas = Array.from({ length: 10 }, (_, i) => {
    const b = new Mesh(new SphereGeometry(1, 12, 8), plancha('papelClaro'));
    entintar(b, 0.6, false, TINTAS.tinta, null);
    b.userData.angulo = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
    b.userData.tam = (0.07 + Math.random() * 0.06) * f;
    esc.escena.add(b);
    return b;
  });
  const nube = tramo(esc, e, 750, (k) => {
    for (const b of bolas) {
      const a = b.userData.angulo as number;
      const r = tamRegalo * (0.55 + k * 0.75);
      b.position.set(llegada.x + Math.cos(a) * r, llegada.y + Math.sin(k * Math.PI) * 0.16 * f + 0.03, llegada.z + Math.sin(a) * r * 0.5);
      b.scale.setScalar((b.userData.tam as number) * (1 - k));
    }
  });
  await tramo(esc, e, 140, (k) => regalo.grupo.scale.set(tamRegalo * (1 + 0.14 * k), tamRegalo * (1 - 0.24 * k), tamRegalo * (1 + 0.14 * k)));
  await tramo(esc, e, 460, (k) => {
    const s = Math.sin(k * Math.PI);
    regalo.grupo.position.y = llegada.y + s * 0.2 * f;
    regalo.grupo.scale.set(tamRegalo * (1 + 0.14 * (1 - k)), tamRegalo * (0.76 + 0.24 * k + s * 0.06), tamRegalo * (1 + 0.14 * (1 - k)));
  });
  regalo.grupo.scale.setScalar(tamRegalo);
  await nube;
  for (const b of bolas) b.visible = false;

  // El «¡PUM!» se despinta antes del acercamiento.
  const pum = e.capa.querySelector<HTMLElement>('.navidad-escena__onomatopeya');
  if (pum && !e.saltada() && !e.reducida) void pum.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.then(() => pum.remove(), () => pum.remove());
  else pum?.remove();

  // La cámara se acerca al regalo (que gira despacio) y deja abajo lugar para el título.
  // Que quepa de alto (40 % del cuadro) y de ancho (70 %): en el celular manda el ancho.
  const altoRegalo = 1.15 * tamRegalo;
  const vista = 2 * Math.tan((camara.fov * Math.PI) / 360);
  const distancia = Math.max(altoRegalo / 0.4 / vista, (1.75 * tamRegalo) / 0.7 / (vista * camara.aspect));
  const mira = new Vector3(0, llegada.y + altoRegalo * 0.5 - distancia * 0.035, llegada.z);
  const camDesde = camara.position.clone();
  const camHasta = new Vector3(0, mira.y + distancia * 0.22, llegada.z + distancia);
  const miraDesde = new Vector3(0, 0, 0);
  const mirando = new Vector3();
  esc.alCuadro((dt) => (regalo.grupo.rotation.y += dt * 0.35));
  await tramo(
    esc,
    e,
    1500,
    (k) => {
      camara.position.lerpVectors(camDesde, camHasta, k);
      camara.lookAt(mirando.lerpVectors(miraDesde, mira, k));
    },
    vaiven,
  );
  await e.titulo('¡Se le cayó al trineo!', 'Es para ti: ábrelo.');
  await e.esperar(1900);
}
