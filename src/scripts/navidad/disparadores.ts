/**
 * Los gestos que encuentran los secretos de Navidad. Todos funcionan con el
 * dedo y con el ratón. En el celular, los que dibujan en dos direcciones
 * (borde de la 20, hilo 10→2, cuerda de la 7) se «arman» dejando el dedo
 * quieto un instante sobre la viñeta: así un deslizamiento normal sigue
 * moviendo la página, y una vez armado el dedo dibuja sin desplazarla. La
 * bola de nieve (de lado a lado) y la media (hacia abajo, arriba del todo) no
 * necesitan armarse. Un gesto que termina sobre una viñeta no la abre.
 */
import {
  COPOS_BOLA,
  JALON_MEDIA,
  LUCES_GUIRNALDA,
  MUERDAGO_DESDE,
  MUERDAGO_HASTA,
  TRINEO_HORA,
  TRINEO_MINUTO,
  TRINEO_MINUTOS,
  VINETA_CUERDA,
  VINETA_GUIRNALDA,
  VINETA_NIEVE,
  VUELTAS_CUERDA,
  type IdNavidad,
} from '../../data/secretos';
import { tieneHito } from '../../lib/progreso';
import { horaBogotaEnVivo } from '../../lib/tiempo';
import { movimientoReducido } from '../imprenta';
import { sonar } from '../sonido';
import { descubrir, planaLibre, regalar } from './iniciar';

const SVG = 'http://www.w3.org/2000/svg';
/** Tiempo con el dedo quieto que arma un gesto en pantallas táctiles. */
const ARMAR_MS = 260;
/** Si el dedo se mueve más que esto antes de armarse, era un desplazamiento. */
const QUIETO_PX = 10;

// ── Comunes ──────────────────────────────────────────────────

/** Tras un gesto, el clic que lo cierra no debe abrir la viñeta (ni la cartela). */
let gestoHasta = 0;
function consumirClic(): void {
  gestoHasta = performance.now() + 450;
}

function bloquearClicTrasGesto(): void {
  document.addEventListener(
    'click',
    (e) => {
      if (performance.now() > gestoHasta) return;
      if (!(e.target as Element | null)?.closest?.('button.vineta, .mancheta, .cabecera, [data-arbolito]')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true,
  );
}

/** La primera vez, la cinemática; después, la carta directa (como desde el álbum). */
function encontrar(id: IdNavidad, contexto: Record<string, unknown> = {}): void {
  if (tieneHito(id)) regalar(id, true);
  else void descubrir(id, contexto);
}

function vineta(dia: number): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(`button.vineta[data-dia="${dia}"]`);
}

function animar(nodo: Element, kf: Keyframe[], op: KeyframeAnimationOptions): Promise<void> {
  if (movimientoReducido() || typeof nodo.animate !== 'function') return Promise.resolve();
  return nodo.animate(kf, op).finished.then(
    () => undefined,
    () => undefined,
  );
}

/** Una capa absoluta del tamaño del documento, para dibujar sobre la plana (se desplaza con ella). */
function capaDeDocumento(clase: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', `navidad-capa ${clase}`);
  s.setAttribute('aria-hidden', 'true');
  s.style.width = `${document.documentElement.scrollWidth}px`;
  s.style.height = `${document.documentElement.scrollHeight}px`;
  document.body.append(s);
  return s;
}

/** Caja de un elemento en coordenadas del documento. */
function cajaEnDocumento(el: Element): { x: number; y: number; w: number; h: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
}

interface Trazo {
  /** Coordenadas del documento. */
  x: number;
  y: number;
  /** Coordenadas de la pantalla. */
  cx: number;
  cy: number;
}

/**
 * Un gesto que empieza sobre uno de `elementos`. Con ratón o lápiz se arma al
 * empezar a arrastrar; con el dedo, tras ARMAR_MS quieto. Mientras está armado, el
 * movimiento del dedo no desplaza la página (touchmove no pasivo en el
 * elemento donde empezó: los toques siempre llegan a ese elemento).
 */
function gestoArmable(op: {
  elementos: () => HTMLElement[];
  /** ¿Este apretón puede empezar el gesto? (p. ej., solo en el borde). */
  admite?: (el: HTMLElement, t: Trazo) => boolean;
  alArmar: (el: HTMLElement, t: Trazo) => void;
  alMover: (t: Trazo) => void;
  alSoltar: (t: Trazo) => void;
  alCancelar: () => void;
}): void {
  let activo: {
    id: number;
    el: HTMLElement;
    inicio: Trazo;
    tactil: boolean;
    armado: boolean;
    temporizador: ReturnType<typeof setTimeout> | 0;
    movio: boolean;
  } | null = null;

  const trazo = (e: PointerEvent): Trazo => ({ x: e.clientX + scrollX, y: e.clientY + scrollY, cx: e.clientX, cy: e.clientY });

  const terminar = (): void => {
    if (!activo) return;
    if (activo.temporizador) clearTimeout(activo.temporizador);
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', cancelar);
    activo = null;
  };
  const armar = (): void => {
    if (!activo || activo.armado) return;
    activo.armado = true;
    activo.temporizador = 0;
    op.alArmar(activo.el, activo.inicio);
  };
  const mover = (e: PointerEvent): void => {
    if (!activo || e.pointerId !== activo.id) return;
    const t = trazo(e);
    if (!activo.armado) {
      const lejos = Math.hypot(t.cx - activo.inicio.cx, t.cy - activo.inicio.cy) > QUIETO_PX;
      if (!lejos) return;
      // El dedo que se mueve antes de armarse desplaza la página; el ratón que arrastra, dibuja.
      if (activo.tactil) {
        terminar();
        return;
      }
      armar();
    }
    activo.movio = true;
    op.alMover(t);
  };
  const soltar = (e: PointerEvent): void => {
    if (!activo || e.pointerId !== activo.id) return;
    const { armado, movio } = activo;
    terminar();
    if (!armado) return;
    if (movio) consumirClic();
    op.alSoltar(trazo(e));
  };
  const cancelar = (e: PointerEvent): void => {
    if (!activo || e.pointerId !== activo.id) return;
    const armado = activo.armado;
    terminar();
    if (armado) op.alCancelar();
  };

  const bajar = (e: PointerEvent): void => {
    if (activo || !e.isPrimary || e.button !== 0 || !planaLibre()) return;
    const el = e.currentTarget as HTMLElement;
    const t = trazo(e);
    if (op.admite && !op.admite(el, t)) return;
    const tactil = e.pointerType === 'touch';
    activo = { id: e.pointerId, el, inicio: t, tactil, armado: false, temporizador: 0, movio: false };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    // Con el dedo se arma quieto; con el ratón, al empezar a arrastrar (un clic no dibuja nada).
    if (tactil) activo.temporizador = setTimeout(armar, ARMAR_MS);
  };

  const enlazados = new WeakSet<HTMLElement>();
  const enlazar = (): void => {
    for (const el of op.elementos()) {
      if (enlazados.has(el)) continue;
      enlazados.add(el);
      el.addEventListener('pointerdown', bajar);
      // El dedo armado dibuja: la página no se mueve ni sale el menú del toque largo.
      el.addEventListener('touchmove', (e) => activo?.armado && e.cancelable && e.preventDefault(), { passive: false });
      el.addEventListener('contextmenu', (e) => activo && e.preventDefault());
    }
  };
  enlazar();
  // La edición extraordinaria (evolución) puede añadir viñetas más tarde.
  setTimeout(enlazar, 3000);
}

// ── Esfera: el arbolito escondido en la letra menuda del pie ──
function iniciarArbolito(): void {
  const arbol = document.querySelector<HTMLButtonElement>('[data-arbolito]');
  if (!arbol) return;
  arbol.addEventListener('click', () => {
    if (!planaLibre()) return;
    sonar('campana');
    void animar(arbol, [{ rotate: '0deg' }, { rotate: '-12deg' }, { rotate: '10deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], { duration: 520, easing: 'ease-in-out' });
    setTimeout(() => encontrar('esfera'), movimientoReducido() ? 0 : 480);
  });
}

// ── Bola de nieve: sacudir la viñeta 18 de lado a lado ─────────
function iniciarNieve(): void {
  const el = vineta(VINETA_NIEVE);
  if (!el) return;
  el.style.touchAction = 'pan-y';
  let gesto: { id: number; x: number; ultimoX: number; dir: number; extremo: number } | null = null;
  let copos = 0;
  let caja: HTMLElement | null = null;
  let calma: ReturnType<typeof setTimeout> | 0 = 0;

  const nevar = (cuantos: number): void => {
    if (!caja) {
      caja = document.createElement('span');
      caja.className = 'navidad-nieve';
      caja.setAttribute('aria-hidden', 'true');
      el.append(caja);
    }
    for (let i = 0; i < cuantos && copos < COPOS_BOLA; i++) {
      copos++;
      const copo = document.createElement('span');
      copo.className = 'navidad-nieve__copo';
      copo.style.left = `${8 + Math.random() * 84}%`;
      copo.style.setProperty('--deriva', `${(Math.random() - 0.5) * 30}px`);
      copo.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
      caja.append(copo);
    }
    sonar('clavija');
    if (copos >= COPOS_BOLA) {
      gesto = null;
      consumirClic();
      el.style.translate = '';
      sonar('campana');
      setTimeout(() => {
        const nieve = caja;
        caja = null;
        copos = 0;
        encontrar('bola-nieve', { vineta: el });
        setTimeout(() => nieve?.remove(), 1500);
      }, movimientoReducido() ? 0 : 900);
    }
  };
  // Si deja de sacudir, la nieve se derrite y hay que empezar de nuevo.
  const derretir = (): void => {
    if (calma) clearTimeout(calma);
    calma = setTimeout(() => {
      if (copos >= COPOS_BOLA) return;
      copos = 0;
      const vieja = caja;
      caja = null;
      if (vieja) void animar(vieja, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).then(() => vieja.remove());
    }, 2600);
  };

  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || !planaLibre()) return;
    gesto = { id: e.pointerId, x: e.clientX, ultimoX: e.clientX, dir: 0, extremo: e.clientX };
  });
  window.addEventListener('pointermove', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    const dx = e.clientX - gesto.ultimoX;
    gesto.ultimoX = e.clientX;
    if (Math.abs(e.clientX - gesto.x) > 8) el.style.translate = `${Math.max(-10, Math.min(10, (e.clientX - gesto.x) * 0.25))}px 0`;
    const dir = Math.sign(dx);
    if (!dir) return;
    if (gesto.dir === 0) gesto.dir = dir;
    if (dir !== gesto.dir) {
      // Cambio de sentido con buena amplitud: una sacudida.
      if (Math.abs(gesto.extremo - e.clientX) > 14 || Math.abs(e.clientX - gesto.extremo) > 14) {
        consumirClic();
        nevar(3);
        derretir();
        if (!gesto) return;
      }
      gesto.dir = dir;
      gesto.extremo = e.clientX;
    } else if ((dir > 0 && e.clientX > gesto.extremo) || (dir < 0 && e.clientX < gesto.extremo)) {
      gesto.extremo = e.clientX;
    }
  });
  const fin = (e: PointerEvent): void => {
    if (!gesto || e.pointerId !== gesto.id) return;
    gesto = null;
    el.style.translate = '';
  };
  window.addEventListener('pointerup', fin);
  window.addEventListener('pointercancel', fin);
}

// ── Guirnalda: repasar el borde de la viñeta 20 ───────────────
function iniciarGuirnalda(): void {
  const el = vineta(VINETA_GUIRNALDA);
  if (!el) return;
  let capa: SVGSVGElement | null = null;
  let focos: SVGGElement[] = [];
  let puntos: { x: number; y: number }[] = [];
  let encendidos = new Set<number>();
  let apagar: ReturnType<typeof setTimeout> | 0 = 0;
  const PLANCHAS = ['rojo', 'amarillo', 'cian', 'verde'];

  /** Banda del borde: dentro o un poco fuera del marco. */
  const banda = (c: { w: number; h: number }): number => Math.max(20, Math.min(c.w, c.h) * 0.16);
  const enBorde = (c: { x: number; y: number; w: number; h: number }, t: { x: number; y: number }): boolean => {
    const b = banda(c);
    const dentroAmplio = t.x > c.x - b && t.x < c.x + c.w + b && t.y > c.y - b && t.y < c.y + c.h + b;
    const dentroEstrecho = t.x > c.x + b && t.x < c.x + c.w - b && t.y > c.y + b && t.y < c.y + c.h - b;
    return dentroAmplio && !dentroEstrecho;
  };

  /** Veinte puntos repartidos por el perímetro. */
  const colocar = (): void => {
    const c = cajaEnDocumento(el);
    const perimetro = 2 * (c.w + c.h);
    puntos = Array.from({ length: LUCES_GUIRNALDA }, (_, i) => {
      let d = ((i + 0.5) / LUCES_GUIRNALDA) * perimetro;
      if (d < c.w) return { x: c.x + d, y: c.y };
      d -= c.w;
      if (d < c.h) return { x: c.x + c.w, y: c.y + d };
      d -= c.h;
      if (d < c.w) return { x: c.x + c.w - d, y: c.y + c.h };
      d -= c.w;
      return { x: c.x, y: c.y + c.h - d };
    });
  };

  const montar = (): void => {
    if (capa) return;
    colocar();
    capa = capaDeDocumento('navidad-luces');
    const cable = document.createElementNS(SVG, 'path');
    cable.setAttribute('class', 'navidad-luces__cable');
    cable.setAttribute('d', `M${puntos.map((p) => `${p.x} ${p.y}`).join(' L')} Z`);
    capa.append(cable);
    focos = puntos.map((p, i) => {
      const g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', `navidad-luces__foco navidad-luces__foco--${PLANCHAS[i % PLANCHAS.length]}`);
      g.setAttribute('transform', `translate(${p.x} ${p.y})`);
      g.innerHTML = '<circle class="navidad-luces__halo" r="11"/><path class="navidad-luces__bombillo" d="M0 -7C4 -7 5 -2 4 2L2 6H-2L-4 2C-5 -2 -4 -7 0 -7Z"/><rect class="navidad-luces__casquillo" x="-2.4" y="5.5" width="4.8" height="3"/>';
      capa!.append(g);
      return g;
    });
  };
  const desmontar = (): void => {
    const vieja = capa;
    capa = null;
    focos = [];
    encendidos = new Set();
    if (vieja) void animar(vieja, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).then(() => vieja.remove());
    if (vieja && movimientoReducido()) vieja.remove();
  };
  const encenderCerca = (t: { x: number; y: number }): void => {
    const c = cajaEnDocumento(el);
    if (!enBorde(c, t)) return;
    const radio = Math.max(26, (2 * (c.w + c.h)) / LUCES_GUIRNALDA / 1.4);
    puntos.forEach((p, i) => {
      if (encendidos.has(i) || Math.hypot(p.x - t.x, p.y - t.y) > radio) return;
      encendidos.add(i);
      focos[i]?.classList.add('navidad-luces__foco--encendido');
      sonar('clavija');
    });
    if (encendidos.size >= LUCES_GUIRNALDA) completar();
  };
  const completar = (): void => {
    if (apagar) clearTimeout(apagar);
    apagar = 0;
    sonar('campana');
    capa?.classList.add('navidad-luces--todas');
    const quitar = capa;
    setTimeout(() => {
      encontrar('guirnalda', { vineta: el });
      setTimeout(() => {
        if (capa === quitar) desmontar();
      }, 2500);
    }, movimientoReducido() ? 0 : 700);
  };

  gestoArmable({
    elementos: () => [el],
    admite: (_el, t) => enBorde(cajaEnDocumento(el), t),
    alArmar: (_el, t) => {
      if (apagar) clearTimeout(apagar);
      apagar = 0;
      montar();
      encenderCerca(t);
    },
    alMover: (t) => encenderCerca(t),
    // Puede seguir en otro trazo: las luces esperan unos segundos antes de apagarse.
    alSoltar: () => {
      if (encendidos.size >= LUCES_GUIRNALDA) return;
      apagar = setTimeout(desmontar, 5000);
    },
    alCancelar: () => {
      apagar = setTimeout(desmontar, 5000);
    },
  });
}

// ── Muérdago: un hilo de la viñeta 10 a la 2 (o al revés) ─────
function iniciarMuerdago(): void {
  const extremos = [MUERDAGO_DESDE, MUERDAGO_HASTA];
  let capa: SVGSVGElement | null = null;
  let hilo: SVGPathElement | null = null;
  let origen: { el: HTMLElement; x: number; y: number } | null = null;
  let desplazar = 0;
  let ultimo: Trazo | null = null;

  const pintarHilo = (x: number, y: number): void => {
    if (!hilo || !origen) return;
    // El hilo cuelga un poco, como uno de verdad.
    const caida = Math.min(60, Math.hypot(x - origen.x, y - origen.y) * 0.15);
    hilo.setAttribute('d', `M${origen.x} ${origen.y} Q${(origen.x + x) / 2} ${(origen.y + y) / 2 + caida} ${x} ${y}`);
  };
  // Cerca del borde de la pantalla, la página se desplaza sola para llegar a la otra viñeta.
  const bordeAuto = (): void => {
    if (desplazar) return;
    const paso = (): void => {
      desplazar = 0;
      if (!origen || !ultimo) return;
      const margen = 70;
      const v = ultimo.cy < margen ? -1 : ultimo.cy > innerHeight - margen ? 1 : 0;
      if (!v) return;
      scrollBy(0, v * 9);
      ultimo = { ...ultimo, y: ultimo.cy + scrollY };
      pintarHilo(ultimo.x, ultimo.y);
      desplazar = requestAnimationFrame(paso);
    };
    desplazar = requestAnimationFrame(paso);
  };
  const retirar = (): void => {
    const c = capa;
    capa = null;
    hilo = null;
    origen = null;
    if (desplazar) cancelAnimationFrame(desplazar);
    desplazar = 0;
    if (c) void animar(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).then(() => c.remove());
    if (c && movimientoReducido()) c.remove();
  };

  gestoArmable({
    elementos: () => extremos.map(vineta).filter((v): v is HTMLButtonElement => Boolean(v)),
    alArmar: (el, t) => {
      capa = capaDeDocumento('navidad-hilo');
      hilo = document.createElementNS(SVG, 'path');
      hilo.setAttribute('class', 'navidad-hilo__hilo');
      capa.append(hilo);
      const nudo = document.createElementNS(SVG, 'circle');
      nudo.setAttribute('class', 'navidad-hilo__nudo');
      nudo.setAttribute('cx', String(t.x));
      nudo.setAttribute('cy', String(t.y));
      nudo.setAttribute('r', '5');
      capa.append(nudo);
      origen = { el, x: t.x, y: t.y };
      el.classList.add('navidad-vineta--hilo');
      sonar('papel');
    },
    alMover: (t) => {
      ultimo = t;
      pintarHilo(t.x, t.y);
      bordeAuto();
      const debajo = document.elementFromPoint(t.cx, t.cy)?.closest<HTMLElement>('button.vineta');
      const otra = origen && debajo && debajo !== origen.el && extremos.includes(Number(debajo.dataset.dia)) ? debajo : null;
      for (const v of extremos.map(vineta)) v?.classList.toggle('navidad-vineta--meta', v === otra);
    },
    alSoltar: (t) => {
      const debajo = document.elementFromPoint(t.cx, t.cy)?.closest<HTMLElement>('button.vineta');
      const desde = origen?.el;
      for (const v of extremos.map(vineta)) v?.classList.remove('navidad-vineta--hilo', 'navidad-vineta--meta');
      if (!desde || !debajo || debajo === desde || !extremos.includes(Number(debajo.dataset.dia)) || !extremos.includes(Number(desde.dataset.dia))) {
        retirar();
        return;
      }
      // Hilo tendido: queda fijo entre los centros de las dos viñetas.
      const a = cajaEnDocumento(desde);
      const b = cajaEnDocumento(debajo);
      origen = { el: desde, x: a.x + a.w / 2, y: a.y + a.h / 2 };
      pintarHilo(b.x + b.w / 2, b.y + b.h / 2);
      capa?.classList.add('navidad-hilo--tendido');
      sonar('campana');
      const diez = Number(desde.dataset.dia) === MUERDAGO_DESDE ? desde : debajo;
      const dos = diez === desde ? debajo : desde;
      const quitar = capa;
      setTimeout(() => {
        encontrar('muerdago', { desde: diez, hasta: dos, hilo: quitar });
        setTimeout(() => {
          if (capa === quitar) retirar();
        }, 3500);
      }, movimientoReducido() ? 0 : 450);
    },
    alCancelar: () => {
      for (const v of extremos.map(vineta)) v?.classList.remove('navidad-vineta--hilo', 'navidad-vineta--meta');
      retirar();
    },
  });
}

// ── Caja de música: siete vueltas sobre la viñeta 7 ───────────
function iniciarCuerda(): void {
  const el = vineta(VINETA_CUERDA);
  if (!el) return;
  let llave: HTMLElement | null = null;
  let centro = { x: 0, y: 0 };
  let angulo: number | null = null;
  let acumulado = 0;
  let vueltas = 0;

  const pintar = (): void => {
    if (!llave) return;
    llave.style.setProperty('--giro', `${(acumulado * 180) / Math.PI}deg`);
    llave.style.setProperty('--avance', String(Math.min(1, Math.abs(acumulado) / (VUELTAS_CUERDA * Math.PI * 2))));
    const cuenta = llave.querySelector('.navidad-cuerda__cuenta');
    if (cuenta) cuenta.textContent = String(vueltas);
  };
  const quitar = (): void => {
    const vieja = llave;
    llave = null;
    angulo = null;
    acumulado = 0;
    vueltas = 0;
    if (vieja) void animar(vieja, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).then(() => vieja.remove());
    if (vieja && movimientoReducido()) vieja.remove();
  };

  gestoArmable({
    elementos: () => [el],
    alArmar: () => {
      const r = el.getBoundingClientRect();
      centro = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      llave = document.createElement('span');
      llave.className = 'navidad-cuerda';
      llave.setAttribute('aria-hidden', 'true');
      llave.innerHTML =
        '<svg class="navidad-cuerda__aro" viewBox="0 0 100 100"><circle class="navidad-cuerda__pista" cx="50" cy="50" r="44"/><circle class="navidad-cuerda__avance" cx="50" cy="50" r="44" pathLength="1"/></svg>' +
        '<svg class="navidad-cuerda__llave" viewBox="0 0 60 60"><path d="M30 34V52M24 52H36"/><path d="M30 34C18 34 10 26 14 18C18 10 26 16 30 24C34 16 42 10 46 18C50 26 42 34 30 34Z"/><circle cx="30" cy="24" r="3"/></svg>' +
        '<span class="navidad-cuerda__cuenta">0</span>';
      el.append(llave);
      sonar('clavija');
      pintar();
    },
    alMover: (t) => {
      const dx = t.cx - centro.x;
      const dy = t.cy - centro.y;
      if (Math.hypot(dx, dy) < 14) return;
      const a = Math.atan2(dy, dx);
      if (angulo !== null) {
        let d = a - angulo;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        acumulado += d;
        const nuevas = Math.floor(Math.abs(acumulado) / (Math.PI * 2));
        if (nuevas > vueltas) {
          vueltas = nuevas;
          sonar(vueltas >= VUELTAS_CUERDA ? 'campana' : 'clavija');
          if (llave) void animar(llave, [{ scale: '1.12' }, { scale: '1' }], { duration: 180 });
        }
      }
      angulo = a;
      pintar();
      if (vueltas >= VUELTAS_CUERDA) {
        const listo = llave;
        llave = null;
        angulo = null;
        acumulado = 0;
        vueltas = 0;
        consumirClic();
        setTimeout(() => {
          encontrar('caja-musica', { vineta: el });
          setTimeout(() => listo?.remove(), 1200);
        }, movimientoReducido() ? 0 : 500);
      }
    },
    alSoltar: quitar,
    alCancelar: quitar,
  });
}

// ── Media: jalar la mancheta hacia abajo ──────────────────────
function iniciarMedia(): void {
  const cabecera = document.querySelector<HTMLElement>('.cabecera');
  const manchetas = [...document.querySelectorAll<HTMLElement>('.mancheta')];
  if (!cabecera || !manchetas.length) return;
  let gesto: { id: number; y0: number; tactil: boolean; jalon: number; decidido: boolean } | null = null;
  let asoma: HTMLElement | null = null;

  const pintarJalon = (jalon: number): void => {
    const k = Math.min(1, jalon / JALON_MEDIA);
    const estirado = jalon < JALON_MEDIA ? jalon * 0.55 : JALON_MEDIA * 0.55;
    for (const m of manchetas) m.style.translate = `0 ${estirado}px`;
    if (!asoma) {
      asoma = document.createElement('span');
      asoma.className = 'navidad-media-asoma';
      asoma.setAttribute('aria-hidden', 'true');
      asoma.innerHTML =
        '<svg viewBox="0 0 60 80"><path class="navidad-media-asoma__hilo" d="M30 0V14"/><path class="navidad-media-asoma__media" d="M18 14H42V50L52 58Q58 66 50 72Q44 76 36 70L20 58Q16 54 18 48Z"/><path class="navidad-media-asoma__puno" d="M16 14H44V26H16Z"/></svg>';
      cabecera.append(asoma);
    }
    asoma.style.setProperty('--k', String(k));
  };
  const soltarMedia = (): void => {
    for (const m of manchetas) {
      if (movimientoReducido()) m.style.translate = '';
      else
        void animar(m, [{ translate: m.style.translate || '0 0' }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' }).then(() => (m.style.translate = ''));
    }
    const a = asoma;
    asoma = null;
    if (a) void animar(a, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).then(() => a.remove());
    if (a && movimientoReducido()) a.remove();
  };

  for (const m of manchetas) {
    m.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || !planaLibre() || scrollY > 4) return;
      gesto = { id: e.pointerId, y0: e.clientY, tactil: e.pointerType === 'touch', jalon: 0, decidido: false };
    });
    // Arriba del todo, jalar hacia abajo no desplazaría nada: se impide el «recargar» y el
    // rebote desde el primer movimiento hacia abajo. Hacia arriba, la página sube como siempre.
    m.addEventListener(
      'touchmove',
      (e) => {
        const dedo = e.touches[0];
        if (gesto && dedo && dedo.clientY > gesto.y0 && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  }
  window.addEventListener('pointermove', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    const dy = e.clientY - gesto.y0;
    if (!gesto.decidido) {
      if (dy < -6) {
        gesto = null;
        return;
      }
      if (dy < 8) return;
      gesto.decidido = true;
    }
    gesto.jalon = Math.max(0, dy);
    pintarJalon(gesto.jalon);
  });
  const fin = (e: PointerEvent): void => {
    if (!gesto || e.pointerId !== gesto.id) return;
    const { jalon, decidido } = gesto;
    gesto = null;
    if (!decidido) return;
    consumirClic();
    if (jalon >= JALON_MEDIA) {
      sonar('papel');
      const mancheta = manchetas.find((m) => m.getBoundingClientRect().width > 0) ?? manchetas[0]!;
      soltarMedia();
      encontrar('media', { mancheta });
    } else soltarMedia();
  };
  window.addEventListener('pointerup', fin);
  window.addEventListener('pointercancel', fin);
}

// ── Trineo: pasa por la línea de fecha a las 12:27 de Bogotá ──
function iniciarTrineo(): void {
  const cielo = document.querySelector<HTMLElement>('[data-trineo-cielo]');
  const trineo = document.querySelector<HTMLButtonElement>('[data-trineo]');
  if (!cielo || !trineo) return;
  const pintar = (): void => {
    const h = horaBogotaEnVivo();
    const desde = TRINEO_HORA * 60 + TRINEO_MINUTO;
    const ahora = h ? h.h * 60 + h.min : -1;
    cielo.hidden = !(ahora >= desde && ahora < desde + TRINEO_MINUTOS);
  };
  pintar();
  setInterval(pintar, 20_000);
  trineo.addEventListener('click', () => {
    if (!planaLibre()) return;
    sonar('campana');
    encontrar('trineo', { trineo });
  });
}

// ── Chocolate: perder un reto ─────────────────────────────────
function iniciarChocolate(): void {
  document.addEventListener('reto-perdido', () => {
    if (tieneHito('chocolate')) return;
    // Deja que el aviso del reto estampe y, encima, llega el chocolate.
    setTimeout(
      () => {
        if (tieneHito('chocolate')) return;
        void descubrir('chocolate', {}, () => document.querySelector<HTMLDialogElement>('dialog[data-reto]')?.close());
      },
      movimientoReducido() ? 300 : 1500,
    );
  });
}

export function iniciarDisparadores(): void {
  bloquearClicTrasGesto();
  iniciarArbolito();
  iniciarNieve();
  iniciarGuirnalda();
  iniciarMuerdago();
  iniciarCuerda();
  iniciarMedia();
  iniciarTrineo();
  iniciarChocolate();
}
