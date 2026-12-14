/**
 * Cinemática de la bola de nieve: la nieve que cayó en la viñeta 18 sube en
 * remolino, llena la pantalla y se aprieta hasta volverse una bola de nieve.
 * La bola se sacude, la cámara le da la vuelta mientras la nieve de adentro se
 * asienta y, de frente, se estampa el grabado.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, Points, TubeGeometry, Vector3 } from 'three';
import { sonar } from '../../sonido';
import { cartaDe, nevada, rebote, tramo, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearBolaNieve, materialCopos } from '../objetos/bola-nieve';
import type { Escenario } from '../tres/escenario';
import { TINTAS } from '../tres/tinta';

/** Medio ancho y medio alto de la bola (con su pie). */
const ANCHO = 1.32;
const ALTO = 1.4;

/** Copos en cuatro brazos de espiral, de cara a la cámara; `escala` abre o cierra el remolino. */
function crearRemolino(cuantos: number, tam: number) {
  const pos = new Float32Array(cuantos * 3);
  const radio = Float32Array.from({ length: cuantos }, () => 0.08 + Math.random() ** 0.7 * 0.95);
  const ang = Float32Array.from({ length: cuantos }, (_, i) => ((i % 4) * Math.PI) / 2 + radio[i]! * 2.4 + (Math.random() - 0.5) * 0.18);
  const hondo = Float32Array.from({ length: cuantos }, () => (Math.random() - 0.5) * 0.8);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const puntos = new Points(geo, materialCopos(tam));
  puntos.frustumCulled = false;
  return {
    puntos,
    paso(dt: number, centro: Vector3, escala: number, prisa: number, derecha: Vector3, arriba: Vector3, atras: Vector3) {
      for (let i = 0; i < cuantos; i++) {
        // Lo de adentro gira un poco más rápido: los brazos se enroscan despacio.
        ang[i] = ang[i]! - dt * prisa * (0.9 + 0.25 / (0.3 + radio[i]!));
        const x = Math.cos(ang[i]!) * radio[i]! * escala;
        const y = Math.sin(ang[i]!) * radio[i]! * escala;
        const z = hondo[i]! * escala;
        pos[i * 3] = centro.x + derecha.x * x + arriba.x * y + atras.x * z;
        pos[i * 3 + 1] = centro.y + derecha.y * x + arriba.y * y + atras.y * z;
        pos[i * 3 + 2] = centro.z + derecha.z * x + arriba.z * y + atras.z * z;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
}

/** Líneas de movimiento de historieta: cuatro arcos que siguen a los brazos del remolino. */
function crearRayas(): Group {
  const g = new Group();
  const tinta = new MeshBasicMaterial({ color: TINTAS.papelClaro });
  for (let brazo = 0; brazo < 4; brazo++) {
    const puntos: Vector3[] = [];
    for (let r = 0.35; r <= 1.08; r += 0.06) {
      const a = (brazo * Math.PI) / 2 + r * 2.4 + 0.32;
      puntos.push(new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(puntos), 24, 0.011, 4), tinta));
  }
  return g;
}

/** Las onomatopeyas que ya sonaron se despintan, para que la nueva no se les encime. */
export function despintar(e: Escena): void {
  for (const n of e.capa.querySelectorAll<HTMLElement>('.navidad-escena__onomatopeya')) {
    if (e.reducida || e.saltada() || typeof n.animate !== 'function') n.remove();
    else void n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).finished.then(
        () => n.remove(),
        () => n.remove(),
      );
  }
}

export async function guion(e: Escena, esc: Escenario, ctx: Contexto): Promise<void> {
  const sorpresa = cartaDe('bola-nieve')?.sorpresa;
  const grabado = sorpresa?.tipo === 'bola-nieve' ? sorpresa.grabado : '';
  const nieve = nevada(esc.escena, 320, 18, 12);
  const bola = crearBolaNieve({ grabado, grosor: Math.min(1, esc.camara.aspect * 1.45) });
  bola.estampar(false);
  bola.grupo.position.y = -0.63;
  bola.grupo.scale.setScalar(0.001);
  bola.grupo.visible = false;
  esc.escena.add(bola.grupo);
  const remolinos = e.reducida ? [] : [crearRemolino(320, 0.13), crearRemolino(150, 0.24)];
  for (const r of remolinos) esc.escena.add(r.puntos);
  const rayas = crearRayas();
  rayas.visible = !e.reducida;
  esc.escena.add(rayas);

  // La cámara: encuadra la bola en cualquier pantalla (en el celular, por el ancho) y deja sitio al título.
  const camara = esc.camara;
  let vuelta = 0.85;
  const tan = (): number => Math.tan((camara.fov * Math.PI) / 360);
  const distancia = (): number => Math.max(ALTO / (tan() * 0.6), ANCHO / (tan() * camara.aspect * 0.86));
  const encuadrar = (): void => {
    const d = distancia();
    const mira = -d * tan() * 0.17;
    camara.position.set(Math.sin(vuelta) * d, mira + d * 0.17, Math.cos(vuelta) * d);
    camara.lookAt(0, mira, 0);
  };
  encuadrar();
  camara.updateMatrixWorld();

  // El remolino arranca donde estaba la viñeta 18 (si se ve), si no, en el centro.
  const centro = new Vector3();
  const inicio = new Vector3(0, 0, 0);
  if (ctx.vineta instanceof HTMLElement) {
    const caja = ctx.vineta.getBoundingClientRect();
    if (caja.width) {
      const ndc = new Vector3(((caja.left + caja.width / 2) / innerWidth) * 2 - 1, 1 - ((caja.top + caja.height / 2) / innerHeight) * 2, 0.5).unproject(camara);
      inicio.copy(camara.position).add(ndc.sub(camara.position).normalize().multiplyScalar(distancia()));
    }
  }
  centro.copy(inicio);
  const lleno = Math.max(distancia() * tan() * Math.max(1, camara.aspect), ALTO) * 1.15;
  let escala = 0.15;
  let prisa = 1;
  let remolinando = true;
  let giroRayas = 0;
  const derecha = new Vector3();
  const arriba = new Vector3();
  const atras = new Vector3();

  esc.alCuadro((dt) => {
    nieve(dt);
    encuadrar();
    if (remolinando) {
      camara.matrixWorld.extractBasis(derecha, arriba, atras);
      for (const r of remolinos) r.paso(dt, centro, escala, prisa, derecha, arriba, atras);
      rayas.position.copy(centro);
      rayas.quaternion.copy(camara.quaternion);
      rayas.scale.setScalar(escala);
      giroRayas -= dt * prisa * 1.15;
      rayas.rotateZ(giroRayas);
    }
    bola.paso(dt);
  });

  await e.esperar(150);
  sonar('papel');
  void e.onomatopeya('¡FIUUU!', { x: '30%', y: '18%', giro: -8, tinta: 'cian' });
  // Sube y se abre hasta llenar la pantalla.
  await tramo(esc, e, 900, (k) => {
    centro.lerpVectors(inicio, new Vector3(0, 0, 0), k);
    escala = 0.15 + (lleno - 0.15) * k;
    prisa = 1 + k;
  });
  // Se aprieta y, en el centro, aparece la bola.
  await Promise.all([
    tramo(esc, e, 1300, (k) => {
      escala = lleno + (0.85 - lleno) * k;
      prisa = 2 + k * 1.5;
    }),
    (async () => {
      await e.esperar(500);
      sonar('misterio');
      await tramo(esc, e, 950, (k) => {
        // Chiquita, su contorno de tinta sería solo una mancha: aparece ya con cuerpo.
        bola.grupo.visible = k > 0.08;
        bola.grupo.scale.setScalar(Math.max(0.001, k));
        bola.grupo.rotation.y = -Math.PI * 2 * (1 - k);
      }, rebote);
    })(),
  ]);
  remolinando = false;
  for (const r of remolinos) r.puntos.visible = false;
  rayas.visible = false;
  bola.grupo.rotation.y = 0;
  // La nieve del remolino queda adentro: se sacude.
  if (!e.reducida) bola.agitar(1.1, true);
  if (!e.saltada()) for (const ms of [0, 130, 260]) setTimeout(() => sonar('rascar'), ms);
  despintar(e);
  void e.onomatopeya('¡CHAC-CHAC!', { x: '54%', y: '17%', giro: 7, tinta: 'amarillo', tam: 'clamp(2.2rem, 1.2rem + 5vw, 4.6rem)' });
  await e.esperar(700);
  // Vuelta lenta de la cámara hasta quedar de frente, mientras se asienta la nieve.
  await tramo(esc, e, 2600, (k) => (vuelta = 0.85 * (1 - k)), (k) => k * k * (3 - 2 * k));
  despintar(e);
  bola.estampar(true);
  sonar('sello');
  await tramo(esc, e, 320, (k) => bola.grupo.scale.setScalar(1.07 - 0.07 * k));
  await e.esperar(350);
  await e.titulo('Una bola de nieve', 'Aquí adentro nieva cuando tú quieras.');
  await e.esperar(1900);
}
