/**
 * Cinemática de la esfera: el arbolito del pie suelta una esfera que baja
 * colgada de su hilo entre la nieve, da la vuelta para enseñar la leyenda,
 * tintinea y vuela a colgarse en la cabecera.
 */
import { sonar } from '../../sonido';
import { nevada, rebote, tramo, volarALaCabecera, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearEsfera } from '../objetos/esfera';
import type { Escenario } from '../tres/escenario';

function dibujoEsfera(): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 30 34');
  s.setAttribute('class', 'colgado-esfera');
  s.innerHTML = document.querySelector('.colgado-esfera')?.innerHTML ?? '<circle cx="15" cy="21" r="11" fill="#e4372c" stroke="#141414" stroke-width="2"/>';
  return s;
}

export async function guion(e: Escena, esc: Escenario, _ctx: Contexto): Promise<void> {
  const nieve = nevada(esc.escena);
  const esfera = crearEsfera({ leyenda: 'Nuestra primera Navidad', anio: '2026', pintura: 'rojo' });
  esc.escena.add(esfera.colgante);
  esfera.colgante.position.y = 6;
  esfera.bola.rotation.y = -Math.PI * 2.6;
  esc.alCuadro((dt, t) => {
    nieve(dt);
    esfera.mecer(dt, t);
  });

  await e.esperar(250);
  sonar('papel');
  // Baja colgada del hilo y, al frenar, se mece.
  await tramo(esc, e, 1300, (k) => {
    esfera.colgante.position.y = 6 + (0.95 - 6) * k;
    esfera.bola.rotation.y = -Math.PI * 2.6 * (1 - k);
  }, rebote);
  esfera.empujar(0.9);
  sonar('campana');
  void e.onomatopeya('¡TILÍN!', { x: '74%', y: '24%', giro: 8, tinta: 'amarillo' });
  await e.esperar(500);
  await e.titulo('Nuestra primera Navidad', 'Encontraste el arbolito: esta bolita de Navidad es para nuestro árbol.');
  // Una vuelta lenta para enseñar el año de atrás y vuelve al frente.
  await tramo(esc, e, 2600, (k) => (esfera.bola.rotation.y = Math.PI * 2 * k), (k) => k * k * (3 - 2 * k));
  await e.esperar(900);
  document.documentElement.dataset.esfera = 'si';
  await tramo(esc, e, 450, (k) => esfera.colgante.scale.setScalar(1 - k * 0.92));
  await volarALaCabecera(e, '[data-colgado="esfera"]', dibujoEsfera());
  await e.esperar(300);
}
