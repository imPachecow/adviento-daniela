/**
 * Guardia de los acertijos: mientras una carta con acertijo (pista o
 * críptico) está abierta, no se puede seleccionar, copiar, cortar, pegar,
 * arrastrar ni abrir el menú contextual; y si se sale de la página, pierde el
 * foco, intenta una captura con el teclado o imprime, el acertijo se tapa.
 * Usa la misma guardia que los retos (src/lib/guardia.ts).
 *
 * Límite: en el iPhone una captura con los botones no la ve ninguna página web.
 */
import { activarGuardia, quitarVelo, type Guardia } from '../lib/guardia';
import { sonar } from './sonido';

export interface VigilanciaAcertijo {
  desactivar(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, texto = ''): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag);
  nodo.className = clase;
  if (texto) nodo.textContent = texto;
  return nodo;
}

export function vigilarAcertijo(zona: HTMLElement): VigilanciaAcertijo {
  const tapa = el('div', 'acertijo-tapado');
  tapa.setAttribute('role', 'alert');
  tapa.hidden = true;
  const volver = el('button', 'boton boton--cartela', 'Volver a mirarlo');
  volver.type = 'button';
  // El aviso va pegado a la vista: el acertijo es largo y puede tocar taparlo con el críptico en pantalla.
  const aviso = el('div', 'acertijo-tapado__aviso');
  aviso.append(
    el('p', 'acertijo-tapado__titulo', '¡Tapado!'),
    el('p', 'acertijo-tapado__texto', 'Saliste de la página y el acertijo se tapó. Aquí solo se lee mientras te quedas.'),
    volver,
  );
  tapa.append(aviso);
  zona.after(tapa);

  let guardia: Guardia | null = null;
  const armar = (): void => {
    guardia = activarGuardia({
      contenedor: zona,
      graciaMs: 600,
      alInfringir: () => {
        tapa.hidden = false;
        sonar('fallo');
      },
    });
  };
  volver.addEventListener('click', () => {
    quitarVelo(zona);
    tapa.hidden = true;
    armar();
  });
  armar();

  return {
    desactivar() {
      guardia?.desactivar();
      guardia = null;
      quitarVelo(zona);
      tapa.remove();
    },
  };
}
