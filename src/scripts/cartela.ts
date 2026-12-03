/**
 * Cartela de narración junto a una viñeta en boceto: «Todavía en boceto…».
 * Se cierra sola, con Escape, o al tocar fuera (salvo acción interactiva).
 */

export interface ContenidoCartela {
  principal: string;
  plazo: string;
  oferta?: string;
  accion?: { texto: string; alPulsar: () => void; enfocar?: boolean };
}

export interface Cartela {
  mostrar(junto: HTMLElement, contenido: ContenidoCartela): void;
  ocultar(): void;
}

const VISIBLE_MS = 5200;

export function crearCartela(el: HTMLElement, zona: HTMLElement): Cartela {
  const principal = el.querySelector<HTMLElement>('[data-cartela-principal]')!;
  const plazo = el.querySelector<HTMLElement>('[data-cartela-plazo]')!;
  const oferta = el.querySelector<HTMLElement>('[data-cartela-oferta]');
  const accionBtn = el.querySelector<HTMLButtonElement>('[data-cartela-accion]');
  const accionTexto = el.querySelector<HTMLElement>('[data-cartela-accion-texto]');
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let control: AbortController | null = null;
  let actual: HTMLElement | null = null;
  let conAccion = false;

  function ocultar(): void {
    if (temporizador !== undefined) clearTimeout(temporizador);
    temporizador = undefined;
    control?.abort();
    control = null;
    const junto = actual;
    const focoDentro = junto && el.contains(document.activeElement);
    if (actual) {
      delete actual.dataset.senalada;
      actual.setAttribute('aria-expanded', 'false');
    }
    actual = null;
    conAccion = false;
    el.hidden = true;
    el.classList.remove('cartela--activa');
    if (focoDentro && junto) junto.focus({ preventScroll: true });
  }

  function colocar(junto: HTMLElement): void {
    const caja = zona.getBoundingClientRect();
    const v = junto.getBoundingClientRect();
    const ancho = el.offsetWidth;
    const alto = el.offsetHeight;
    const calle = 10;
    let x = v.left - caja.left + Math.min(16, v.width * 0.1);
    x = Math.max(0, Math.min(x, caja.width - ancho));
    let y = v.bottom - caja.top + calle;
    if (v.bottom + calle + alto > window.innerHeight && v.top - calle - alto > 0) {
      y = v.top - caja.top - calle - alto;
    }
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  function mostrar(junto: HTMLElement, contenido: ContenidoCartela): void {
    const misma = actual === junto && !el.hidden;
    ocultar();
    principal.textContent = contenido.principal;
    plazo.textContent = contenido.plazo;
    if (oferta) {
      if (contenido.oferta) {
        const serie = contenido.oferta.match(/Gana (\d+) retos/);
        if (serie) {
          oferta.innerHTML = contenido.oferta.replace(
            serie[0],
            `Gana <span class="cartela__destaque">${serie[1]}</span> retos`,
          );
        } else {
          oferta.textContent = contenido.oferta;
        }
        oferta.hidden = false;
        el.classList.add('cartela--con-oferta');
      } else {
        oferta.textContent = '';
        oferta.hidden = true;
        el.classList.remove('cartela--con-oferta');
      }
    }
    conAccion = Boolean(contenido.accion);
    if (accionBtn) {
      if (contenido.accion) {
        accionBtn.hidden = false;
        if (accionTexto) accionTexto.textContent = contenido.accion.texto;
        else accionBtn.textContent = contenido.accion.texto;
        accionBtn.onclick = () => contenido.accion!.alPulsar();
      } else {
        accionBtn.hidden = true;
        accionBtn.onclick = null;
      }
    }
    el.hidden = false;
    if (conAccion) el.classList.add('cartela--activa');
    else el.classList.remove('cartela--activa');
    actual = junto;
    junto.dataset.senalada = '';
    junto.setAttribute('aria-expanded', 'true');
    colocar(junto);
    if (!misma && typeof el.animate === 'function') {
      const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.animate(
        reducido ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
        { duration: reducido ? 120 : 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      );
    }
    if (!conAccion) temporizador = setTimeout(ocultar, VISIBLE_MS);
    control = new AbortController();
    const { signal } = control;
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') ocultar();
      },
      { signal },
    );
    setTimeout(() => {
      if (signal.aborted) return;
      document.addEventListener(
        'pointerdown',
        (e) => {
          const nodo = e.target instanceof Node ? e.target : null;
          if (!nodo) return;
          if (junto.contains(nodo) || el.contains(nodo)) return;
          ocultar();
        },
        { signal },
      );
    }, 0);
    window.addEventListener('resize', () => ocultar(), { signal });
    if (contenido.accion?.enfocar && accionBtn) accionBtn.focus({ preventScroll: true });
  }

  return { mostrar, ocultar };
}