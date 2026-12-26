/**
 * Controlador del diálogo del reto: ruleta → antesala → en curso → aviso o éxito.
 * Sortea y registra el reto, monta el lienzo, arma la guardia y cuenta los
 * intentos fallidos. Nunca escribe el texto de una pregunta en el DOM.
 */
import type { ContextoReto, Cronometro, MotivoFallo, ResultadoReto, RetoMontado } from '../lib/tipos';
import type { Serie } from '../lib/adelanto';
import type { Reto, TipoReto } from '../lib/retos/sorteo';
import { activarGuardia, ponerVelo, quitarVelo, type Guardia, type MotivoInfraccion } from '../lib/guardia';
import { leerProgreso, marcarAbierto, registrarIntentoFallido, registrarReto } from '../lib/progreso';
import { registrarSerieGanada } from '../lib/logros';
import { azarDelSistema } from '../lib/azar';
import { leerTema } from '../lib/retos/lienzo';
import { crearCronometro } from './cronometro';
import type { Ficha, RetoCargado } from './montadores';
import { movimientoReducido } from './imprenta';
import { crearRuleta, type Ruleta } from './ruleta';
import { sonar } from './sonido';

export type TipoForzado = TipoReto;
export type AvisoForzado = 'fallo' | 'tiempo' | 'trampa';

export interface OpcionesReto {
  /** Solo desarrollo: no activa la guardia (para capturas sin foco). */
  sinGuardia?: boolean;
  /** Solo desarrollo: fuerza el tipo de reto. */
  forzar?: TipoForzado;
}

export interface AperturaReto {
  /** Solo desarrollo: salta la antesala. */
  empezar?: boolean;
  /** Solo desarrollo: muestra directamente un aviso. */
  aviso?: AvisoForzado;
  /** Serie de adelanto: varias rondas y factor de tiempo. */
  serie?: Serie;
  /** Qué pasa al ganar, si no es abrir la carta del día (p. ej. ganar su carta nueva). */
  alGanar?: (dia: number, origen: HTMLElement) => void;
  /** Título del diálogo y premio de la serie, si no es adelantar el día (p. ej. la inocentada del 28). */
  titulo?: string;
  premio?: string;
}

export interface ControladorReto {
  abrir(dia: number, origen: HTMLElement, apertura?: AperturaReto): Promise<void>;
  readonly abierto: boolean;
}

type Fase = 'ruleta' | 'antesala' | 'curso' | 'aviso' | 'exito';
type TipoAviso = MotivoFallo | 'carga';

interface Sesion {
  dia: number;
  reto: Reto | null;
  cargado: RetoCargado | null;
  carga: Promise<RetoCargado | undefined> | null;
  montado: RetoMontado | null;
  guardia: Guardia | null;
  lienzo: HTMLCanvasElement | null;
  terminado: boolean;
  ronda: number;
  rondas: number;
  factor: number;
  alGanar?: (dia: number, origen: HTMLElement) => void;
  titulo?: string;
  premio?: string;
}

const COLA_SERIE = ' La serie empieza de nuevo.';

const AVISOS: Record<TipoAviso, { onomatopeya: string; titulo: string; motivo: string }> = {
  fallo: {
    onomatopeya: '¡PLAF!',
    titulo: '¡Uy! Esa no era.',
    motivo: 'La carta se hizo la difícil esta vez. Vuelve a girar: la ruleta decide el siguiente.',
  },
  tiempo: {
    onomatopeya: '¡RIIIN!',
    titulo: '¡Se acabó el tiempo!',
    motivo: 'El reloj ganó esta ronda. Vuelve a girar la ruleta y prueba otra vez.',
  },
  abandono: {
    onomatopeya: '¡FIUU!',
    titulo: 'Reto abandonado.',
    motivo: 'Tranquila, la carta sigue aquí. Cuando quieras, vuelve a girar la ruleta.',
  },
  trampa: {
    onomatopeya: '¡ZAS!',
    titulo: '¡Intento anulado!',
    motivo: 'Para ganar la carta hay que quedarse en la viñeta hasta el final.',
  },
  carga: {
    onomatopeya: '¡CRAC!',
    titulo: 'No pude preparar el reto.',
    motivo: 'Revisa tu conexión y vuelve a intentarlo. Este intento no cuenta.',
  },
};

const INFRACCION: Record<MotivoInfraccion, string> = {
  'salio-de-pantalla': 'Saliste de la pantalla durante el reto.',
  'perdio-foco': 'La ventana perdió el foco.',
  captura: 'Nada de capturas de pantalla.',
};

function tituloDe(reto: Reto, ficha: Ficha | null): string {
  // El nombre de cada minijuego sale solo de su FICHA; mientras llega, un rótulo neutro.
  if (reto.tipo === 'minijuego') return ficha?.nombre || 'Reto del día';
  return reto.categoria === 'matematicas' ? 'Matemáticas' : 'Cultura general';
}

function coincide(reto: Reto, forzar: TipoForzado): boolean {
  return reto.tipo === 'minijuego' ? reto.juego === forzar : reto.categoria === forzar;
}

function tipoDe(reto: Reto): TipoReto {
  return reto.tipo === 'minijuego' ? reto.juego : reto.categoria;
}

function limitesSerie(serie?: Serie): { rondas: number; factor: number } {
  return {
    rondas: Math.min(9, Math.max(1, serie?.rondas ?? 1)),
    factor: Math.min(1, Math.max(0.5, serie?.factor ?? 1)),
  };
}

function cronometroConFactor(base: Cronometro, factor: number): Cronometro {
  if (factor === 1) return base;
  return {
    iniciar(seg, alAgotar) {
      base.iniciar(Math.max(5, Math.round(seg * factor)), alAgotar);
    },
    detener: () => base.detener(),
    restante: () => base.restante(),
  };
}

export function crearControladorReto(
  dialogo: HTMLDialogElement,
  alGanar: (dia: number, origen: HTMLElement) => void,
  opciones: OpcionesReto = {},
): ControladorReto {
  const q = <T extends Element>(sel: string): T => dialogo.querySelector<T>(sel)!;
  const diaEl = q<HTMLElement>('[data-reto-dia]');
  const tituloEl = q<HTMLElement>('[data-reto-titulo]');
  const etiquetaEl = q<HTMLElement>('[data-reto-etiqueta]');
  const tiempoEl = q<HTMLElement>('[data-reto-tiempo]');
  const reglaEl = q<HTMLElement>('[data-reto-regla]');
  const empezarBtn = q<HTMLButtonElement>('[data-accion="empezar"]');
  const empezarTexto = q<HTMLElement>('[data-empezar-texto]');
  const contenedor = q<HTMLElement>('[data-contenedor]');
  const marcoLienzo = q<HTMLElement>('[data-marco-lienzo]');
  const instruccion = q<HTMLElement>('[data-instruccion]');
  const onomatopeya = q<HTMLElement>('[data-onomatopeya]');
  const avisoTitulo = q<HTMLElement>('[data-aviso-titulo]');
  const avisoMotivo = q<HTMLElement>('[data-aviso-motivo]');
  const otroBtn = q<HTMLButtonElement>('[data-accion="otro"]');
  const otroTexto = q<HTMLElement>('[data-otro-texto]');
  const exitoEl = q<HTMLElement>('[data-exito]');
  const serieEl = q<HTMLElement>('[data-serie]');
  const serieTexto = q<HTMLElement>('[data-serie-texto]');
  const serieCasillas = q<HTMLElement>('[data-serie-casillas]');
  const ruletaRaiz = q<HTMLElement>('[data-ruleta]');
  const ruletaLinea = q<HTMLElement>('[data-ruleta-linea]');
  const ruletaResultado = q<HTMLElement>('[data-ruleta-resultado]');
  const ruletaAcciones = q<HTMLElement>('[data-ruleta-acciones]');
  const girarBtn = q<HTMLButtonElement>('[data-accion="girar"]');

  const ruleta: Ruleta = crearRuleta(ruletaRaiz);
  const cronometro = crearCronometro({
    raiz: q<HTMLElement>('[data-crono]'),
    cifra: q<HTMLElement>('[data-crono-cifra]'),
    tinta: q<HTMLElement>('[data-crono-tinta]'),
  });

  let fase: Fase = 'ruleta';
  let sesion: Sesion | null = null;
  let origen: HTMLElement | null = null;
  let ultimoAviso: TipoAviso | null = null;
  let cerrandoPorExito = false;
  let rondaSerieAnterior = 0;
  let seriePerdidaAlcanzado: number | null = null;

  function vistoSerie(): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'reto__serie-visto');
    svg.setAttribute('viewBox', '0 0 12 10');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M1 5 L4.5 8.5 L11 1');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'var(--tinta)');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function ponerFase(f: Fase, motivo?: TipoAviso): void {
    fase = f;
    dialogo.dataset.fase = f;
    if (motivo) dialogo.dataset.motivo = motivo;
    else delete dialogo.dataset.motivo;
  }

  function prepararBotonEmpezar(listo: boolean, texto: string): void {
    empezarBtn.disabled = !listo;
    empezarTexto.textContent = texto;
  }

  /** Detiene todo lo que corre en un reto. No quita el velo. */
  function desmontar(s: Sesion): void {
    cronometro.detener();
    s.guardia?.desactivar();
    s.guardia = null;
    if (s.montado) {
      try {
        s.montado.destruir();
      } catch {
        /* el reto ya estaba desmontado */
      }
      s.montado = null;
    }
    if (s.lienzo) s.lienzo.tabIndex = -1;
  }

  function limpiarJuego(): void {
    quitarVelo(contenedor);
    marcoLienzo.replaceChildren();
    instruccion.textContent = '';
    cronometro.reiniciar();
  }

  function crearLienzo(): HTMLCanvasElement {
    const lienzo = document.createElement('canvas');
    lienzo.className = 'reto__lienzo';
    lienzo.tabIndex = 0;
    lienzo.setAttribute('role', 'application');
    lienzo.setAttribute('aria-label', 'Reto del día: se muestra solo de forma visual');
    return lienzo;
  }

  async function sortear(): Promise<Reto> {
    const { sortearReto } = await import('../lib/retos/sorteo');
    const p = leerProgreso();
    if (!opciones.forzar) return sortearReto(azarDelSistema, { ultimoReto: p.ultimoReto, vistos: p.vistos });
    const historial = { ultimoReto: null, vistos: p.vistos };
    let reto = sortearReto(azarDelSistema, historial);
    for (let i = 0; i < 400 && !coincide(reto, opciones.forzar); i++) reto = sortearReto(azarDelSistema, historial);
    return reto;
  }

  function actualizarBotonesCerrar(s: Sesion): void {
    const texto = s.rondas > 1 && s.ronda > 1 ? 'Dejar la serie' : 'Ahora no';
    dialogo.querySelectorAll<HTMLButtonElement>('button[data-accion="cerrar"]').forEach((b) => {
      b.textContent = texto;
    });
  }

  function pintarSerie(s: Sesion, victoriaFinal = false): void {
    if (s.rondas <= 1) {
      serieEl.hidden = true;
      serieEl.classList.remove('reto__serie--perdida');
      rondaSerieAnterior = 0;
      return;
    }
    serieEl.hidden = false;
    const perdida = seriePerdidaAlcanzado;
    if (perdida !== null) {
      serieEl.classList.add('reto__serie--perdida');
      serieTexto.textContent = `Llegaste al reto ${perdida} de ${s.rondas}`;
    } else {
      serieEl.classList.remove('reto__serie--perdida');
      serieTexto.textContent = victoriaFinal ? `Reto ${s.rondas} de ${s.rondas}` : `Reto ${s.ronda} de ${s.rondas}`;
    }
    const imprimir = !perdida && s.ronda > rondaSerieAnterior && rondaSerieAnterior > 0 ? s.ronda - 1 : 0;
    serieCasillas.replaceChildren();
    for (let i = 1; i <= s.rondas; i++) {
      const c = document.createElement('span');
      c.className = 'reto__serie-casilla';
      const ganada = victoriaFinal ? true : perdida ? i < perdida : i < s.ronda;
      const actual = !victoriaFinal && !perdida && i === s.ronda;
      if (ganada) {
        c.classList.add('reto__serie-casilla--ganada');
        c.appendChild(vistoSerie());
        if (victoriaFinal) c.classList.add('reto__serie-casilla--sin-estampa');
      } else if (actual) c.classList.add('reto__serie-casilla--actual');
      else c.classList.add('reto__serie-casilla--pendiente');
      if (imprimir === i) c.classList.add('reto__serie-casilla--imprime');
      const num = document.createElement('span');
      num.className = 'reto__serie-num';
      num.textContent = String(i);
      num.setAttribute('aria-hidden', 'true');
      c.appendChild(num);
      serieCasillas.appendChild(c);
    }
    if (!perdida) rondaSerieAnterior = s.ronda;
  }

  function lineaRuleta(s: Sesion): string {
    if (s.rondas <= 1) return 'Gira la ruleta: el reto que salga es el que te toca.';
    if (s.ronda === 1) {
      let t = `Gana ${s.rondas} retos seguidos`;
      if (s.factor < 1) t += ', con menos tiempo del normal,';
      t += ` ${s.premio ?? 'y abres este día antes de tiempo'}. Si pierdes uno o sales, la serie empieza de nuevo.`;
      return t;
    }
    return `¡Vas bien! Gira para el reto ${s.ronda} de ${s.rondas}.`;
  }

  function tituloDialogo(s: Sesion): string {
    return s.titulo ?? (s.rondas > 1 ? `Adelantar el día ${s.dia}` : `Reto del día ${s.dia}`);
  }

  function reiniciarRuletaUi(): void {
    ruletaResultado.hidden = true;
    ruletaResultado.textContent = '';
    delete ruletaResultado.dataset.tipo;
    ruletaAcciones.hidden = false;
    girarBtn.hidden = false;
  }

  /** Las preguntas se presentan con sus propios datos; los minijuegos, con su FICHA cuando llega. */
  function rellenarAntesala(s: Sesion, reto: Reto, ficha: Ficha | null): void {
    tituloEl.textContent = tituloDe(reto, ficha);
    etiquetaEl.textContent = reto.tipo === 'pregunta' ? reto.pregunta.etiqueta : '';
    etiquetaEl.hidden = !etiquetaEl.textContent;
    reglaEl.textContent = reto.tipo === 'minijuego' ? (ficha?.regla ?? '') : '';
    reglaEl.hidden = !reglaEl.textContent;
    const base = reto.tipo === 'pregunta' ? reto.pregunta.segundos : ficha?.segundos;
    const segundos =
      typeof base === 'number' && base > 0
        ? s.factor === 1
          ? base
          : Math.max(5, Math.round(base * s.factor))
        : null;
    if (typeof segundos === 'number') {
      const cifra = document.createElement('span');
      cifra.className = 'globo__tiempo';
      cifra.textContent = String(segundos);
      tiempoEl.replaceChildren('Tienes ', cifra, reto.tipo === 'pregunta' ? ' segundos para responder.' : ' segundos.');
    } else {
      tiempoEl.textContent = reto.tipo === 'minijuego' && !ficha ? 'Preparando el juego…' : 'El reloj arranca en cuanto empiece el juego.';
    }
  }

  async function prepararAntesala(s: Sesion): Promise<void> {
    if (s !== sesion || !s.reto || !dialogo.open) return;
    limpiarJuego();
    ponerFase('antesala');
    s.terminado = false;
    pintarSerie(s);
    actualizarBotonesCerrar(s);
    tituloEl.textContent = tituloDialogo(s);
    rellenarAntesala(s, s.reto, s.cargado?.ficha ?? null);
    if (!s.cargado) {
      prepararBotonEmpezar(false, 'Preparando…');
      let cargado: RetoCargado | undefined;
      try {
        if (s.carga) {
          cargado = await s.carga;
        } else {
          const { cargarReto } = await import('./montadores');
          cargado = await cargarReto(s.reto, s.dia);
        }
      } catch {
        s.carga = null;
        if (s === sesion) mostrarAviso(s, 'carga');
        return;
      }
      if (s !== sesion || !s.reto) return;
      if (!cargado) {
        s.carga = null;
        if (s === sesion) mostrarAviso(s, 'carga');
        return;
      }
      s.cargado = cargado;
      s.carga = null;
    }
    rellenarAntesala(s, s.reto, s.cargado.ficha);
    prepararBotonEmpezar(true, '¡Empezar!');
    empezarBtn.focus({ preventScroll: true });
  }

  async function girar(s: Sesion, instantaneo = false): Promise<void> {
    if (s !== sesion || fase !== 'ruleta' || s.reto || !dialogo.open) return;
    girarBtn.disabled = true;
    girarBtn.hidden = true;
    let reto: Reto;
    try {
      reto = await sortear();
    } catch {
      reiniciarRuletaUi();
      girarBtn.disabled = false;
      girarBtn.hidden = false;
      if (s === sesion) mostrarAviso(s, 'carga');
      return;
    }
    if (s !== sesion || !dialogo.open) return;
    s.reto = reto;
    registrarReto(reto.id);
    s.cargado = null;
    s.carga = import('./montadores')
      .then((m) => m.cargarReto(reto, s.dia))
      .catch(() => undefined);
    const tipo = tipoDe(reto);
    try {
      const enSerie = s.rondas > 1;
      await ruleta.girarHasta(tipo, instantaneo || movimientoReducido(), {
        duracionMs: enSerie && s.ronda > 1 ? 2200 : 3800,
        vueltas: enSerie && s.ronda > 1 ? 2 : 4,
      });
    } catch {
      ruleta.detener();
    }
    girarBtn.hidden = false;
    if (s !== sesion || s.reto !== reto || !dialogo.open) return;
    const rotulo = ruleta.rotuloSelloDe(tipo);
    ruletaResultado.textContent = `¡${rotulo}!`;
    ruletaResultado.dataset.tipo = tipo;
    ruletaLinea.textContent = 'Te tocó:';
    ruletaResultado.hidden = false;
    const espera = instantaneo ? 0 : movimientoReducido() ? 500 : 950;
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    if (s !== sesion || s.reto !== reto || !dialogo.open) return;
    await prepararAntesala(s);
  }

  /** Ruleta nueva, o antesala de reintento con el mismo reto (`repetir`). */
  async function presentar(s: Sesion, repetir = false): Promise<void> {
    limpiarJuego();
    ultimoAviso = null;
    seriePerdidaAlcanzado = null;
    pintarSerie(s);
    actualizarBotonesCerrar(s);
    tituloEl.textContent = tituloDialogo(s);

    if (repetir && s.reto) {
      await prepararAntesala(s);
      return;
    }

    s.reto = null;
    s.cargado = null;
    s.carga = null;
    s.terminado = false;
    ponerFase('ruleta');
    ruleta.preparar();
    reiniciarRuletaUi();
    ruletaLinea.textContent = lineaRuleta(s);
    girarBtn.disabled = false;
    girarBtn.focus({ preventScroll: true });
  }

  async function empezar(s: Sesion): Promise<void> {
    if (s !== sesion || fase !== 'antesala' || !s.reto || !s.cargado || !dialogo.open) return;
    const montar = s.cargado.montar;

    ponerFase('curso');
    const lienzo = crearLienzo();
    marcoLienzo.replaceChildren(lienzo);
    s.lienzo = lienzo;
    s.terminado = false;
    instruccion.textContent = '';
    cronometro.reiniciar();
    lienzo.focus({ preventScroll: true });

    if (!opciones.sinGuardia) {
      s.guardia = activarGuardia({ contenedor, alInfringir: (motivo) => infringir(s, motivo) });
    }

    const contexto: ContextoReto = {
      lienzo,
      tema: leerTema(lienzo),
      azar: azarDelSistema,
      cronometro: cronometroConFactor(cronometro, s.factor),
      anunciar: (mensaje) => {
        if (s === sesion && !s.terminado) instruccion.textContent = mensaje;
      },
      alTerminar: (resultado) => terminar(s, resultado),
    };

    try {
      const montado = montar(contexto);
      if (s.terminado || s !== sesion) {
        montado.destruir();
      } else {
        s.montado = montado;
      }
    } catch {
      if (s === sesion && !s.terminado) {
        s.terminado = true;
        desmontar(s);
        mostrarAviso(s, 'carga');
      }
    }
  }

  function reiniciarSerieSiAplica(s: Sesion, tipo: TipoAviso): void {
    if (tipo !== 'carga' && s.rondas > 1) s.ronda = 1;
  }

  function terminar(s: Sesion, resultado: ResultadoReto): void {
    if (s !== sesion || s.terminado) return;
    s.terminado = true;
    desmontar(s);
    if (resultado.superado) {
      if (s.ronda < s.rondas) {
        s.ronda++;
        ponerFase('exito');
        pintarSerie(s);
        exitoEl.textContent = '¡Bien!';
        sonar('acierto');
        setTimeout(
          () => {
            if (s !== sesion || !dialogo.open) return;
            void presentar(s);
          },
          movimientoReducido() ? 700 : 1100,
        );
        return;
      }
      celebrar(s);
    } else {
      registrarIntentoFallido(s.dia);
      mostrarAviso(s, resultado.motivo);
    }
  }

  function infringir(s: Sesion, motivo: MotivoInfraccion): void {
    if (s !== sesion || s.terminado) return;
    s.terminado = true;
    desmontar(s);
    registrarIntentoFallido(s.dia);
    mostrarAviso(s, 'trampa', motivo);
  }

  function abandonar(s: Sesion): void {
    if (s !== sesion || s.terminado || fase !== 'curso') return;
    s.terminado = true;
    desmontar(s);
    registrarIntentoFallido(s.dia);
  }

  function motivoAviso(
    s: Sesion,
    tipo: TipoAviso,
    base: string,
    infraccion?: MotivoInfraccion,
    omitirColaSerie = false,
  ): string {
    let t = infraccion ? `${INFRACCION[infraccion]} ${base}` : base;
    if (tipo !== 'carga' && s.rondas > 1 && !omitirColaSerie) t += COLA_SERIE;
    return t;
  }

  function mostrarAviso(s: Sesion, tipo: TipoAviso, infraccion?: MotivoInfraccion): void {
    if (s !== sesion) return;
    const alcanzado = tipo !== 'carga' && s.rondas > 1 ? s.ronda : null;
    reiniciarSerieSiAplica(s, tipo);
    seriePerdidaAlcanzado = alcanzado;
    pintarSerie(s);
    const aviso = AVISOS[tipo];
    ultimoAviso = tipo;
    ponerFase('aviso', tipo);
    onomatopeya.textContent = aviso.onomatopeya;
    sonar('sello');
    if (tipo === 'fallo' || tipo === 'tiempo' || tipo === 'trampa') sonar('fallo');
    avisoTitulo.textContent = aviso.titulo;
    // El marcador dice hasta dónde llegó; el motivo dice, además, que la serie se reinicia.
    avisoMotivo.textContent = motivoAviso(s, tipo, aviso.motivo, infraccion);
    otroTexto.textContent = tipo === 'carga' ? 'Reintentar' : 'Otro reto';
    otroBtn.disabled = false;
    otroBtn.focus({ preventScroll: true });
    // Perder de verdad (no abandonar ni anular) tiene premio: src/scripts/navidad/disparadores.ts.
    if (tipo === 'fallo' || tipo === 'tiempo') document.dispatchEvent(new CustomEvent('reto-perdido', { detail: s.dia }));
  }

  function cerrarTrasExito(s: Sesion): void {
    setTimeout(
      () => {
        if (s !== sesion || !dialogo.open) return;
        cerrandoPorExito = true;
        const desde = origen;
        dialogo.close();
        if (desde) (s.alGanar ?? alGanar)(s.dia, desde);
      },
      movimientoReducido() ? 700 : 1150,
    );
  }

  function estamparSerieVictoria(alListo: () => void): void {
    const casillas = [...serieCasillas.querySelectorAll<HTMLElement>('.reto__serie-casilla--sin-estampa')];
    const reducido = movimientoReducido();
    const estampar = (c: HTMLElement): void => {
      c.classList.remove('reto__serie-casilla--sin-estampa');
      c.classList.add('reto__serie-casilla--imprime');
    };
    if (reducido || casillas.length === 0) {
      casillas.forEach(estampar);
      alListo();
      return;
    }
    let i = 0;
    const paso = (): void => {
      if (i >= casillas.length) {
        alListo();
        return;
      }
      estampar(casillas[i]!);
      i++;
      setTimeout(paso, 80);
    };
    paso();
  }

  function celebrar(s: Sesion): void {
    const ultimaDeSerie = s.rondas > 1;
    ponerFase('exito');
    if (ultimaDeSerie) {
      pintarSerie(s, true);
      exitoEl.textContent = '¡ADELANTADO!';
      sonar('campana');
      estamparSerieVictoria(() => {
        if (s !== sesion || !dialogo.open) return;
        exitoEl.textContent = '¡Lo lograste!';
        marcarAbierto(s.dia);
        registrarSerieGanada(s.rondas);
        cerrarTrasExito(s);
      });
      return;
    }
    marcarAbierto(s.dia);
    exitoEl.textContent = '¡Lo lograste!';
    sonar('acierto');
    cerrarTrasExito(s);
  }

  // Solo desarrollo: gana el reto en curso desde la consola, para probar series enteras sin jugarlas.
  if (import.meta.env.DEV) {
    (globalThis as Record<string, unknown>).__ganarReto = () => {
      if (sesion && fase === 'curso') terminar(sesion, { superado: true });
    };
  }

  // ── Acciones ────────────────────────────────────────────────
  dialogo.addEventListener('click', (e) => {
    const boton = (e.target as Element).closest<HTMLButtonElement>('button[data-accion]');
    if (!boton || boton.disabled || !sesion) return;
    const s = sesion;
    switch (boton.dataset.accion) {
      case 'empezar':
        void empezar(s);
        break;
      case 'abandonar':
        abandonar(s);
        mostrarAviso(s, 'abandono');
        break;
      case 'otro':
        otroBtn.disabled = true;
        void presentar(s, ultimoAviso === 'carga');
        break;
      case 'girar':
        void girar(s);
        break;
      case 'cerrar':
        dialogo.close();
        break;
    }
  });

  ruletaRaiz.addEventListener('click', () => {
    if (ruleta.girando()) {
      ruleta.acelerarGiro();
      return;
    }
    if (!sesion || fase !== 'ruleta' || sesion.reto || girarBtn.disabled) return;
    void girar(sesion);
  });

  // Escape: abandono en curso; éxito final o intermedio de serie no cierra.
  dialogo.addEventListener('cancel', (e) => {
    if (fase === 'exito') {
      e.preventDefault();
      return;
    }
    if (sesion && fase === 'curso') abandonar(sesion);
  });

  dialogo.addEventListener('close', () => {
    const s = sesion;
    ruleta.detener();
    if (s) {
      if (fase === 'curso') abandonar(s);
      desmontar(s);
    }
    sesion = null;
    limpiarJuego();
    ponerFase('ruleta');
    if (!cerrandoPorExito) origen?.focus({ preventScroll: true });
    cerrandoPorExito = false;
  });

  async function abrir(dia: number, desde: HTMLElement, apertura: AperturaReto = {}): Promise<void> {
    if (dialogo.open) return;
    origen = desde;
    const { rondas, factor } = limitesSerie(apertura.serie);
    const s: Sesion = {
      dia,
      reto: null,
      cargado: null,
      carga: null,
      montado: null,
      guardia: null,
      lienzo: null,
      terminado: false,
      ronda: 1,
      rondas,
      factor,
      ...(apertura.alGanar ? { alGanar: apertura.alGanar } : {}),
      ...(apertura.titulo ? { titulo: apertura.titulo } : {}),
      ...(apertura.premio ? { premio: apertura.premio } : {}),
    };
    rondaSerieAnterior = 0;
    seriePerdidaAlcanzado = null;
    sesion = s;
    diaEl.textContent = String(dia);
    tiempoEl.textContent = '';
    etiquetaEl.hidden = true;
    reglaEl.hidden = true;
    dialogo.showModal();
    await presentar(s);

    if ((apertura.empezar || apertura.aviso) && s === sesion) {
      await girar(s, true);
    }

    if (apertura.aviso && s === sesion && s.reto) {
      // Solo desarrollo: enseñar un aviso sin contar ningún intento.
      if (apertura.aviso === 'trampa') {
        ponerFase('curso');
        marcoLienzo.replaceChildren(crearLienzo());
        instruccion.textContent = '';
        ponerVelo(contenedor);
        s.terminado = true;
        mostrarAviso(s, 'trampa', 'salio-de-pantalla');
      } else {
        s.terminado = true;
        mostrarAviso(s, apertura.aviso);
      }
      return;
    }
    if (apertura.empezar && s === sesion && s.reto && s.cargado) await empezar(s);
  }

  return {
    abrir,
    get abierto() {
      return dialogo.open;
    },
  };
}
