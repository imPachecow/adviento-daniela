/** Guardar y recuperar progreso por enlace en el pie de la plana. */
import qrcode from 'qrcode-generator';
import { codificarRespaldo, decodificarRespaldo } from '../lib/respaldo';
import { importarProgreso, leerProgreso, pedirAlmacenPersistente } from '../lib/progreso';

export { pedirAlmacenPersistente };

let uiListo = false;
let pendienteBanner: { texto: string; error: boolean } | null = null;
let temporizadorBanner: ReturnType<typeof setTimeout> | undefined;
let ultimaUrlRespaldo = '';
let dialogoQr: HTMLDialogElement | null = null;

function avisoPie(texto: string, copiado = false): void {
  const nodo = document.getElementById('respaldo-aviso');
  if (!nodo) return;
  nodo.textContent = texto;
  nodo.hidden = false;
  if (copiado) nodo.dataset.estado = 'copiado';
  else delete nodo.dataset.estado;
}

function ocultarEnlaceManual(): void {
  const caja = document.getElementById('respaldo-enlace');
  const nota = document.getElementById('respaldo-nota');
  if (caja) caja.hidden = true;
  if (nota) nota.hidden = true;
}

function mostrarEnlaceManual(url: string): void {
  const caja = document.getElementById('respaldo-enlace');
  const campo = document.getElementById('respaldo-input') as HTMLInputElement | null;
  const nota = document.getElementById('respaldo-nota');
  if (!caja || !campo) return;
  campo.value = url;
  caja.hidden = false;
  if (nota) nota.hidden = false;
  campo.focus();
  campo.select();
}

function urlRespaldo(): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const codigo = codificarRespaldo(leerProgreso());
  return `${location.origin}${base}#respaldo=${codigo}`;
}

function accesoAbierto(): boolean {
  return document.documentElement.dataset.acceso === 'abierto';
}

function cerrarBanner(): void {
  const banner = document.getElementById('respaldo-tope');
  if (!banner) return;
  banner.hidden = true;
  if (temporizadorBanner !== undefined) clearTimeout(temporizadorBanner);
  temporizadorBanner = undefined;
}

function mostrarBanner(texto: string, error = false): void {
  asegurarUi();
  if (!accesoAbierto()) {
    pendienteBanner = { texto, error };
    return;
  }
  const banner = document.getElementById('respaldo-tope');
  const cuerpo = document.getElementById('respaldo-tope-texto');
  const crac = document.getElementById('respaldo-tope-crac');
  if (!banner || !cuerpo) return;
  cuerpo.textContent = texto;
  if (crac) crac.hidden = !error;
  banner.hidden = false;
  if (temporizadorBanner !== undefined) clearTimeout(temporizadorBanner);
  temporizadorBanner = setTimeout(cerrarBanner, 6000);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof banner.animate === 'function') {
    banner.animate(
      reducido ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }],
      { duration: reducido ? 120 : 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  }
}

function avisoRestauracion(texto: string, error = false): void {
  avisoPie(texto);
  mostrarBanner(texto, error);
}

function observarAcceso(): void {
  new MutationObserver(() => {
    if (!accesoAbierto() || !pendienteBanner) return;
    const { texto, error } = pendienteBanner;
    pendienteBanner = null;
    mostrarBanner(texto, error);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-acceso'] });
}

function crearBanner(): void {
  if (document.getElementById('respaldo-tope')) return;
  const plana = document.querySelector('.plana');
  if (!plana) return;
  const banner = document.createElement('div');
  banner.id = 'respaldo-tope';
  banner.className = 'respaldo-tope';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML =
    '<p class="respaldo-tope__crac onomatopeya" id="respaldo-tope-crac" aria-hidden="true" hidden>¡CRAC!</p>' +
    '<p class="respaldo-tope__texto" id="respaldo-tope-texto"></p>' +
    '<button type="button" class="boton boton--cartela boton--chico respaldo-tope__cerrar">Cerrar</button>';
  banner.querySelector('.respaldo-tope__cerrar')?.addEventListener('click', cerrarBanner);
  plana.insertBefore(banner, plana.firstChild);
}

function pintarQrSvg(url: string): SVGSVGElement {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const contenedor = document.createElement('div');
  contenedor.innerHTML = qr.createSvgTag(4, 4);
  const svg = contenedor.querySelector('svg');
  if (!svg) throw new Error('No se pudo generar el código QR.');
  svg.classList.add('respaldo-qr__matriz');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.querySelector('rect[fill="white"]')?.remove();
  svg.querySelectorAll<SVGElement>('[fill="#000000"]').forEach((n) => n.setAttribute('fill', 'currentColor'));
  svg.querySelectorAll<SVGElement>('[fill="black"]').forEach((n) => n.setAttribute('fill', 'currentColor'));
  svg.querySelectorAll<SVGElement>('[stroke="#000000"]').forEach((n) => n.setAttribute('stroke', 'currentColor'));
  return svg;
}

function cerrarDialogoQr(): void {
  dialogoQr?.close();
}

function asegurarDialogoQr(): HTMLDialogElement {
  if (dialogoQr) return dialogoQr;
  dialogoQr = document.createElement('dialog');
  dialogoQr.className = 'respaldo-qr';
  dialogoQr.setAttribute('aria-labelledby', 'respaldo-qr-titulo');
  dialogoQr.innerHTML =
    '<div class="respaldo-qr__hoja">' +
    '<span class="respaldo-qr__marco" aria-hidden="true"></span>' +
    '<p class="respaldo-qr__titulo" id="respaldo-qr-titulo">Pasa tus cartas con un QR</p>' +
    '<div class="respaldo-qr__codigo" data-respaldo-qr-codigo></div>' +
    '<p class="respaldo-qr__texto">Escanéalo con la cámara de tu otro celular para pasar tus cartas.</p>' +
    '<button type="button" class="boton boton--cartela boton--chico respaldo-qr__cerrar">Cerrar</button>' +
    '</div>';
  document.body.appendChild(dialogoQr);
  dialogoQr.querySelector('.respaldo-qr__cerrar')?.addEventListener('click', cerrarDialogoQr);
  dialogoQr.addEventListener('cancel', (e) => {
    e.preventDefault();
    cerrarDialogoQr();
  });
  return dialogoQr;
}

function mostrarDialogoQr(url: string): void {
  const dialogo = asegurarDialogoQr();
  const codigo = dialogo.querySelector('[data-respaldo-qr-codigo]');
  codigo?.replaceChildren(pintarQrSvg(url));
  dialogo.showModal();
}

function asegurarBotonQr(): void {
  if (document.getElementById('respaldo-qr')) return;
  const guardar = document.getElementById('respaldo-guardar');
  if (!guardar?.parentElement) return;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.id = 'respaldo-qr';
  boton.className = 'boton boton--cartela boton--chico respaldo__qr';
  boton.textContent = 'Mostrar código QR';
  boton.hidden = true;
  boton.addEventListener('click', () => {
    const url = ultimaUrlRespaldo || urlRespaldo();
    mostrarDialogoQr(url);
  });
  guardar.insertAdjacentElement('afterend', boton);
}

function ofrecerQr(): void {
  asegurarBotonQr();
  const boton = document.getElementById('respaldo-qr');
  if (boton) boton.hidden = false;
}

function asegurarUi(): void {
  if (uiListo) return;
  uiListo = true;
  crearBanner();
  observarAcceso();
  asegurarBotonQr();
}

export function restaurarDesdeEnlace(): void {
  asegurarUi();
  const hash = location.hash;
  if (!hash.startsWith('#respaldo=')) return;
  const codigo = decodeURIComponent(hash.slice('#respaldo='.length));
  const importado = decodificarRespaldo(codigo);
  history.replaceState(null, '', location.pathname + location.search);
  if (!importado) {
    avisoRestauracion('Ese enlace de respaldo no funcionó. Pide que te lo envíen otra vez.', true);
    return;
  }
  const fusionado = importarProgreso(importado);
  avisoRestauracion(`¡Listo! Recuperé tu progreso: ${fusionado.abiertos.length} cartas.`);
}

export function enlazarGuardadoRespaldo(): void {
  asegurarUi();
  const boton = document.getElementById('respaldo-guardar');
  if (!boton) return;
  boton.addEventListener('click', () => {
    void guardarRespaldo();
  });
}

async function guardarRespaldo(): Promise<void> {
  ocultarEnlaceManual();
  const url = urlRespaldo();
  ultimaUrlRespaldo = url;
  ofrecerQr();
  const compartir = navigator.share;
  if (typeof compartir === 'function') {
    try {
      await compartir({
        title: 'Mi progreso del Calendario de Adviento',
        text: 'Abre este enlace para recuperar mis cartas.',
        url,
      });
      avisoPie('Listo. Guarda ese mensaje: con él recuperas tus cartas.');
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    avisoPie('Enlace copiado. Guárdalo en tu WhatsApp o en tus notas.', true);
    return;
  } catch {
    /* sin portapapeles: queda el campo para copiarlo a mano */
  }
  mostrarEnlaceManual(url);
  avisoPie('Copia este enlace y guárdalo en tus notas.');
}