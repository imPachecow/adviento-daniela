/**
 * Sonidos de imprenta sintetizados con Web Audio (sin archivos de audio).
 * Este módulo es la única puerta: el resto del código solo llama a sonar('…')
 * y nunca falla si el navegador no tiene audio o está silenciado.
 *
 * Contrato (lo usan ruleta, reto, imprenta, carta, sorpresas y álbum):
 *   clavija  → la aguja de la ruleta pasa una clavija (muy corto, seco)
 *   sello    → una onomatopeya o un sello cae sobre el papel (golpe grave)
 *   acierto  → reto superado (dos notas ascendentes, breves)
 *   fallo    → reto perdido o tiempo agotado (nota descendente apagada)
 *   plancha  → una plancha de color entra en la prensa (chac metálico)
 *   papel    → se abre o se pasa una hoja (soplo de ruido filtrado)
 *   campana  → el día se abre del todo o se gana una serie (campanita)
 *   rascar   → rasca y gana (ruido corto, se llama en ráfagas)
 *   retumbo  → la imprenta entera se sacude (grave, largo)
 *   rotativa → un golpe de la máquina en marcha (se llama en ráfagas)
 *   misterio → aparece algo que no estaba en ningún calendario (acorde que brilla)
 */
export type Efecto =
  | 'clavija'
  | 'sello'
  | 'acierto'
  | 'fallo'
  | 'plancha'
  | 'papel'
  | 'campana'
  | 'rascar'
  | 'retumbo'
  | 'rotativa'
  | 'misterio';

const CLAVE = 'adviento-daniela:sonido';
const PICO = 0.25;

let ctx: AudioContext | null = null;
let enganchado = false;
let ultimaClavija = 0;
let ultimoRascar = 0;

function leerPreferencia(): boolean {
  try {
    const v = localStorage.getItem(CLAVE);
    if (v === 'no') return false;
    if (v === 'si') return true;
  } catch {
    /* sin almacenamiento */
  }
  return true;
}

let activo = leerPreferencia();

function sesionAmbient(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
  } catch {
    /* no disponible */
  }
}

function asegurarContexto(): AudioContext | null {
  try {
    if (!ctx) return null;
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function engancharPrimerGesto(): void {
  if (enganchado) return;
  enganchado = true;
  const una = (): void => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        sesionAmbient();
      }
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      /* sin audio */
    }
    document.removeEventListener('pointerdown', una, true);
    document.removeEventListener('keydown', una, true);
  };
  document.addEventListener('pointerdown', una, true);
  document.addEventListener('keydown', una, true);
}

engancharPrimerGesto();

/** ¿El sonido está activo en este dispositivo? */
export function sonidoActivo(): boolean {
  return activo;
}

/** Alterna preferencia; devuelve el estado nuevo. */
export function alternarSonido(): boolean {
  activo = !activo;
  try {
    localStorage.setItem(CLAVE, activo ? 'si' : 'no');
  } catch {
    /* sin almacenamiento */
  }
  return activo;
}

function envolvente(
  c: AudioContext,
  g: GainNode,
  at: number,
  pico: number,
  sost: number,
  rel: number,
  t0 = c.currentTime,
): void {
  const p = Math.max(pico, 0.0001);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(p, t0 + at);
  g.gain.setValueAtTime(p, t0 + at + sost);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + sost + rel);
}

function burstRuido(
  c: AudioContext,
  dur: number,
  freq: number,
  pico: number,
  at: number,
  rel: number,
  tipo: BiquadFilterType = 'bandpass',
): void {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const datos = buf.getChannelData(0)!;
  for (let i = 0; i < n; i++) datos[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = tipo;
  f.frequency.value = freq;
  f.Q.value = tipo === 'bandpass' ? 0.9 : 0.5;
  const g = c.createGain();
  envolvente(c, g, at, pico, 0, rel);
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start();
  src.stop(c.currentTime + dur + 0.05);
}

function tono(
  c: AudioContext,
  freq: number,
  dur: number,
  pico: number,
  at: number,
  sost: number,
  rel: number,
  tipo: OscillatorType = 'sine',
  t0 = c.currentTime,
): void {
  const o = c.createOscillator();
  o.type = tipo;
  o.frequency.value = freq;
  const g = c.createGain();
  envolvente(c, g, at, pico, sost, rel, t0);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + Math.max(at + sost + rel, dur) + 0.02);
}

function fxClavija(c: AudioContext): void {
  tono(c, 920, 0.028, PICO * 0.35, 0.002, 0.004, 0.02, 'triangle');
  burstRuido(c, 0.022, 2400, PICO * 0.2, 0.001, 0.018, 'highpass');
}

function fxSello(c: AudioContext): void {
  burstRuido(c, 0.12, 180, PICO * 0.55, 0.004, 0.1, 'lowpass');
  tono(c, 95, 0.14, PICO * 0.7, 0.003, 0.02, 0.11, 'sine');
  burstRuido(c, 0.05, 800, PICO * 0.15, 0.002, 0.04);
}

function fxAcierto(c: AudioContext): void {
  const t = c.currentTime;
  tono(c, 392, 0.11, PICO * 0.45, 0.01, 0.03, 0.06, 'sine', t);
  tono(c, 523.25, 0.14, PICO * 0.5, 0.01, 0.04, 0.08, 'sine', t + 0.09);
}

function fxFallo(c: AudioContext): void {
  tono(c, 220, 0.22, PICO * 0.4, 0.02, 0.05, 0.14, 'sine');
  const t = c.currentTime + 0.06;
  tono(c, 165, 0.2, PICO * 0.28, 0.02, 0.03, 0.14, 'triangle', t);
}

function fxPlancha(c: AudioContext): void {
  burstRuido(c, 0.08, 420, PICO * 0.35, 0.002, 0.06);
  tono(c, 640, 0.09, PICO * 0.3, 0.003, 0.01, 0.07, 'square');
}

function fxPapel(c: AudioContext): void {
  burstRuido(c, 0.28, 1200, PICO * 0.22, 0.04, 0.22, 'highpass');
  burstRuido(c, 0.2, 600, PICO * 0.12, 0.06, 0.12, 'bandpass');
}

function fxCampana(c: AudioContext): void {
  const t = c.currentTime;
  const parciales = [
    { f: 784, p: PICO * 0.38 },
    { f: 1175, p: PICO * 0.22 },
    { f: 1568, p: PICO * 0.14 },
  ];
  for (const { f, p } of parciales) {
    tono(c, f, 0.85, p, 0.008, 0.12, 0.7, 'sine', t);
  }
  tono(c, 392, 0.5, PICO * 0.18, 0.01, 0.08, 0.4, 'triangle', t + 0.05);
}

function fxRascar(c: AudioContext): void {
  burstRuido(c, 0.045, 2800, PICO * 0.28, 0.002, 0.038, 'highpass');
  burstRuido(c, 0.035, 900, PICO * 0.12, 0.003, 0.028);
}

function fxRetumbo(c: AudioContext): void {
  burstRuido(c, 1.1, 90, PICO * 0.7, 0.08, 0.95, 'lowpass');
  tono(c, 48, 1.1, PICO * 0.8, 0.06, 0.3, 0.7, 'sine');
  tono(c, 72, 0.9, PICO * 0.35, 0.1, 0.2, 0.6, 'triangle', c.currentTime + 0.05);
}

function fxRotativa(c: AudioContext): void {
  burstRuido(c, 0.07, 300, PICO * 0.4, 0.002, 0.06, 'lowpass');
  tono(c, 130, 0.07, PICO * 0.35, 0.002, 0.01, 0.05, 'square');
  burstRuido(c, 0.03, 3200, PICO * 0.1, 0.001, 0.025, 'highpass');
}

function fxMisterio(c: AudioContext): void {
  const t = c.currentTime;
  // Un acorde suspendido que se abre, con un par de voces desafinadas que brillan.
  for (const [f, p, d] of [
    [293.66, 0.2, 0],
    [392, 0.16, 0.12],
    [587.33, 0.12, 0.24],
    [880, 0.07, 0.36],
    [883.5, 0.05, 0.36],
  ] as const) {
    tono(c, f, 2.2, PICO * p, 0.25, 0.6, 1.3, 'sine', t + d);
  }
}

const FX: Record<Efecto, (c: AudioContext) => void> = {
  clavija: fxClavija,
  sello: fxSello,
  acierto: fxAcierto,
  fallo: fxFallo,
  plancha: fxPlancha,
  papel: fxPapel,
  campana: fxCampana,
  rascar: fxRascar,
  retumbo: fxRetumbo,
  rotativa: fxRotativa,
  misterio: fxMisterio,
};

const SEMITONO: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

/** Frecuencia de una nota escrita como «G4», «C#5» o «Bb3». */
function frecuencia(nota: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(nota);
  if (!m) return 440;
  const alteracion = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 440 * 2 ** ((SEMITONO[m[1]!]! + alteracion + (Number(m[3]) - 4) * 12) / 12);
}

export interface Melodia {
  /** Duración total en ms (0 si no sonó). */
  duracionMs: number;
  /** Corta la melodía en seco. */
  detener(): void;
}

/**
 * Caja de música: cada nota es un golpe de lengüeta (seno con armónicos breves).
 * `notas` son pares [nota, tiempos]; un tiempo dura `tiempoS` segundos. Como
 * la pide la persona (un botón «Tocar»), suena aunque los efectos estén apagados.
 */
export function tocarMelodia(notas: readonly (readonly [string, number])[], tiempoS = 0.42): Melodia {
  const nada: Melodia = { duracionMs: 0, detener: () => undefined };
  try {
    if (!ctx) ctx = new AudioContext();
    const c = asegurarContexto();
    if (!c) return nada;
    const salida = c.createGain();
    salida.gain.value = 1;
    salida.connect(c.destination);
    let t = c.currentTime + 0.06;
    for (const [nota, tiempos] of notas) {
      const f = frecuencia(nota);
      const dur = Math.max(0.3, tiempos * tiempoS);
      for (const [mult, pico, rel, forma] of [
        [1, 0.42, dur + 0.6, 'sine'],
        [2, 0.12, 0.3, 'triangle'],
        [4.2, 0.05, 0.12, 'sine'],
      ] as const) {
        const o = c.createOscillator();
        o.type = forma;
        o.frequency.value = f * mult;
        const g = c.createGain();
        envolvente(c, g, 0.004, PICO * pico, 0.02, rel, t);
        o.connect(g);
        g.connect(salida);
        o.start(t);
        o.stop(t + rel + 0.1);
      }
      t += tiempos * tiempoS;
    }
    return {
      duracionMs: Math.round((t - c.currentTime) * 1000) + 600,
      detener: () => {
        try {
          salida.gain.setValueAtTime(0, c.currentTime);
          salida.disconnect();
        } catch {
          /* ya se detuvo */
        }
      },
    };
  } catch {
    return nada;
  }
}

/** Suena un efecto si el sonido está activo. Seguro de llamar siempre. */
export function sonar(efecto: Efecto): void {
  try {
    if (!activo) return;
    const ahora = performance.now();
    if (efecto === 'clavija') {
      if (ahora - ultimaClavija < 35) return;
      ultimaClavija = ahora;
    }
    if (efecto === 'rascar' || efecto === 'rotativa') {
      if (ahora - ultimoRascar < 60) return;
      ultimoRascar = ahora;
    }
    const c = asegurarContexto();
    if (!c) return;
    FX[efecto](c);
  } catch {
    /* sonar nunca lanza */
  }
}