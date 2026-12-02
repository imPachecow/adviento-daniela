/** Guardar y recuperar progreso por enlace en el pie de la plana. */
import { codificarRespaldo, decodificarRespaldo } from '../lib/respaldo';
import { importarProgreso, leerProgreso, pedirAlmacenPersistente } from '../lib/progreso';

export { pedirAlmacenPersistente };

function avisoPie(texto: string): void {
  const nodo = document.getElementById('respaldo-aviso');
  if (!nodo) return;
  nodo.textContent = texto;
  nodo.hidden = false;
}

function ocultarEnlaceManual(): void {
  const caja = document.getElementById('respaldo-enlace');
  if (caja) caja.hidden = true;
}

function mostrarEnlaceManual(url: string): void {
  const caja = document.getElementById('respaldo-enlace');
  const campo = document.getElementById('respaldo-input') as HTMLInputElement | null;
  if (!caja || !campo) return;
  campo.value = url;
  caja.hidden = false;
  campo.focus();
  campo.select();
}

function urlRespaldo(): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const codigo = codificarRespaldo(leerProgreso());
  return `${location.origin}${base}#respaldo=${codigo}`;
}

export function restaurarDesdeEnlace(): void {
  const hash = location.hash;
  if (!hash.startsWith('#respaldo=')) return;
  const codigo = decodeURIComponent(hash.slice('#respaldo='.length));
  const importado = decodificarRespaldo(codigo);
  history.replaceState(null, '', location.pathname + location.search);
  if (!importado) {
    avisoPie('Ese enlace de respaldo no funcionó.');
    return;
  }
  const fusionado = importarProgreso(importado);
  avisoPie(`¡Listo! Recuperé tu progreso: ${fusionado.abiertos.length} cartas.`);
}

export function enlazarGuardadoRespaldo(): void {
  const boton = document.getElementById('respaldo-guardar');
  if (!boton) return;
  boton.addEventListener('click', () => {
    void guardarRespaldo();
  });
}

async function guardarRespaldo(): Promise<void> {
  ocultarEnlaceManual();
  const url = urlRespaldo();
  const compartir = navigator.share;
  if (typeof compartir === 'function') {
    try {
      await compartir({
        title: 'Mi progreso del Calendario de Adviento',
        text: 'Abre este enlace para recuperar mis cartas.',
        url,
      });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    avisoPie('Enlace copiado. Guárdalo en tu WhatsApp o en tus notas.');
    return;
  } catch {
    /* sin portapapeles: queda el campo para copiarlo a mano */
  }
  mostrarEnlaceManual(url);
  avisoPie('Copia este enlace y guárdalo en tus notas.');
}