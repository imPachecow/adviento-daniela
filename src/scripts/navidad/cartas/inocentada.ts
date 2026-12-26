/**
 * La inocentada del 28, por fases (estadoSorpresa(dia).fase, que solo crece):
 * 0 la broma del boleto premiado → 1 el reto: ganarle a la ruleta `rondas`
 * veces seguidas (la serie la juega plana.ts y reabre la carta en la fase 2) →
 * 2 el cupón de mentiras, igualito a los de la casa, que se quema con el palo
 * santo → 3 el premio de verdad: rasca y gana y su cupón canjeable.
 * Al reabrir la carta se retoma donde iba; una broma sin terminar empieza otra vez.
 * Todo el texto del autor entra con textContent.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import { crearBroma, estallido } from '../inocentada/broma';
import { cuandoSeVea, guion, siCortado } from '../inocentada/guion';
import { quemar } from '../inocentada/humo';
import { acciones, boton, el, rotulo, type De, type Piezas } from './comun';

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const VECES = ['', 'una vez', 'dos veces seguidas', 'tres veces seguidas', 'cuatro veces seguidas', 'cinco veces seguidas', 'seis veces seguidas', 'siete veces seguidas', 'ocho veces seguidas', 'nueve veces seguidas'];
const FRASE = ['¡INOCENTE…', 'OTRA VEZ!'];

function leerFase(dia: number): number {
  const e = estadoSorpresa(dia);
  // Si ya rascó o canjeó el premio, ya pasó por todo (aunque un respaldo viejo no traiga la fase).
  if (e.rascado || e.canjeado) return 3;
  return Math.min(3, e.fase ?? 0);
}

function subirFase(dia: number, n: number): void {
  marcarSorpresa(dia, { fase: Math.max(estadoSorpresa(dia).fase ?? 0, n) });
}

/** Aparece estampando (o fundido, con movimiento reducido). */
function estampar(nodo: HTMLElement): void {
  if (typeof nodo.animate !== 'function') return;
  const cuadros = movimientoReducido() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(8px) scale(0.98)' }, { opacity: 1, transform: 'none' }];
  nodo.animate(cuadros, { duration: 420, easing: SALIDA });
}

const verSuave = (nodo: Element, block: ScrollLogicalPosition = 'nearest'): void =>
  nodo.scrollIntoView({ block, behavior: movimientoReducido() ? 'auto' : 'smooth' });

export function pintar(s: De<'inocentada'>, dia: number, piezas: Piezas): HTMLElement[] {
  const raiz = el('div', 'inocentada');
  const anuncio = el('p', 'solo-lector');
  anuncio.setAttribute('aria-live', 'polite');
  const avisar = (texto: string): void => void (anuncio.textContent = texto);
  const g = guion(raiz);

  // La escena del boleto va arriba; en las fases 2 y 3 solo aparece al pedir la broma otra vez.
  const marco = el('div', 'inocentada-marco');
  const otraVez = boton('Ver la broma otra vez', 'boton boton--cartela boton--chico inocentada-otra-vez');
  otraVez.addEventListener('click', () => {
    otraVez.disabled = true;
    const broma = crearBroma(s, false);
    marco.replaceChildren(broma.nodo);
    marco.hidden = false;
    verSuave(broma.nodo, 'center');
    void cuandoSeVea(broma.nodo)
      .then(() => broma.jugar(g, movimientoReducido(), () => undefined))
      .then(() => (otraVez.disabled = false), siCortado);
  });

  function bloqueReto(): HTMLElement {
    const jugar = estallido('¡Jugar la ruleta!', 'inocentada-jugar');
    jugar.addEventListener('click', () =>
      document.dispatchEvent(
        new CustomEvent('jugar-ruleta-sorpresa', {
          detail: { dia, rondas: s.rondas, fase: 2, titulo: 'Un cupón de verdad', premio: 'y ganas tu cupón de verdad' },
        }),
      ),
    );
    const veces = VECES[s.rondas] ?? `${s.rondas} veces seguidas`;
    return el(
      'div',
      'inocentada-reto',
      el('p', 'inocentada-texto', `Bueno, bueno… ahora sí: un cupón de verdad. Pero para que sea justo, gánale a la ruleta ${veces}.`),
      acciones(jugar),
    );
  }

  /** El premio de verdad: rasca y gana y, ya rascado, el cupón canjeable de siempre. */
  function bloquePremio(): HTMLElement {
    const ahora = el('p', 'inocentada-ahora', 'Ahora sí, de verdad de verdad:');
    ahora.tabIndex = -1;
    const rasca = piezas.rasca(s.picnic.titulo);
    const canjeable = el('div', 'inocentada-canjeable', ...piezas.vale(s.picnic));
    const capa = rasca.map((n) => n.querySelector<HTMLElement>('.rasca__capa')).find(Boolean);
    // El rasca esconde su capa al destaparse (rascando o con «Destapar»).
    const rascado = (): boolean => !capa || capa.hidden === true;
    canjeable.hidden = !rascado();
    if (capa && !rascado()) {
      const mira = new MutationObserver(() => {
        if (!rascado()) return;
        mira.disconnect();
        canjeable.hidden = false;
        estampar(canjeable);
        sonar('acierto');
        avisar(`Tu cupón: ${s.picnic.titulo}. Canjéalo cuando quieras.`);
        verSuave(canjeable);
      });
      mira.observe(capa, { attributes: true, attributeFilter: ['hidden'] });
    }
    return el('div', 'inocentada-premio', ahora, ...rasca, canjeable);
  }

  function faseBroma(): void {
    const titulo = rotulo('¡Felicitaciones!');
    const broma = crearBroma(s, false);
    marco.replaceChildren(broma.nodo);
    raiz.replaceChildren(titulo, marco, anuncio);
    void cuandoSeVea(broma.nodo)
      .then(() =>
        broma.jugar(g, movimientoReducido(), () => {
          subirFase(dia, 1);
          titulo.textContent = '¡Inocente!';
          avisar(`${s.revelacion} Hoy es 28 de diciembre, Día de los Inocentes.`);
        }),
      )
      .then(() => {
        const reto = bloqueReto();
        anuncio.before(reto, otraVez);
        estampar(reto);
        reto.querySelector('button')?.focus({ preventScroll: true });
        verSuave(reto);
      })
      .catch(siCortado);
  }

  function faseReto(): void {
    marco.replaceChildren(crearBroma(s, true).nodo);
    raiz.replaceChildren(rotulo('¡Inocente!'), marco, bloqueReto(), otraVez, anuncio);
  }

  function faseCupon(): void {
    const reducido = movimientoReducido();
    marco.hidden = true;
    const premio = bloquePremio();
    premio.inert = true;
    premio.style.visibility = 'hidden';

    // El cupón de mentiras: igualito a los de la casa (rótulo, recorte y «Canjear» en dos toques).
    const autentico = el('p', 'inocentada-vale__autentico', '¡Auténtico!');
    const recorte = el('div', 'inocentada-vale', el('p', 'inocentada-vale__rotulo', 'Cupón'), el('h3', 'inocentada-vale__titulo', s.incienso.titulo));
    if (s.incienso.detalle) recorte.append(el('p', 'inocentada-vale__detalle', s.incienso.detalle));
    recorte.append(autentico);
    const canjear = boton('Canjear');
    const pie = acciones(canjear);
    const falso = el('div', 'inocentada-falso', rotulo('Recórtalo y canjéalo'), recorte, pie);
    const mesa = el('div', 'inocentada-mesa', premio, falso);
    const entrada = el('p', 'inocentada-texto', '¡Le ganaste a la ruleta! Como te lo prometí, aquí está tu cupón de verdad:');
    raiz.replaceChildren(marco, entrada, mesa, otraVez, anuncio);

    // Presentación de premio: el cupón sale de la imprenta a golpes y le cae el sello.
    if (!reducido) {
      recorte.classList.add('inocentada-vale--espera');
      autentico.hidden = true;
      pie.style.visibility = 'hidden';
      void cuandoSeVea(recorte)
        .then(async () => {
          recorte.classList.remove('inocentada-vale--espera');
          void (async () => {
            for (let i = 0; i < 6; i++, await g.esperar(160)) sonar('rotativa');
          })().catch(siCortado);
          await g.animar(
            recorte,
            [
              { transform: 'translateY(-100%)', clipPath: 'inset(100% -20px -20px -20px)' },
              { transform: 'translateY(0)', clipPath: 'inset(-20px -20px -20px -20px)' },
            ],
            { duration: 960, easing: 'steps(6, end)' },
          );
          await g.esperar(200);
          autentico.hidden = false;
          await g.animar(
            autentico,
            [
              { opacity: 0, transform: 'rotate(14deg) scale(1.8)' },
              { opacity: 1, transform: 'rotate(11deg) scale(1)' },
            ],
            { duration: 240, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
          );
          sonar('sello');
          pie.style.removeProperty('visibility');
          estampar(pie);
        })
        .catch(siCortado);
    }

    // «Canjear» pide confirmación como los de verdad; al confirmar, arranca la segunda broma.
    let confirma = false;
    let vuelve: ReturnType<typeof setTimeout> | undefined;
    canjear.addEventListener('click', () => {
      if (!confirma) {
        confirma = true;
        canjear.textContent = '¿Seguro? Toca otra vez';
        vuelve = setTimeout(() => {
          confirma = false;
          canjear.textContent = 'Canjear';
        }, 3000);
        return;
      }
      clearTimeout(vuelve);
      canjear.disabled = true;
      otraVez.disabled = true;
      // Sin el botón, el cupón queda solo: el fuego empieza en su borde de abajo.
      pie.hidden = true;
      sonar('sello');
      void destapar().catch(siCortado);
    });

    async function destapar(): Promise<void> {
      if (reducido) {
        await g.animar(falso, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'linear' });
        falso.remove();
        premio.style.removeProperty('visibility');
      } else {
        avisar(FRASE.join(' '));
        await quemar(g, { mesa, falso, recorte, debajo: premio, frase: FRASE });
      }
      // Lo que escribió el humo queda impreso encima del premio.
      const otra = el('p', 'inocentada-otra', FRASE.join(' '));
      premio.prepend(otra);
      estampar(reducido ? premio : otra);
      subirFase(dia, 3);
      premio.inert = false;
      otraVez.disabled = false;
      sonar('campana');
      avisar(`${FRASE.join(' ')} Ahora sí, de verdad de verdad: rasca y gana.`);
      const ahora = premio.querySelector<HTMLElement>('.inocentada-ahora');
      ahora?.focus({ preventScroll: true });
      if (ahora) verSuave(ahora);
    }
  }

  function fasePremio(): void {
    marco.hidden = true;
    raiz.replaceChildren(marco, bloquePremio(), otraVez, anuncio);
  }

  [faseBroma, faseReto, faseCupon, fasePremio][leerFase(dia)]!();
  return [raiz];
}
