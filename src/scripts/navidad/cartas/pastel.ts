/**
 * La carta del pastel (día 27, su cumpleaños): el pastel en 3D con sus velitas
 * prendidas. Ella las apaga tocándolas una por una, con «Soplar las velas» o
 * soplándole de verdad al micrófono (solo si lo pide; el micrófono únicamente
 * mide el volumen, no graba ni envía nada). Con la última salen papelitos y
 * corazones, se estampa el mensaje y aparece la canción. Al volver a abrirla
 * ya están apagadas, y «Prenderlas otra vez» deja repetirlo.
 */
import { estadoSorpresa, marcarSorpresa } from '../../../lib/progreso';
import { movimientoReducido } from '../../imprenta';
import { sonar } from '../../sonido';
import type { PastelMontado } from '../objetos/pastel';
import { boton, el, guardarComoImagen, objeto3d, rotulo, ROTULO_FIN_DE_ANO, type De, type Piezas } from './comun';

const SVG = 'http://www.w3.org/2000/svg';

/** El botón estallido de la casa (usa el símbolo #estallido-boton de la plana). */
function estallido(texto: string, clase: string): HTMLButtonElement {
  const b = boton('', `boton boton--estallido ${clase}`);
  const fondo = document.createElementNS(SVG, 'svg');
  fondo.setAttribute('class', 'boton__fondo');
  fondo.setAttribute('viewBox', '0 0 200 80');
  fondo.setAttribute('preserveAspectRatio', 'none');
  fondo.setAttribute('aria-hidden', 'true');
  fondo.setAttribute('focusable', 'false');
  const usar = document.createElementNS(SVG, 'use');
  usar.setAttribute('href', '#estallido-boton');
  fondo.append(usar);
  b.append(fondo, el('span', 'boton__texto', texto));
  return b;
}

/** Un dibujito de tinta fijo (cadenas propias, sin datos del autor). */
function dibujo(clase: string, caja: string, trazos: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', clase);
  s.setAttribute('viewBox', caja);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.innerHTML = trazos;
  return s;
}

const MICROFONO =
  '<rect x="8" y="2" width="8" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
  '<path d="M4.5 11.5Q4.5 19 12 19Q19.5 19 19.5 11.5M12 19V23M7.5 23H16.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';

/** Las tres rachas de tinta del soplo que cruza el pastel. */
const RACHAS =
  '<path pathLength="100" d="M-12 22C8 14 26 14 44 22S80 30 112 18"/>' +
  '<path pathLength="100" d="M-12 36C10 29 30 30 50 37S84 42 112 32"/>' +
  '<path pathLength="100" d="M-12 50C6 45 24 45 42 51S78 56 112 47"/>';

const CORAZON = '<path d="M13 22C5 16 1 11.6 1 6.9 1 3.6 3.6 1 6.8 1 9.4 1 11.6 2.6 13 5 14.4 2.6 16.6 1 19.2 1 22.4 1 25 3.6 25 6.9 25 11.6 21 16 13 22Z" fill="#e4372c" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>';

/** El pastel plano (sin WebGL): las llamas titilan, se apagan al soplar y sale el humo. */
function respaldo(n: number): string {
  const velas = Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 50 : 35 + (30 * i) / (n - 1);
    const y = 36;
    return (
      `<rect x="${x - 1.7}" y="${y - 9}" width="3.4" height="11" fill="#f2eee2" stroke="#141414" stroke-width="1.1"/>` +
      `<path d="M${x - 1.7} ${y - 5}L${x + 1.7} ${y - 7.5}M${x - 1.7} ${y - 1}L${x + 1.7} ${y - 3.5}" stroke="#e4372c" stroke-width="1.3"/>` +
      `<path class="pastel-plano__llama" d="M${x} ${y - 18}C${x + 1.5} ${y - 15} ${x + 3.4} ${y - 13.5} ${x + 2.4} ${y - 11.2}Q${x} ${y - 9} ${x - 2.4} ${y - 11.2}C${x - 3.4} ${y - 13.5} ${x - 1.5} ${y - 15} ${x} ${y - 18}Z" fill="#f5d223" stroke="#141414" stroke-width="1"/>` +
      `<path class="pastel-plano__humo" d="M${x} ${y - 10}C${x + 3} ${y - 13} ${x - 3} ${y - 16} ${x} ${y - 19}S${x + 2} ${y - 24} ${x - 1} ${y - 26}" fill="none" stroke="#4a443a" stroke-width="1.2" stroke-linecap="round"/>`
    );
  }).join('');
  const gotas = (x0: number, x1: number, y: number, largos: number[]): string => {
    const paso = (x1 - x0) / largos.length;
    let d = `M${x0} ${y - 4}H${x1}V${y}`;
    for (let i = largos.length - 1; i >= 0; i--) {
      const cx = x0 + paso * (i + 0.5);
      d += `H${cx + 1.6}V${y + largos[i]!}A1.6 1.6 0 0 1 ${cx - 1.6} ${y + largos[i]!}V${y}`;
    }
    return `<path d="${d}H${x0}Z" fill="#f2eee2" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/>`;
  };
  return (
    '<defs><pattern id="pastel-rosa" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.4" height="3.4" fill="#f2eee2"/><circle cx="1.7" cy="1.7" r="1" fill="#e4372c"/></pattern></defs>' +
    '<ellipse cx="50" cy="88" rx="44" ry="6" fill="#1ba3dc" stroke="#141414" stroke-width="2"/>' +
    '<rect x="13" y="56" width="74" height="31" fill="url(#pastel-rosa)" stroke="#141414" stroke-width="2"/>' +
    gotas(13, 87, 59, [5, 9, 3, 7, 4, 2, 2, 3, 8, 5, 10, 4]) +
    '<path d="M22 70H78L74 76.5L78 83H22L26 76.5Z" fill="#f5d223" stroke="#141414" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<text x="50" y="78.8" text-anchor="middle" textLength="44" lengthAdjust="spacingAndGlyphs" font-family="Knewave, Segoe Print, cursive" font-size="5.8" fill="#141414">¡Feliz cumpleaños!</text>' +
    '<rect x="27" y="37" width="46" height="19" fill="#7a3f1d" stroke="#141414" stroke-width="2"/>' +
    gotas(27, 73, 40, [4, 7, 3, 6, 9, 4, 5, 8]) +
    velas
  );
}

const NUMEROS = ['una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

export function pintar(s: De<'pastel'>, dia: number, piezas: Piezas): HTMLElement[] {
  const total = Math.max(1, Math.min(12, Math.round(s.velas) || 1));
  const reducido = movimientoReducido();
  const yaSoplado = estadoSorpresa(dia).soplado === true;
  let quedan = yaSoplado ? 0 : total;
  /** La fiesta ya se hizo (hasta que las vuelva a prender). */
  let fiesta = yaSoplado;
  /** Las sopló en esta visita (y no en otra). */
  let recien = false;
  let ocupado = false;
  let montado: PastelMontado | null = null;

  const velitas = total === 1 ? 'una velita' : `${NUMEROS[total - 1]} velitas`;
  const { figura, listo } = objeto3d({
    etiqueta: `Tu pastel de cumpleaños: dos pisos con cobertura que chorrea, chispitas de colores y ${velitas}. Gíralo con el dedo, el ratón o las flechas; toca una vela para apagarla.`,
    pista: 'Gíralo con el dedo; toca una vela para apagarla',
    respaldo: respaldo(total),
    montar: async (lienzo) => {
      const { montarPastel } = await import('../objetos/pastel');
      return montarPastel(lienzo, { velas: total, apagadas: quedan === 0, alTocar: (i) => void tocarVela(i) });
    },
  });
  figura.classList.add('pastel-figura');
  const pista = figura.querySelector('.objeto3d__pista');
  figura.classList.toggle('pastel--apagado', yaSoplado);

  const cuenta = el('p', 'pastel-cuenta');
  cuenta.setAttribute('aria-live', 'polite');
  const soplar = estallido('Soplar las velas', 'pastel-soplar');

  // El micrófono, solo si ella lo pide, el navegador lo deja y el pastel está en 3D.
  const hayOido = window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function';
  const textoMicro = el('span', '', 'Soplar de verdad');
  const microfono = boton('', 'boton boton--cartela pastel-microfono');
  microfono.append(dibujo('pastel-microfono__icono', '0 0 24 24', MICROFONO), textoMicro);
  microfono.setAttribute('aria-pressed', 'false');
  const oidoNota = el('p', 'pastel-oido', 'Solo escucha qué tan fuerte soplas: no graba ni envía nada.');
  const oidoAviso = el('p', 'pastel-oido pastel-oido--aviso');
  oidoAviso.setAttribute('aria-live', 'polite');
  const avisarOido = (texto: string): void => {
    oidoAviso.textContent = texto;
  };

  const deseoTexto = el('p', 'pastel-deseo__texto');
  const deseo = el('div', 'pastel-deseo', deseoTexto);
  deseo.append(dibujo('pastel-deseo__corazon', '0 0 26 23', CORAZON));
  deseo.setAttribute('aria-live', 'polite');
  deseo.tabIndex = -1;
  deseo.hidden = !yaSoplado;
  if (yaSoplado) deseoTexto.textContent = s.mensaje;

  const cancion = s.cancion ? el('div', 'pastel-cancion', ...piezas.cancion(s.cancion)) : null;
  if (cancion) cancion.hidden = !yaSoplado;

  const prender = boton('Prenderlas otra vez', 'boton boton--cartela pastel-prender');
  const accionesSoplo = el('div', 'sorpresa__acciones pastel-acciones', soplar, microfono);

  function pintarEstado(): void {
    cuenta.textContent =
      quedan === 0
        ? recien
          ? '¡Las apagaste todas!'
          : 'Ya las soplaste: el deseo va en camino.'
        : quedan === total
          ? `${velitas[0]!.toUpperCase()}${velitas.slice(1)} ${total === 1 ? 'prendida' : 'prendidas'}: tócalas o sóplalas.`
          : quedan === 1
            ? 'Queda una velita.'
            : `Quedan ${NUMEROS[quedan - 1]} velitas.`;
    soplar.hidden = quedan === 0;
    accionesSoplo.hidden = quedan === 0;
    soplar.disabled = ocupado;
    microfono.hidden = oidoNota.hidden = quedan === 0 || !hayOido || !montado;
    microfono.disabled = ocupado;
    prender.hidden = quedan > 0;
    if (pista && montado) pista.textContent = quedan === 0 ? 'Gíralo con el dedo' : 'Gíralo con el dedo; toca una vela para apagarla';
  }

  // ── El soplo de verdad ───────────────────────────────────────
  let parar: (() => void) | null = null;

  async function escuchar(): Promise<void> {
    if (parar || quedan === 0 || !montado) return;
    type ConSesion = Navigator & { audioSession?: { type: string } };
    const Contexto = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Contexto) {
      avisarOido('Este navegador no deja oír el soplo: tócalas o usa «Soplar las velas».');
      return;
    }
    const sesion = (navigator as ConSesion).audioSession;
    const tipoAntes = sesion?.type;
    let ctx: AudioContext | null = null;
    let flujo: MediaStream | null = null;
    let pedido = 0;
    let cerrado = false;
    const alOcultar = (): void => {
      if (document.visibilityState === 'hidden') parar?.();
    };
    parar = (): void => {
      if (cerrado) return;
      cerrado = true;
      cancelAnimationFrame(pedido);
      // Soltar el micrófono de una (el iPhone apaga su punto naranja).
      flujo?.getTracks().forEach((pista) => pista.stop());
      void ctx?.close().catch(() => undefined);
      try {
        if (sesion && tipoAntes) sesion.type = tipoAntes;
      } catch {
        /* sin sesión de audio */
      }
      document.removeEventListener('visibilitychange', alOcultar);
      montado?.viento(0);
      parar = null;
      textoMicro.textContent = 'Soplar de verdad';
      microfono.setAttribute('aria-pressed', 'false');
    };
    textoMicro.textContent = 'Dejar de escuchar';
    microfono.setAttribute('aria-pressed', 'true');
    avisarOido('Pidiendo el micrófono…');
    try {
      // El audio arranca dentro del toque (si no, el iPhone no lo deja).
      ctx = new Contexto();
      void ctx.resume().catch(() => undefined);
      try {
        if (sesion) sesion.type = 'play-and-record';
      } catch {
        /* sin sesión de audio */
      }
      flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      parar?.();
      avisarOido('Sin micrófono no pasa nada: tócalas una por una o usa «Soplar las velas».');
      return;
    }
    // ¿Cerró la carta, lo canceló o ya las apagó mientras el navegador preguntaba?
    if (cerrado || !microfono.isConnected || quedan === 0) {
      flujo.getTracks().forEach((pista) => pista.stop());
      parar?.();
      if (!cerrado) avisarOido('');
      return;
    }
    document.addEventListener('visibilitychange', alOcultar);
    const analizador = ctx.createAnalyser();
    analizador.fftSize = 1024;
    ctx.createMediaStreamSource(flujo).connect(analizador);
    const muestras = new Uint8Array(analizador.fftSize);
    const inicio = performance.now();
    let antes = inicio;
    let ruido = 0;
    let fuerza = 0;
    avisarOido('Te escucho: ¡sopla fuerte hacia el micrófono!');
    const oir = (ahora: number): void => {
      if (cerrado) return;
      if (!microfono.isConnected) return parar?.();
      const dt = Math.min(0.1, (ahora - antes) / 1000);
      antes = ahora;
      analizador.getByteTimeDomainData(muestras);
      let suma = 0;
      for (const m of muestras) suma += ((m - 128) / 128) ** 2;
      const nivel = Math.sqrt(suma / muestras.length);
      const pasado = ahora - inicio;
      if (pasado < 500) {
        // Medio segundo para oír el cuarto.
        ruido = Math.max(ruido, nivel);
      } else {
        // shortcut: umbral a ojo (2.5× el ruido del cuarto, entre 0.08 y 0.22 de RMS); si en algún celular cuesta, bajar el mínimo.
        const umbral = Math.min(0.22, Math.max(0.08, ruido * 2.5));
        const soplo = Math.min(1, Math.max(0, (nivel - umbral) / umbral));
        montado?.viento(soplo);
        // Un soplo sostenido apaga una vela cada ~0.3 s; un ruido corto no alcanza.
        fuerza = soplo > 0 ? fuerza + soplo * dt * 3.4 : Math.max(0, fuerza - dt * 1.5);
        if (fuerza >= 1 && montado) {
          fuerza -= 1;
          const vivas = montado.prendidas();
          const i = vivas[Math.floor(Math.random() * vivas.length)];
          if (i !== undefined) void tocarVela(i, true);
        }
        if (quedan === 0) {
          parar?.();
          avisarOido('');
          return;
        }
        if (pasado > 20000) {
          parar?.();
          avisarOido('No te alcancé a oír: tócalas o usa «Soplar las velas».');
          return;
        }
      }
      pedido = requestAnimationFrame(oir);
    };
    pedido = requestAnimationFrame(oir);
  }

  // ── Apagar, festejar, volver a prender ───────────────────────
  /** Las rachas de tinta que cruzan el pastel con el soplo del botón. */
  function soploVisible(): void {
    const marco = figura.querySelector('.objeto3d__marco');
    if (reducido || !marco || typeof Element.prototype.animate !== 'function') return;
    const dibujoRachas = dibujo('pastel-soplo__rachas', '0 0 100 60', RACHAS);
    dibujoRachas.setAttribute('preserveAspectRatio', 'none');
    const grito = el('span', 'pastel-soplo__grito', '¡FUUU!');
    const capa = el('div', 'pastel-soplo', dibujoRachas, grito);
    capa.setAttribute('aria-hidden', 'true');
    marco.append(capa);
    const rachas = [...dibujoRachas.querySelectorAll('path')].map((r, i) =>
      r.animate([{ strokeDashoffset: 130 }, { strokeDashoffset: -40 }], { duration: 760, delay: i * 90, easing: 'cubic-bezier(0.3, 0, 0.4, 1)', fill: 'both' }),
    );
    grito.animate(
      [
        { opacity: 0, transform: 'rotate(-8deg) scale(1.5)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { opacity: 1, transform: 'rotate(-8deg) scale(1)', offset: 0.22 },
        { opacity: 1, transform: 'rotate(-8deg) scale(1)', offset: 0.72 },
        { opacity: 0, transform: 'rotate(-8deg) scale(1)' },
      ],
      { duration: 1150, fill: 'both' },
    );
    void Promise.all(rachas.map((a) => a.finished))
      .catch(() => undefined)
      .then(() => setTimeout(() => capa.remove(), 400));
  }

  async function tocarVela(i: number, delMicro = false): Promise<void> {
    if (ocupado || quedan === 0 || !montado) return;
    if (!delMicro) sonar('papel');
    const apagada = montado.apagar(i, reducido);
    quedan = montado.prendidas().length;
    pintarEstado();
    await apagada;
    if (quedan === 0) terminar();
  }

  async function soplarTodas(): Promise<void> {
    if (ocupado || quedan === 0) return;
    ocupado = true;
    parar?.();
    pintarEstado();
    sonar('papel');
    soploVisible();
    const m = await listo;
    if (m) await m.soplar(reducido);
    else if (!reducido) await new Promise((r) => setTimeout(r, 450));
    ocupado = false;
    terminar();
  }

  function terminar(): void {
    if (fiesta) return;
    fiesta = true;
    recien = true;
    quedan = 0;
    parar?.();
    avisarOido('');
    marcarSorpresa(dia, { soplado: true });
    figura.classList.add('pastel--apagado', 'pastel--recien');
    sonar('campana');
    if (!reducido) {
      montado?.festejar();
      void import('../../confeti').then((c) => c.lanzarCorazones()).catch(() => undefined);
    }
    // El botón con el foco se esconde: el foco pasa al mensaje.
    const teniaFoco = soplar.contains(document.activeElement) || microfono.contains(document.activeElement);
    pintarEstado();
    revelar(teniaFoco);
  }

  function revelar(enfocar: boolean): void {
    deseo.hidden = false;
    deseoTexto.textContent = s.mensaje;
    if (!reducido) {
      // Se vuelve a estampar cada vez que las sopla.
      deseo.classList.remove('pastel-deseo--estampa');
      void deseo.offsetWidth;
      deseo.classList.add('pastel-deseo--estampa');
      setTimeout(() => sonar('sello'), 330);
    }
    if (cancion?.hidden) {
      cancion.hidden = false;
      if (!reducido) for (const hijo of cancion.children) hijo.classList.add('pastel-cancion--llega');
    }
    if (enfocar) deseo.focus({ preventScroll: true });
    // Primero se ven el humo y los papelitos; después baja al mensaje.
    setTimeout(() => deseo.scrollIntoView({ block: 'nearest', behavior: reducido ? 'auto' : 'smooth' }), reducido ? 0 : 900);
  }

  function prenderOtraVez(): void {
    if (ocupado) return;
    fiesta = false;
    quedan = total;
    figura.classList.remove('pastel--apagado', 'pastel--recien');
    montado?.prender(reducido);
    sonar('clavija');
    pintarEstado();
    soplar.focus({ preventScroll: true });
  }

  soplar.addEventListener('click', () => void soplarTodas());
  microfono.addEventListener('click', () => (parar ? parar() : void escuchar()));
  prender.addEventListener('click', prenderOtraVez);

  void listo.then((m) => {
    montado = m;
    // Dibujado plano: no se gira ni se toca, se sopla con el botón.
    if (!m && pista) pista.textContent = 'Sopla las velas con el botón';
    pintarEstado();
  });
  pintarEstado();

  return [
    rotulo(ROTULO_FIN_DE_ANO.pastel),
    figura,
    cuenta,
    accionesSoplo,
    oidoNota,
    oidoAviso,
    deseo,
    ...(cancion ? [cancion] : []),
    el('div', 'sorpresa__acciones pastel-acciones', prender, guardarComoImagen(listo, 'Hoy soplas tú', 'pastel-de-cumpleanos.png')),
  ];
}
