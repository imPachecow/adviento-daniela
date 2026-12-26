/**
 * Orquestador de la plana: une la hora verificada, el progreso, las viñetas,
 * la cartela de boceto, el reto y la carta.
 *
 * Estado de cada viñeta:
 *   leida     → está en el progreso (se relee siempre, haya o no hora)
 *   hoy       → ya llegó, es la fecha verificada de hoy y no se ha abierto
 *   entintada → ya llegó y no se ha abierto
 *   boceto    → todavía no llega (o no hay hora con qué saberlo)
 */
import {
  ANIO_CALENDARIO,
  DIAS_CALENDARIO,
  MES_CALENDARIO,
  diaDisponible,
  faltaParaDia,
  fechaEnBogota,
  fijarRelojVigente,
  sincronizarReloj,
  type Reloj,
} from '../lib/tiempo';
import { serieParaAdelantar, type Serie } from '../lib/adelanto';
import { estadoSorpresa, leerProgreso, marcarHito, marcarSorpresa, tieneHito } from '../lib/progreso';
import { DIAS_RETENIDOS } from '../data/retenidos';
import {
  CARTA_REGALO,
  DIAS_SUPLEMENTO,
  DIA_OCULTO,
  HORA_MEDIANOCHE,
  REGALOS,
  RESUMEN_EVOLUCION,
  type IdRegalo,
  type IdRegaloCarta,
} from '../data/secretos';
import { crearDetector, patronLiteral, patronPorResumen } from '../lib/secuencias';
import { golpear } from './capsula-rota';
import { DIA_SELLADO } from '../lib/clave24';
import { registrarApertura } from '../lib/logros';
import { cuantoFalta, cuentaLeidas, fechaLarga } from './formato';
import { crearCartela } from './cartela';
import { crearLectorCartas } from './carta';
import { crearControladorReto } from './reto';
import { crearSellado } from './sellado';
import { imprimirVineta, movimientoReducido } from './imprenta';
import { sonar } from './sonido';
import type { OpcionesDesarrollo } from './desarrollo';

type Estado = 'boceto' | 'entintada' | 'hoy' | 'leida';

const CINCO_MINUTOS = 5 * 60 * 1000;
const DIA_MS = 24 * 3600 * 1000;
const DESFASE_BOGOTA_MS = 5 * 3600 * 1000;
const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const BARRIDO_VIVO_MS = 600;
const SELLO_HOY_MS = 220;

export function iniciarPlana(): void {
  void arrancar();
}

async function arrancar(): Promise<void> {
  let dev: OpcionesDesarrollo | null = null;
  if (import.meta.env.DEV) {
    const { leerOpcionesDesarrollo } = await import('./desarrollo');
    dev = leerOpcionesDesarrollo(location.search);
  }

  const $ = <T extends Element>(sel: string): T => document.querySelector<T>(sel)!;
  const fechario = $<HTMLElement>('.fechario');
  const numeroEl = $<HTMLElement>('[data-numero]');
  const fechaEl = $<HTMLElement>('[data-fecha]');
  const reintentar = $<HTMLButtonElement>('[data-reintentar]');
  const cuentaEl = $<HTMLElement>('[data-cuenta]');
  const atajo = $<HTMLAnchorElement>('[data-atajo-hoy]');
  const atajoDia = $<HTMLElement>('[data-atajo-dia]');
  const tiras = $<HTMLElement>('[data-tiras]');
  const tirasSuplemento = $<HTMLElement>('[data-tiras-suplemento]');
  const botones = new Map<number, HTMLButtonElement>();
  for (const lista of [tiras, tirasSuplemento]) {
    lista.querySelectorAll<HTMLButtonElement>('button.vineta').forEach((b) => botones.set(Number(b.dataset.dia), b));
  }
  // Edición extraordinaria (src/data/secretos.ts): se ven tras la evolución; las que ya tienen carta
  // se abren por fecha como cualquier día, y las demás (y el día oculto) todavía se están dibujando.
  const secretos = new Set([...DIAS_SUPLEMENTO.filter((d) => botones.get(d)?.dataset.conCarta === undefined), DIA_OCULTO]);
  const DIBUJANDOSE = 'Edición extraordinaria: esta viñeta todavía se está dibujando.';
  const DIBUJANDOSE_PLAZO = 'Vuelve pronto: diciembre no termina el 24.';
  const OCULTA = 'Esta viñeta no sale en ningún calendario.';
  const OCULTA_PLAZO = 'Todavía se está dibujando. Nadie sabe cuándo se abrirá.';
  // Secuencias secretas de viñetas: la evolución (por resumen) y los regalos secretos.
  const detector = crearDetector<'evolucion' | IdRegalo>([
    patronPorResumen('evolucion', 3, RESUMEN_EVOLUCION),
    ...REGALOS.map((r) => patronLiteral(r.id, r.secuencia)),
  ]);
  if (tieneHito('evolucion')) document.documentElement.dataset.evolucion = 'si';
  // Días retenidos (src/data/retenidos.ts): se ven normales, pero no se abren ni se adelantan.
  const retenidos = new Set(DIAS_RETENIDOS);
  const RETENIDA = 'Esta viñeta todavía se está dibujando. Muy pronto se podrá abrir.';

  const ID_CARTELA = 'cartela-boceto';
  const cartela = crearCartela($<HTMLElement>('[data-cartela]'), $<HTMLElement>('.tiras-zona'));
  const lector = crearLectorCartas($<HTMLDialogElement>('[data-carta]'), () => undefined);
  const retos = crearControladorReto($<HTMLDialogElement>('[data-reto]'), (dia, boton) => void alGanar(dia, boton), {
    ...(dev?.sinGuardia ? { sinGuardia: true } : {}),
    ...(dev?.reto ? { forzar: dev.reto } : {}),
  });
  // El 24 no se gana ni se adelanta: se abre con contraseña (src/lib/clave24.ts).
  const sellado = crearSellado($<HTMLDialogElement>('[data-sellado]'), (dia, boton) => void alGanar(dia, boton));

  let reloj: Reloj | null = null;
  let ultimaSync = -Infinity;
  let sincronizando: Promise<Reloj> | null = null;
  let medianoche: ReturnType<typeof setTimeout> | undefined;
  /** Tras el primer pintado post-sync, las transiciones boceto→abierto se animan. */
  let entintadoVivo = false;

  function recortesEntintado(boton: HTMLButtonElement): HTMLElement[] {
    const piezas: HTMLElement[] = [];
    const marco = boton.querySelector<HTMLElement>('.vineta__marco');
    if (marco) piezas.push(marco);
    for (const g of boton.querySelectorAll<HTMLElement>('.garabato')) {
      if (g.getClientRects().length > 0) piezas.push(g);
    }
    const lapiz = boton.querySelector<HTMLElement>('.vineta__lapiz');
    if (lapiz) piezas.push(lapiz);
    return piezas;
  }

  function terminarEntintadoVivo(boton: HTMLButtonElement): void {
    delete boton.dataset.entintandoVivo;
    for (const el of recortesEntintado(boton)) {
      el.style.removeProperty('clip-path');
      el.getAnimations().forEach((a) => a.cancel());
    }
    const lapiz = boton.querySelector<HTMLElement>('.vineta__lapiz');
    const boceto = boton.querySelector<HTMLElement>('.vineta__boceto');
    lapiz?.style.removeProperty('opacity');
    boceto?.style.removeProperty('opacity');
    for (const el of boton.querySelectorAll<HTMLElement>('.vineta__estallido, .vineta__bocadillo, .vineta__rayos')) {
      el.style.removeProperty('opacity');
      el.style.removeProperty('transform');
    }
  }

  function estamparHoy(boton: HTMLButtonElement): void {
    const reducido = movimientoReducido();
    sonar('sello');
    const piezas = [
      ...boton.querySelectorAll<HTMLElement>('.vineta__estallido, .vineta__bocadillo'),
    ];
    for (const el of piezas) {
      if (reducido) {
        el.style.opacity = '1';
        continue;
      }
      if (typeof el.animate !== 'function') {
        el.style.opacity = '1';
        continue;
      }
      void el
        .animate(
          [
            { opacity: 0, transform: 'scale(1.3)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: SELLO_HOY_MS, easing: SALIDA, fill: 'forwards' },
        )
        .finished.then(() => el.style.removeProperty('transform'))
        .catch(() => undefined);
    }
    const rayos = boton.querySelector<HTMLElement>('.vineta__rayos');
    if (rayos) {
      rayos.style.opacity = reducido ? '1' : '';
      if (!reducido && typeof rayos.animate === 'function') {
        void rayos
          .animate([{ opacity: 0 }, { opacity: 1 }], { duration: SELLO_HOY_MS, easing: 'linear', fill: 'forwards' })
          .finished.then(() => rayos.style.removeProperty('opacity'))
          .catch(() => undefined);
      }
    }
  }

  function entintarEnVivo(boton: HTMLButtonElement, nuevo: 'hoy' | 'entintada'): void {
    boton.dataset.entintandoVivo = 'si';
    boton.dataset.estado = nuevo;
    const reducido = movimientoReducido();
    const recortes = recortesEntintado(boton);
    const lapiz = boton.querySelector<HTMLElement>('.vineta__lapiz');
    const bocetoMarco = boton.querySelector<HTMLElement>('.vineta__boceto');

    if (nuevo === 'hoy') {
      for (const el of boton.querySelectorAll<HTMLElement>('.vineta__estallido, .vineta__bocadillo, .vineta__rayos')) {
        el.style.opacity = '0';
      }
    }

    const despuesDelBarrido = (): void => {
      if (boton.dataset.entintandoVivo !== 'si') return;
      if (lapiz) lapiz.style.opacity = '0';
      if (bocetoMarco) bocetoMarco.style.opacity = '0';
      if (nuevo === 'hoy') {
        estamparHoy(boton);
        setTimeout(() => terminarEntintadoVivo(boton), SELLO_HOY_MS);
      } else {
        terminarEntintadoVivo(boton);
      }
    };

    const duracionBarrido = reducido ? 220 : BARRIDO_VIVO_MS;

    if (reducido) {
      for (const el of recortes) {
        if (typeof el.animate === 'function') {
          void el
            .animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: duracionBarrido, easing: 'linear', fill: 'forwards' })
            .finished.catch(() => undefined);
        }
      }
    } else {
      for (const el of recortes) {
        if (typeof el.animate !== 'function') continue;
        void el
          .animate(
            [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
            { duration: duracionBarrido, easing: SALIDA, fill: 'forwards' },
          )
          .finished.catch(() => undefined);
      }
      if (lapiz && typeof lapiz.animate === 'function') {
        void lapiz
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: duracionBarrido,
            easing: 'linear',
            fill: 'forwards',
          })
          .finished.catch(() => undefined);
      }
      if (bocetoMarco && typeof bocetoMarco.animate === 'function') {
        void bocetoMarco
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: duracionBarrido,
            easing: 'linear',
            fill: 'forwards',
          })
          .finished.catch(() => undefined);
      }
    }
    setTimeout(despuesDelBarrido, duracionBarrido);
  }

  // ── Estado ───────────────────────────────────────────────────
  function leidas(): Set<number> {
    const dias = new Set(leerProgreso().abiertos);
    dev?.leidas.forEach((d) => dias.add(d));
    return dias;
  }

  function estadoDe(dia: number, yaLeidas: Set<number>): Estado {
    if (yaLeidas.has(dia)) return 'leida';
    const hoy = reloj?.hoy() ?? null;
    if (!diaDisponible(dia, hoy)) return 'boceto';
    const esHoy = reloj?.verificado && hoy && hoy.anio === ANIO_CALENDARIO && hoy.mes === MES_CALENDARIO && hoy.dia === dia;
    return esHoy ? 'hoy' : 'entintada';
  }

  function etiqueta(dia: number, estado: Estado): string {
    if (dia === DIA_OCULTO) return estado === 'leida' ? 'Día oculto: carta leída' : 'Día oculto, todavía se está dibujando';
    if (secretos.has(dia) && estado !== 'leida') return `Día ${dia}, edición extraordinaria: todavía se está dibujando`;
    switch (estado) {
      case 'leida':
        return `Día ${dia}: carta leída`;
      case 'hoy':
        return `Día ${dia}, hoy: carta sin abrir`;
      case 'entintada':
        return `Día ${dia}: carta sin abrir`;
      case 'boceto':
        return `Día ${dia}, en boceto: se entinta el ${dia} de diciembre`;
    }
  }

  function etiquetaCompleta(dia: number, estado: Estado): string {
    const texto = etiqueta(dia, estado);
    return dia === DIA_SELLADO && estado !== 'leida' ? `${texto}. Sellada: se abre con contraseña` : texto;
  }

  function pintarPlana(): void {
    const yaLeidas = leidas();
    for (const [dia, boton] of botones) {
      if (boton.dataset.imprimiendo || boton.dataset.entintandoVivo === 'si') continue;
      const estado = estadoDe(dia, yaLeidas);
      const previo = (boton.dataset.estado as Estado | undefined) ?? 'boceto';
      if (entintadoVivo && previo === 'boceto' && (estado === 'hoy' || estado === 'entintada')) {
        entintarEnVivo(boton, estado);
      } else if (boton.dataset.estado !== estado) {
        boton.dataset.estado = estado;
      }
      const texto = etiquetaCompleta(dia, estado);
      if (boton.getAttribute('aria-label') !== texto) boton.setAttribute('aria-label', texto);
      if (dia !== DIA_SELLADO && (estado === 'boceto' || (estado !== 'leida' && retenidos.has(dia)))) {
        if (boton.getAttribute('aria-controls') !== ID_CARTELA) boton.setAttribute('aria-controls', ID_CARTELA);
        if (!boton.hasAttribute('aria-expanded')) boton.setAttribute('aria-expanded', 'false');
      } else {
        boton.removeAttribute('aria-controls');
        boton.removeAttribute('aria-expanded');
      }
    }
  }

  function pintarCabecera(): void {
    cuentaEl.textContent = cuentaLeidas([...leidas()].filter((d) => d <= DIAS_CALENDARIO).length, DIAS_CALENDARIO);
    const hoy = reloj?.hoy() ?? null;
    const modo = !reloj ? 'comprobando' : reloj.verificado ? 'verificado' : reloj.fuente === 'memoria' ? 'memoria' : 'ninguna';
    fechario.dataset.reloj = modo;
    reintentar.hidden = modo !== 'ninguna';
    reintentar.disabled = false;

    if (!hoy) {
      numeroEl.textContent = 'Año I';
      fechaEl.textContent =
        modo === 'comprobando' ? 'Comprobando la fecha de hoy…' : 'No pude comprobar la fecha de hoy. Revisa tu conexión.';
      return;
    }
    if (hoy.anio === ANIO_CALENDARIO && hoy.mes === MES_CALENDARIO) numeroEl.textContent = `Año I · Núm. ${hoy.dia}`;
    else if (diaDisponible(1, hoy)) numeroEl.textContent = 'Año I · Edición completa';
    else numeroEl.textContent = 'Año I · Número cero';
    const coletilla = modo === 'memoria' ? 'sin conexión: fecha del último día comprobado' : 'Calendario de Adviento';
    fechaEl.textContent = `Bello · ${fechaLarga(hoy)} · ${coletilla}`;
  }

  function vinetaDeHoy(): HTMLButtonElement | undefined {
    for (const boton of botones.values()) if (boton.dataset.estado === 'hoy' && !boton.dataset.imprimiendo) return boton;
    return undefined;
  }

  /**
   * Bocadillo «¡HOY!» de la línea de fecha: un enlace a la viñeta de hoy que
   * solo existe mientras está sin abrir y no cabe entera en la primera pantalla.
   */
  function pintarAtajo(): void {
    const boton = vinetaDeHoy();
    let mostrar = false;
    if (boton) {
      const dia = boton.dataset.dia ?? '';
      atajo.href = `#${boton.id}`;
      atajo.setAttribute('aria-label', `¡Hoy! Pasa a la viñeta ${dia}`);
      atajoDia.textContent = dia;
      mostrar = boton.getBoundingClientRect().bottom + window.scrollY > window.innerHeight;
    }
    if (atajo.hidden === mostrar) atajo.hidden = !mostrar;
  }

  function pintarTodo(): void {
    pintarPlana();
    pintarCabecera();
    pintarAtajo();
    pintarLuna();
  }

  // ── Hora ─────────────────────────────────────────────────────
  function relojDeDesarrollo(): Reloj | null {
    if (!dev?.reloj) return null;
    if (dev.reloj === 'ninguna') return { verificado: false, fuente: 'ninguna', ahoraMs: () => null, hoy: () => null };
    const ms = dev.simularMs ?? Date.UTC(ANIO_CALENDARIO, MES_CALENDARIO - 1, 8, 17);
    return { verificado: false, fuente: 'memoria', ahoraMs: () => ms, hoy: () => fechaEnBogota(ms) };
  }

  function programarMedianoche(): void {
    if (medianoche !== undefined) clearTimeout(medianoche);
    const ahora = reloj?.verificado ? reloj.ahoraMs() : null;
    if (ahora === null || ahora === undefined) return;
    const siguiente = (Math.floor((ahora - DESFASE_BOGOTA_MS) / DIA_MS) + 1) * DIA_MS + DESFASE_BOGOTA_MS;
    medianoche = setTimeout(
      () => {
        pintarTodo();
        programarMedianoche();
      },
      Math.min(siguiente - ahora + 500, 2 ** 31 - 1),
    );
  }

  function sincronizar(): Promise<Reloj> {
    if (sincronizando) return sincronizando;
    sincronizando = (async () => {
      const simulado = relojDeDesarrollo();
      const nuevo =
        simulado ??
        (await sincronizarReloj({
          urlServidor: import.meta.env.BASE_URL,
          ...(dev?.simularMs !== undefined ? { simularMs: dev.simularMs } : {}),
        }));
      reloj = nuevo;
      fijarRelojVigente(nuevo);
      ultimaSync = performance.now();
      programarMedianoche();
      pintarTodo();
      return nuevo;
    })().finally(() => {
      sincronizando = null;
    });
    return sincronizando;
  }

  // ── Viñetas ──────────────────────────────────────────────────
  function serieDe(dia: number): Serie | null {
    if (!reloj?.verificado || retenidos.has(dia) || dia === DIA_SELLADO) return null;
    const ms = faltaParaDia(dia, reloj.ahoraMs());
    if (ms === null || ms <= 0) return null;
    const distancia = Math.ceil(ms / DIA_MS);
    const hoy = reloj.hoy();
    let adelantados = 0;
    for (const d of leidas()) {
      if (!diaDisponible(d, hoy)) adelantados++;
    }
    // La edición extraordinaria cuesta lo mismo que el último día de Adviento.
    return serieParaAdelantar(distancia, adelantados, Math.min(dia, DIAS_CALENDARIO));
  }

  function explicarBoceto(boton: HTMLButtonElement, dia: number, porTeclado = false): void {
    const principal = `Todavía en boceto. Se entinta el ${dia} de diciembre.`;
    let plazo = '';
    if (!reloj) plazo = 'Estoy comprobando la fecha de hoy…';
    else if (reloj.fuente === 'ninguna') plazo = 'No pude comprobar la fecha: revisa tu conexión y pulsa «Reintentar».';
    else if (!reloj.verificado) plazo = 'Sin conexión no puedo saber si ya llegó.';
    else {
      const ms = faltaParaDia(dia, reloj.ahoraMs());
      if (ms !== null && ms > 0) plazo = cuantoFalta(ms);
    }
    const serie = serieDe(dia);
    const extras: { oferta?: string; accion?: { texto: string; alPulsar: () => void; enfocar?: boolean } } = {};
    if (serie) {
      let oferta = `¿No quieres esperar? Gana ${serie.rondas} retos seguidos`;
      oferta += serie.factor < 1 ? ', con menos tiempo, y ábrelo ya.' : ' y ábrelo ya.';
      extras.oferta = oferta;
      extras.accion = {
        texto: '¡Adelantarlo!',
        alPulsar: () => void adelantar(boton, dia),
        ...(porTeclado ? { enfocar: true } : {}),
      };
    }
    cartela.mostrar(boton, { principal, plazo, ...extras });
  }

  async function adelantar(boton: HTMLButtonElement, dia: number): Promise<void> {
    cartela.ocultar();
    if (leidas().has(dia)) return;
    if (dia === DIA_SELLADO) return pulsar(boton);
    if (!reloj || performance.now() - ultimaSync > CINCO_MINUTOS) {
      boton.setAttribute('aria-busy', 'true');
      try {
        await sincronizar();
      } finally {
        boton.removeAttribute('aria-busy');
      }
    }
    if (estadoDe(dia, leidas()) !== 'boceto') {
      await pulsar(boton, false);
      return;
    }
    const serie = serieDe(dia);
    if (!serie) {
      explicarBoceto(boton, dia);
      return;
    }
    await retos.abrir(dia, boton, { serie });
  }

  async function pulsar(boton: HTMLButtonElement, porTeclado = false): Promise<void> {
    const dia = Number(boton.dataset.dia);
    if (boton.dataset.imprimiendo || boton.getAttribute('aria-busy') === 'true') return;
    const estado = boton.dataset.estado as Estado;

    if (estado === 'leida') {
      cartela.ocultar();
      lector.abrir(dia, boton);
      return;
    }
    if (dia === DIA_SELLADO) {
      cartela.ocultar();
      sellado.abrir(boton);
      return;
    }
    if (secretos.has(dia)) {
      const oculto = dia === DIA_OCULTO;
      cartela.mostrar(boton, { principal: oculto ? OCULTA : DIBUJANDOSE, plazo: oculto ? OCULTA_PLAZO : DIBUJANDOSE_PLAZO });
      return;
    }
    if (estado === 'boceto') {
      explicarBoceto(boton, dia, porTeclado);
      return;
    }
    if (retenidos.has(dia)) {
      cartela.mostrar(boton, { principal: RETENIDA, plazo: '' });
      return;
    }

    cartela.ocultar();
    if (!reloj || performance.now() - ultimaSync > CINCO_MINUTOS) {
      boton.setAttribute('aria-busy', 'true');
      try {
        await sincronizar();
      } finally {
        boton.removeAttribute('aria-busy');
      }
      if (estadoDe(dia, leidas()) === 'boceto') {
        explicarBoceto(boton, dia, porTeclado);
        return;
      }
    }
    await retos.abrir(dia, boton);
  }

  async function alGanar(dia: number, boton: HTMLElement): Promise<void> {
    if (reloj?.verificado) {
      const h = reloj.hoy();
      if (h) registrarApertura(dia, h);
    }
    boton.focus({ preventScroll: true });
    await imprimirVineta(boton);
    pintarTodo();
    if (typeof cuentaEl.animate === 'function' && !movimientoReducido()) {
      cuentaEl.animate([{ transform: 'scale(1.18)', color: 'var(--rojo-tinta)' }, { transform: 'scale(1)' }], {
        duration: 420,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
    }
    setTimeout(() => lector.abrir(dia, boton), movimientoReducido() ? 0 : 220);
  }

  // ── Escuchas ─────────────────────────────────────────────────
  atajo.addEventListener('click', (e) => {
    const boton = vinetaDeHoy();
    if (!boton) return;
    e.preventDefault();
    boton.scrollIntoView({ block: 'center', behavior: movimientoReducido() ? 'auto' : 'smooth' });
    boton.focus({ preventScroll: true });
  });

  let medida = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(medida);
    medida = requestAnimationFrame(pintarAtajo);
  });

  let evolucionando = false;

  /** La plana evoluciona: cinemática, y la edición extraordinaria queda a la vista para siempre. */
  async function evolucionar(): Promise<void> {
    if (evolucionando) return;
    evolucionando = true;
    cartela.ocultar();
    let nuevo = false;
    try {
      const { reproducirEvolucion } = await import('./evolucion');
      const despertadas = [5, 2, 9].flatMap((d) => botones.get(d) ?? []);
      await reproducirEvolucion({
        despertadas,
        suplemento: $<HTMLElement>('[data-suplemento]'),
        nuevas: [...DIAS_SUPLEMENTO, DIA_OCULTO].flatMap((d) => botones.get(d) ?? []),
        alRevelar: () => {
          nuevo = marcarHito('evolucion');
          document.documentElement.dataset.evolucion = 'si';
          pintarTodo();
        },
      });
      if (nuevo) (await import('./secretos')).anunciar('evolucion');
    } finally {
      evolucionando = false;
    }
  }

  /** Un regalo secreto: se guarda, se anuncia y se abre su carta como si fuera la de un día. */
  async function abrirRegalo(id: IdRegaloCarta, desde: HTMLElement, anunciarlo = true): Promise<void> {
    const carta = CARTA_REGALO[id];
    if (!carta || document.querySelector('dialog[open]')) return;
    cartela.ocultar();
    const nuevo = marcarHito(id);
    if (id === 'abrazo') document.documentElement.dataset.abrazo = 'si';
    const { anunciar, ocultarAviso } = await import('./secretos');
    const { lanzarCorazones } = await import('./confeti');
    if (anunciarlo) {
      anunciar(id, nuevo ? '¡Encontraste un regalo secreto!' : 'Tu regalo secreto');
      lanzarCorazones();
    }
    setTimeout(
      () => {
        ocultarAviso();
        if (!document.querySelector('dialog[open]')) lector.abrir(carta, desde);
      },
      anunciarlo && !movimientoReducido() ? 1700 : 0,
    );
  }

  // Los regalos que no salen de una secuencia llegan por evento: el abrazo y la
  // estrella fugaz (scripts/huevos.ts) y el álbum, que reabre los ya encontrados.
  document.addEventListener('regalo-secreto', (e) => {
    const { id, desdeAlbum } = (e as CustomEvent<{ id: IdRegalo; desdeAlbum?: boolean }>).detail;
    if (desdeAlbum && !tieneHito(id)) return;
    if (id === 'siete-meses') void import('./capsula').then(({ abrirCapsula }) => abrirCapsula());
    else void abrirRegalo(id, tiras, !desdeAlbum);
  });

  // Medianoche: entre las 00:00 y las 00:59 de Bogotá (hora verificada) sale una luna en la línea de fecha.
  const luna = $<HTMLButtonElement>('[data-luna]');
  luna.addEventListener('click', () => void abrirRegalo('medianoche', luna));
  function pintarLuna(): void {
    const ms = reloj?.verificado ? reloj.ahoraMs() : null;
    const hora = ms === null || ms === undefined ? -1 : new Date(ms - DESFASE_BOGOTA_MS).getUTCHours();
    luna.hidden = hora !== HORA_MEDIANOCHE;
  }
  setInterval(pintarLuna, 20_000);

  // Carta nueva (secreto del abrazo): la carta pide volver a ganar la ruleta de su día.
  document.addEventListener('jugar-carta-nueva', (e) => {
    const dia = (e as CustomEvent<number>).detail;
    const boton = botones.get(dia);
    if (!boton || retos.abierto) return;
    void retos.abrir(dia, boton, {
      alGanar: (d, desde) => {
        marcarSorpresa(d, { nueva: true });
        pintarSobres();
        sonar('campana');
        setTimeout(() => lector.abrir(d, desde), movimientoReducido() ? 0 : 220);
      },
    });
  });

  // Una sorpresa que pide ganarle a la ruleta varias veces seguidas (la inocentada del 28):
  // se cierra la carta, se juega la serie y, ganada, la sorpresa avanza a su fase y se reabre.
  document.addEventListener('jugar-ruleta-sorpresa', (e) => {
    const { dia, rondas, fase, titulo, premio } = (e as CustomEvent<{ dia: number; rondas: number; fase: number; titulo?: string; premio?: string }>).detail;
    const boton = botones.get(dia);
    if (!boton || retos.abierto) return;
    void lector.cerrar().then(() =>
      retos.abrir(dia, boton, {
        serie: { rondas, factor: 1 },
        ...(titulo ? { titulo } : {}),
        ...(premio ? { premio } : {}),
        alGanar: (d, desde) => {
          marcarSorpresa(d, { fase });
          sonar('campana');
          setTimeout(() => lector.abrir(d, desde), movimientoReducido() ? 0 : 220);
        },
      }),
    );
  });

  // La cápsula del tiempo vive en la cabecera: su icono abre el modal.
  $<HTMLButtonElement>('[data-capsula-abrir]').addEventListener('click', () => {
    void import('./capsula').then(({ abrirCapsula }) => abrirCapsula());
  });

  /** La cápsula ya desbloqueada se ve en la cabecera. */
  function regaloDeFecha(): void {
    if (tieneHito('siete-meses')) document.documentElement.dataset.capsula = 'si';
  }

  /** El sobre cerrado de las viñetas con carta nueva se quita cuando ya se leyó. */
  function pintarSobres(): void {
    for (const b of botones.values()) {
      if (b.dataset.cartaNueva !== undefined) b.toggleAttribute('data-nueva-leida', Boolean(estadoSorpresa(Number(b.dataset.dia)).nueva));
    }
  }

  function alTocarVineta(e: MouseEvent): void {
    const boton = (e.target as Element).closest<HTMLButtonElement>('button.vineta');
    if (!boton) return;
    if (evolucionando) return;
    // Cápsula del tiempo: la viñeta 29 se rompe a golpes (src/scripts/capsula-rota.ts).
    // Se puede volver a romper con la cápsula ya sacada; solo la primera vez se guarda y se anuncia.
    if (Number(boton.dataset.dia) === 29 && document.documentElement.dataset.evolucion === 'si') {
      const primera = !tieneHito('siete-meses');
      const suyo = golpear(
        boton,
        () => {
          if (primera) marcarHito('siete-meses');
          document.documentElement.dataset.capsula = 'si';
        },
        () => {
          if (primera) void import('./secretos').then(({ anunciar }) => anunciar('siete-meses', '¡Encontraste un regalo secreto!'));
        },
      );
      if (suyo) {
        cartela.ocultar();
        return;
      }
    }
    const completado = detector.tocar(Number(boton.dataset.dia), performance.now());
    if (completado === 'evolucion') {
      void evolucionar();
      return;
    }
    // Algunos regalos pasan por viñetas que solo existen tras la evolución.
    const regalo = REGALOS.find((r) => r.id === completado);
    if (regalo && (!regalo.conEvolucion || document.documentElement.dataset.evolucion === 'si')) {
      void abrirRegalo(regalo.id, boton);
      return;
    }
    void pulsar(boton, e.detail === 0);
  }
  tiras.addEventListener('click', alTocarVineta);
  tirasSuplemento.addEventListener('click', alTocarVineta);

  // El código del sorteo se pide en cuanto la mano se acerca a una viñeta jugable.
  let precargado = false;
  const precargar = (e: Event): void => {
    if (precargado) return;
    const boton = (e.target as Element).closest<HTMLElement>('button.vineta');
    if (boton && (boton.dataset.estado === 'hoy' || boton.dataset.estado === 'entintada')) {
      precargado = true;
      void import('../lib/retos/sorteo').catch(() => {
        precargado = false;
      });
    }
  };
  tiras.addEventListener('pointerover', precargar);
  tiras.addEventListener('focusin', precargar);

  reintentar.addEventListener('click', () => {
    reintentar.disabled = true;
    fechario.dataset.reloj = 'comprobando';
    fechaEl.textContent = 'Comprobando la fecha de hoy…';
    void sincronizar();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !retos.abierto) void sincronizar();
  });

  function avanzarUnDiaDesarrollo(): void {
    const ms = reloj?.ahoraMs();
    if (ms === null || ms === undefined) return;
    const siguiente = ms + DIA_MS;
    if (dev) dev = { ...dev, simularMs: siguiente };
    else if (import.meta.env.DEV) dev = { leidas: new Set(), empezar: false, sinGuardia: false, simularMs: siguiente };
    reloj = relojDeDesarrollo() ?? {
      verificado: true,
      fuente: 'memoria',
      ahoraMs: () => siguiente,
      hoy: () => fechaEnBogota(siguiente),
    };
    programarMedianoche();
    pintarTodo();
  }

  if (import.meta.env.DEV) {
    (globalThis as Record<string, unknown>).__pasarMedianoche = () => {
      avanzarUnDiaDesarrollo();
    };
    (globalThis as Record<string, unknown>).__evolucionar = () => evolucionar();
  }

  // ── Arranque ─────────────────────────────────────────────────
  pintarTodo();
  await sincronizar();
  entintadoVivo = true;
  regaloDeFecha();
  pintarSobres();

  if (dev?.evolucionar) {
    void evolucionar();
  } else if (dev?.carta) {
    const boton = botones.get(dev.carta);
    if (boton) lector.abrir(dev.carta, boton);
  } else if (dev?.abrir || dev?.aviso) {
    const hoy = Array.from(botones.values()).find((b) => b.dataset.estado === 'hoy');
    const dia = dev.abrir ?? (hoy ? Number(hoy.dataset.dia) : 1);
    const boton = botones.get(dia);
    if (boton && dia === DIA_SELLADO && boton.dataset.estado !== 'leida') {
      void pulsar(boton);
    } else if (boton && retenidos.has(dia) && boton.dataset.estado !== 'leida') {
      cartela.mostrar(boton, { principal: RETENIDA, plazo: '' });
    } else if (boton) {
      void retos.abrir(dia, boton, {
        ...(dev.empezar ? { empezar: true } : {}),
        ...(dev.aviso ? { aviso: dev.aviso } : {}),
      });
    }
  } else if (dev?.adelantar) {
    const boton = botones.get(dev.adelantar);
    if (boton) void adelantar(boton, dev.adelantar);
  } else if (dev?.cartela) {
    const boton = botones.get(dev.cartela);
    if (boton) {
      boton.scrollIntoView({ block: 'center' });
      explicarBoceto(boton, dev.cartela);
    }
  }
}
