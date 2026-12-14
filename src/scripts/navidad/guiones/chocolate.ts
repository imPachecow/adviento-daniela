/**
 * Cinemática del chocolate (llega justo después de perder un reto): la taza
 * entra humeando, la espuma se escribe letra por letra burlándose de ella,
 * «¡JA!», la cuchara revuelve y la espuma se reescribe con la verdad.
 * Los textos salen de su carta sellada; la cifra solo se ve en la carta.
 */
import { sonar } from '../../sonido';
import { cartaDe, rebote, tramo, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { corazon3d, crearChocolate } from '../objetos/chocolate';
import type { Escenario } from '../tres/escenario';

/** Quita una onomatopeya que ya dijo lo suyo. */
function apagar(nodo: Element | null): void {
  if (!nodo) return;
  if (typeof nodo.animate !== 'function') return void nodo.remove();
  void nodo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.then(() => nodo.remove(), () => nodo.remove());
}

export async function guion(e: Escena, esc: Escenario, _ctx: Contexto): Promise<void> {
  const s = cartaDe('chocolate')?.sorpresa;
  const espuma = s?.tipo === 'chocolate' ? s.espuma : '';
  const despues = s?.tipo === 'chocolate' ? s.despues : '';

  // Cámara desde arriba (para leer la espuma), más lejos si la pantalla es angosta.
  const lejos = Math.max(7.4, 1.75 / (Math.tan((esc.camara.fov * Math.PI) / 360) * esc.camara.aspect));
  esc.camara.position.set(0, lejos * 0.74, lejos * 0.67);
  esc.camara.lookAt(0, 0.15, 0);

  const ch = crearChocolate(espuma);
  ch.escribir(espuma, 0);
  ch.taza.rotation.y = -0.45;
  esc.escena.add(ch.grupo);
  const fuera = lejos * 0.6;
  ch.grupo.position.x = fuera;
  esc.alCuadro((dt, t) => ch.vapor(dt, t));

  await e.esperar(200);
  sonar('papel');
  // Entra deslizando por la mesa y se asienta.
  await tramo(esc, e, 1100, (k) => {
    ch.grupo.position.x = fuera * (1 - k);
    ch.grupo.rotation.z = Math.sin(Math.PI * Math.min(1, k)) * -0.12;
    ch.taza.rotation.y = -0.45 - (1 - k) * Math.PI;
  }, rebote);
  await e.esperar(500);

  // La espuma se escribe sola, letra por letra.
  let escritas = 0;
  await tramo(esc, e, Math.max(900, espuma.length * 85), (k) => {
    const n = Math.round(espuma.length * k);
    if (n !== escritas) {
      escritas = n;
      sonar('rascar');
    }
    ch.escribir(espuma, n);
  }, (k) => k);
  void e.onomatopeya('¡JA!', { x: '76%', y: '20%', giro: 10, tinta: 'rojo' });
  const ja = e.capa.lastElementChild;
  await e.esperar(1400);
  apagar(ja);

  // La cuchara revuelve y la espuma dice la verdad.
  const revuelta = tramo(esc, e, 3600, (k) => ch.revolver(k, espuma, despues), (k) => k);
  await e.esperar(650);
  sonar('rascar');
  void e.onomatopeya('¡CHAS, CHAS!', { x: '50%', y: '16%', giro: -6, tinta: 'amarillo', tam: 'clamp(2.2rem, 1.3rem + 5vw, 4.6rem)' });
  const chas = e.capa.lastElementChild;
  await e.esperar(1500);
  apagar(chas);
  await revuelta;
  ch.escribir(despues);
  sonar('acierto');

  // Corazones que suben con el vapor.
  const corazones = [-0.55, 0.05, 0.6].map((x, i) => {
    const c = corazon3d();
    c.scale.setScalar(0.001);
    c.position.set(x * 0.8, 1.2, -0.2 - i * 0.05);
    ch.grupo.add(c);
    return c;
  });
  void tramo(esc, e, 1800, (k) => {
    corazones.forEach((c, i) => {
      const q = Math.min(1, Math.max(0, k * 1.4 - i * 0.18));
      c.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, q * 1.15)) * 0.38 + q * 0.1));
      c.position.y = 1.2 + q * 1.3;
      // De cara a la cámara (que mira desde arriba) y girando sobre sí mismo.
      c.quaternion.copy(esc.camara.quaternion);
      c.rotateY(q * Math.PI * 2);
    });
  });
  await e.esperar(500);
  await e.titulo('Un chocolate caliente', 'Y otra cifra del código del día 24.');
  await e.esperar(2400);
}
