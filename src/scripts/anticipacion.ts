/**
 * Ganas de volver: «Mañana se entinta…» con su cuenta atrás, los días que faltan
 * para Nochebuena y el recordatorio diario para el calendario del teléfono.
 */
import {
  ANIO_CALENDARIO,
  DIAS_CALENDARIO,
  ULTIMO_DIA_CON_FECHA,
  MES_CALENDARIO,
  faltaParaDia,
  fechaEnBogota,
  sincronizarReloj,
  type Reloj,
} from '../lib/tiempo';
import type { FechaCivil } from '../lib/tipos';
import { movimientoReducido } from './imprenta';

const NOCH_EBUENA = { anio: ANIO_CALENDARIO, mes: 12, dia: 24 };
const TZ = 'America/Bogota';
const MARCA = '@adviento-daniela';

function faltaCorto(ms: number): string {
  const minutos = Math.ceil(ms / 60000);
  if (minutos <= 1) return 'falta menos de 1 min';
  const horas = Math.floor(minutos / 60);
  const mins = minutos % 60;
  const partes: string[] = [];
  if (horas > 0) partes.push(`${horas} h`);
  if (mins > 0 || horas === 0) partes.push(`${mins} min`);
  return `faltan ${partes.join(' ')}`;
}

function aMs(f: FechaCivil, hora = 0, minuto = 0): number {
  return Date.UTC(f.anio, f.mes - 1, f.dia, hora + 5, minuto, 0);
}

function diasHastaNochebuena(hoy: FechaCivil): number {
  const inicio = aMs({ anio: hoy.anio, mes: hoy.mes, dia: hoy.dia });
  const meta = aMs(NOCH_EBUENA);
  return Math.round((meta - inicio) / 86_400_000);
}

function mananaVineta(hoy: FechaCivil): number | null {
  // Tras la evolución, la edición extraordinaria también se entinta día a día (si ese día ya tiene carta).
  const tope = document.documentElement.dataset.evolucion === 'si' ? ULTIMO_DIA_CON_FECHA : DIAS_CALENDARIO;
  if (hoy.anio > ANIO_CALENDARIO) return null;
  if (hoy.anio === ANIO_CALENDARIO && hoy.mes > MES_CALENDARIO) return null;
  if (hoy.anio === ANIO_CALENDARIO && hoy.mes === MES_CALENDARIO && hoy.dia >= tope) return null;
  if (hoy.anio < ANIO_CALENDARIO || hoy.mes < MES_CALENDARIO) return 1;
  const dia = hoy.dia + 1;
  if (dia > DIAS_CALENDARIO && !document.querySelector(`.vineta[data-dia="${dia}"][data-con-carta]`)) return null;
  return dia;
}

function montarMiniatura(dia: number, host: HTMLElement): void {
  const vineta = document.querySelector<HTMLElement>(`.vineta[data-dia="${dia}"]`);
  if (!vineta) return;
  host.replaceChildren();
  const lamina = vineta.querySelector('.vineta__lamina');
  const boceto = vineta.querySelector('.vineta__boceto');
  if (lamina) {
    const copia = lamina.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
    host.append(copia);
  }
  if (boceto) host.append(boceto.cloneNode(true));
  host.setAttribute('style', vineta.getAttribute('style') ?? '');
  const rect = vineta.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    host.style.aspectRatio = `${rect.width} / ${rect.height}`;
  }
}

function plegarLinea(linea: string): string[] {
  const trozos: string[] = [];
  let rest = linea;
  let primero = true;
  while (rest.length > 0) {
    const max = primero ? 75 : 74;
    let octetos = 0;
    let i = 0;
    while (i < rest.length) {
      const cp = rest.codePointAt(i)!;
      const n = cp > 0xffff ? 4 : cp > 0x7ff ? 3 : cp > 0x7f ? 2 : 1;
      if (octetos + n > max) break;
      octetos += n;
      i += cp > 0xffff ? 2 : 1;
    }
    if (i === 0) break;
    const trozo = rest.slice(0, i);
    trozos.push(primero ? trozo : ` ${trozo}`);
    rest = rest.slice(i);
    primero = false;
  }
  return trozos.length > 0 ? trozos : [''];
}

/** Plegado RFC 5545 (líneas ≤ 75 octetos, continuación con espacio). */
function plegarIcal(contenido: string): string {
  return contenido
    .replace(/\r\n/g, '\n')
    .split('\n')
    .flatMap(plegarLinea)
    .join('\r\n');
}

function fechaIcal(f: FechaCivil): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${f.anio}${p(f.mes)}${p(f.dia)}`;
}

function dtStampUtc(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

function diaSiguiente(hoy: FechaCivil): FechaCivil {
  return fechaEnBogota(aMs(hoy) + 86_400_000);
}

function generarIcs(hoy: FechaCivil): string {
  const manana = diaSiguiente(hoy);
  if (
    manana.anio > NOCH_EBUENA.anio ||
    (manana.anio === NOCH_EBUENA.anio && manana.mes > NOCH_EBUENA.mes) ||
    (manana.anio === NOCH_EBUENA.anio && manana.mes === NOCH_EBUENA.mes && manana.dia > NOCH_EBUENA.dia)
  ) {
    return '';
  }
  const url = `${location.origin}${import.meta.env.BASE_URL}`;
  const uid = `adviento-${fechaIcal(manana)}-serie${MARCA}`;
  const hasta = `${fechaIcal(NOCH_EBUENA)}T235959Z`;
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Adviento Daniela//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    `TZID:${TZ}`,
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:-0500',
    'TZOFFSETTO:-0500',
    'TZNAME:-05',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStampUtc()}`,
    `DTSTART;TZID=${TZ}:${fechaIcal(manana)}T080000`,
    `RRULE:FREQ=DAILY;UNTIL=${hasta}`,
    'SUMMARY:Calendario de Adviento',
    `DESCRIPTION:Una carta nueva cada día de adviento.\\n${url}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Calendario de Adviento',
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return plegarIcal(lineas.join('\r\n'));
}

function descargarIcs(contenido: string): void {
  const blob = new Blob([contenido], { type: 'text/calendar;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = 'adviento-daniela.ics';
  enlace.rel = 'noopener';
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(enlace.href);
}

async function opcionesDesarrollo(): Promise<number | undefined> {
  if (!import.meta.env.DEV) return undefined;
  const { leerOpcionesDesarrollo } = await import('./desarrollo');
  return leerOpcionesDesarrollo(location.search).simularMs;
}

export function iniciarAnticipacion(): void {
  void arrancar();
}

async function arrancar(): Promise<void> {
  const nochebuenaEl = document.querySelector<HTMLElement>('[data-nochebuena]');
  const bloqueManana = document.querySelector<HTMLElement>('[data-anticipacion-manana]');
  const mini = document.querySelector<HTMLElement>('[data-anticipacion-vineta]');
  const textoManana = document.querySelector<HTMLElement>('[data-anticipacion-texto]');
  const cartelaManana = bloqueManana?.querySelector<HTMLButtonElement>('.anticipacion-manana__cartela');
  const recordatorio = document.getElementById('recordatorio-ics');
  if (!nochebuenaEl || !bloqueManana || !mini || !textoManana || !cartelaManana) return;
  const nb = nochebuenaEl;
  const blk = bloqueManana;
  const miniEl = mini;
  const textoEl = textoManana;
  const cartelaBtn = cartelaManana;

  let reloj: Reloj | null = null;
  let diaMini = 0;

  const simularMs = await opcionesDesarrollo();

  async function sincronizar(): Promise<void> {
    reloj = await sincronizarReloj({
      urlServidor: import.meta.env.BASE_URL,
      ...(simularMs !== undefined ? { simularMs } : {}),
    });
    pintar();
  }

  function pintarNochebuena(hoy: FechaCivil | null): void {
    if (!hoy) {
      nb.hidden = true;
      return;
    }
    const dias = diasHastaNochebuena(hoy);
    if (dias === 0) {
      nb.textContent = '¡Hoy es Nochebuena!';
      nb.hidden = false;
      return;
    }
    if (dias < 0 || hoy.anio > NOCH_EBUENA.anio) {
      nb.hidden = true;
      return;
    }
    nb.textContent = dias === 1 ? 'Falta 1 día para Nochebuena' : `Faltan ${dias} días para Nochebuena`;
    nb.hidden = false;
  }

  function pintarManana(): void {
    if (!reloj?.verificado) {
      blk.hidden = true;
      return;
    }
    const hoy = reloj.hoy();
    const dia = hoy ? mananaVineta(hoy) : null;
    const ms = dia !== null ? faltaParaDia(dia, reloj.ahoraMs()) : null;
    if (dia === null || ms === null || ms <= 0) {
      blk.hidden = true;
      return;
    }

    textoEl.textContent = `Mañana se entinta la viñeta ${dia} · ${faltaCorto(ms)}`;
    if (diaMini !== dia) {
      diaMini = dia;
      montarMiniatura(dia, miniEl);
    }
    blk.hidden = false;
  }

  function pintar(): void {
    pintarNochebuena(reloj?.hoy() ?? null);
    pintarManana();
  }

  cartelaBtn.addEventListener('click', () => {
    if (blk.hidden || diaMini < 1) return;
    const destino = document.getElementById(`vineta-${diaMini}`);
    if (!destino) return;
    destino.scrollIntoView({
      behavior: movimientoReducido() ? 'instant' : 'smooth',
      block: 'center',
    });
    destino.focus({ preventScroll: true });
  });

  recordatorio?.addEventListener('click', () => {
    const hoy = reloj?.verificado ? reloj.hoy() : null;
    if (!hoy) return;
    const ics = generarIcs(hoy);
    if (!ics) return;
    descargarIcs(ics);
  });

  await sincronizar();
  window.setInterval(() => void sincronizar(), 60_000);
}