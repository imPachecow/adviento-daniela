/**
 * Cinemática de la media: al jalar la mancheta, la media cae colgada de su
 * hilo, rebota y se mece («¡FLOP!»), se menea como si algo se moviera
 * adentro y asoman, una por una, las puntas de las tres cosas.
 */
import { sonar } from '../../sonido';
import { cartaDe, nevada, rebote, tramo, type Contexto } from '../cinematicas';
import type { Escena } from '../escena';
import { crearMedia } from '../objetos/media';
import type { Escenario } from '../tres/escenario';

export async function guion(e: Escena, esc: Escenario, _ctx: Contexto): Promise<void> {
  const s = cartaDe('media')?.sorpresa;
  const m = crearMedia({ boleto: s?.tipo === 'media' ? s.vale.titulo : '' });

  // Que quepa a lo ancho (en el celular la pantalla es angosta) y quede centrada.
  const alto = Math.tan((esc.camara.fov * Math.PI) / 360) * esc.camara.position.z;
  const ancho = alto * esc.camara.aspect;
  // La media mide unas 2.15 unidades de ancho con el puño y el contorno; que ocupe ~70%.
  const escala = Math.min(0.9, (ancho * 1.4) / 2.15);
  m.colgante.scale.setScalar(escala);
  m.colgante.position.x = -0.8 * escala;
  const destino = 0.32 + 1.3 * escala;
  m.colgante.position.y = alto + 3;
  for (let i = 0; i < 3; i++) m.asomar(i, 0);

  const nieve = nevada(esc.escena);
  esc.escena.add(m.colgante);
  esc.alCuadro((dt, t) => {
    nieve(dt);
    m.mecer(dt, t);
  });

  await e.esperar(250);
  sonar('papel');
  // Cae del hilo y rebota.
  const desde = m.colgante.position.y;
  await tramo(esc, e, 1150, (k) => (m.colgante.position.y = desde + (destino - desde) * k), rebote);
  m.empujar(1.1);
  sonar('retumbo');
  void e.onomatopeya('¡FLOP!', { x: '72%', y: '24%', giro: 9, tinta: 'rojo' });
  await e.esperar(800);

  // Algo se mueve adentro…
  sonar('clavija');
  await tramo(esc, e, 1000, (k) => m.menear(k), (k) => k);
  // …y asoman las tres puntas.
  for (let i = 0; i < 3; i++) {
    sonar('clavija');
    await tramo(esc, e, 340, (k) => m.asomar(i, k), rebote);
    await e.esperar(140);
  }
  await e.esperar(300);
  await e.titulo('La media de Navidad', 'Adentro hay tres cosas para ti.');
  // Una vuelta lenta, para verla por todos lados.
  await tramo(esc, e, 2600, (k) => (m.media.rotation.y = Math.PI * 2 * k), (k) => k * k * (3 - 2 * k));
  await e.esperar(900);
}
