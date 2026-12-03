/**
 * Anuario imprimible: solo cartas ya abiertas, descifradas al vuelo desde #cartas-selladas.
 */
import { abrir as abrirSellada, type CartaLista, type SorpresaLista } from '../lib/cifrado';
import { leerProgreso } from '../lib/progreso';
import { sonar } from './sonido';

const TOTAL = 24;
const TEXTO_SIN_CARTAS =
  'Todavía no tienes cartas abiertas; cuando abras alguna, podrás imprimir tu anuario.';
const TEXTO_CON_CARTAS = 'Imprimir mi anuario';

function leerBloques(): Record<string, string> {
  const nodo = document.getElementById('cartas-selladas');
  try {
    const datos: unknown = JSON.parse(nodo?.textContent ?? '{}');
    return typeof datos === 'object' && datos !== null ? (datos as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function diasAbiertosOrdenados(): number[] {
  const dias = new Set(leerProgreso().abiertos);
  if (import.meta.env.DEV) {
    for (const parte of new URLSearchParams(location.search).get('leidas')?.split(',') ?? []) {
      const [a, b] = parte.split('-').map((x) => Number(x.trim()));
      if (!Number.isInteger(a)) continue;
      const fin = Number.isInteger(b) ? b! : a!;
      for (let n = Math.max(1, a!); n <= Math.min(TOTAL, fin); n++) dias.add(n);
    }
  }
  return [...dias].sort((a, b) => a - b);
}

function clonarArte(dia: number): HTMLElement | null {
  const vineta = document.querySelector<HTMLElement>(`button.vineta[data-dia="${dia}"]`);
  const lamina = vineta?.querySelector('.vineta__lamina');
  if (!lamina || !vineta) return null;
  const copia = lamina.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copia.querySelectorAll('.g-plancha').forEach((n) => n.remove());
  copia
    .querySelectorAll('.vineta__lapiz, .vineta__boceto, .vineta__vistazo, .vineta__rayos, .vineta__estallido, .vineta__bocadillo')
    .forEach((n) => n.remove());
  for (const svg of copia.querySelectorAll('.garabato svg')) {
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }
  const arte = document.createElement('div');
  arte.className = 'carta__arte';
  arte.dataset.estado = 'leida';
  arte.setAttribute('aria-hidden', 'true');
  const estilo = vineta.getAttribute('style');
  if (estilo) arte.setAttribute('style', estilo);
  arte.replaceChildren(copia);
  return arte;
}

function bloqueSorpresa(s: SorpresaLista): HTMLElement {
  const caja = document.createElement('div');
  caja.className = 'anuario__sorpresa';
  const encabezado = document.createElement('p');
  encabezado.className = 'anuario__sorpresa-rotulo';

  switch (s.tipo) {
    case 'cancion': {
      const linea = document.createElement('p');
      linea.className = 'anuario__sorpresa-linea';
      linea.append(document.createTextNode('Canción: '));
      const enlace = document.createElement('a');
      enlace.className = 'anuario__sorpresa-enlace';
      const url = `https://open.spotify.com/${s.clase}/${s.id}`;
      enlace.href = url;
      enlace.textContent = url;
      linea.append(enlace);
      caja.append(linea);
      break;
    }
    case 'vale': {
      encabezado.textContent = 'Cupón';
      const titulo = document.createElement('p');
      titulo.className = 'anuario__sorpresa-texto';
      titulo.textContent = s.titulo;
      caja.append(encabezado, titulo);
      if (s.detalle) {
        const detalle = document.createElement('p');
        detalle.className = 'anuario__sorpresa-texto';
        detalle.textContent = s.detalle;
        caja.append(detalle);
      }
      break;
    }
    case 'lista': {
      encabezado.textContent = s.titulo ?? 'Lista';
      const lista = document.createElement('ul');
      lista.className = 'anuario__sorpresa-lista';
      for (const item of s.elementos) {
        const li = document.createElement('li');
        li.textContent = item;
        lista.append(li);
      }
      caja.append(encabezado, lista);
      break;
    }
    case 'cita': {
      encabezado.textContent = 'Cita';
      caja.append(encabezado);
      for (const [etiqueta, valor] of [
        ['Plan', s.plan],
        ['Cuándo', s.cuando],
        ['Dónde', s.donde],
      ] as const) {
        const p = document.createElement('p');
        p.className = 'anuario__sorpresa-linea';
        const strong = document.createElement('strong');
        strong.textContent = `${etiqueta}: `;
        p.append(strong, document.createTextNode(valor));
        caja.append(p);
      }
      break;
    }
    case 'pista': {
      encabezado.textContent = 'Pista';
      const acertijo = document.createElement('p');
      acertijo.className = 'anuario__sorpresa-texto';
      acertijo.textContent = s.acertijo;
      caja.append(encabezado, acertijo);
      break;
    }
    case 'pregunta': {
      encabezado.textContent = 'Pregunta';
      const texto = document.createElement('p');
      texto.className = 'anuario__sorpresa-texto';
      texto.textContent = s.pregunta;
      caja.append(encabezado, texto);
      break;
    }
    case 'rasca': {
      encabezado.textContent = 'Sorpresa';
      const mensaje = document.createElement('p');
      mensaje.className = 'anuario__sorpresa-texto';
      mensaje.textContent = s.mensaje;
      caja.append(encabezado, mensaje);
      break;
    }
  }
  return caja;
}

function paginaCarta(carta: CartaLista): HTMLElement {
  const pagina = document.createElement('article');
  pagina.className = 'anuario__carta';

  const rotulo = document.createElement('p');
  rotulo.className = 'anuario__dia';
  rotulo.textContent = `Día ${carta.dia}`;

  const texto = document.createElement('div');
  texto.className = 'carta__texto';

  const titulo = document.createElement('h2');
  titulo.className = 'carta__titulo';
  titulo.textContent = carta.titulo;

  const saludo = document.createElement('p');
  saludo.className = 'carta__saludo';
  saludo.textContent = carta.saludo;

  const cuerpo = document.createElement('div');
  cuerpo.className = 'carta__cuerpo';
  cuerpo.replaceChildren(
    ...carta.parrafos.map((párrafo) => {
      const p = document.createElement('p');
      p.textContent = párrafo;
      return p;
    }),
  );

  const despedida = document.createElement('p');
  despedida.className = 'carta__despedida';
  despedida.textContent = carta.despedida;

  const firma = document.createElement('p');
  firma.className = 'carta__firma';
  firma.textContent = carta.firma;

  texto.append(titulo, saludo, cuerpo);
  if (carta.sorpresa) texto.append(bloqueSorpresa(carta.sorpresa));
  texto.append(despedida, firma);

  if (carta.posdata) {
    const posdata = document.createElement('p');
    posdata.className = 'carta__posdata';
    posdata.textContent = carta.posdata;
    texto.append(posdata);
  }

  const arte = clonarArte(carta.dia);
  pagina.append(rotulo);
  if (arte) pagina.append(arte);
  pagina.append(texto);
  return pagina;
}

function armarDocumento(bloques: Record<string, string>, dias: number[]): HTMLElement {
  const doc = document.createElement('div');
  doc.className = 'anuario__hoja';

  const portada = document.createElement('section');
  portada.className = 'anuario__portada';
  const mancheta = document.createElement('h1');
  mancheta.className = 'anuario__mancheta';
  mancheta.textContent = 'Calendario de Adviento para Daniela · Anuario 2026';
  portada.append(mancheta);
  doc.append(portada);

  for (const dia of dias) {
    const bloque = bloques[String(dia)];
    if (!bloque) continue;
    const carta = abrirSellada(bloque, dia);
    if (!carta) continue;
    doc.append(paginaCarta(carta));
  }
  return doc;
}

function hayCartasImprimibles(bloques: Record<string, string>): boolean {
  return diasAbiertosOrdenados().some((d) => {
    const b = bloques[String(d)];
    return Boolean(b && abrirSellada(b, d));
  });
}

export function iniciarAnuario(): void {
  const dialogo = document.querySelector<HTMLDialogElement>('[data-anuario]');
  const documento = document.querySelector<HTMLElement>('[data-anuario-documento]');
  const botonPie = document.querySelector<HTMLButtonElement>('[data-anuario-abrir]');
  const cerrar = document.querySelector<HTMLButtonElement>('[data-anuario-cerrar]');
  const imprimir = document.querySelector<HTMLButtonElement>('[data-anuario-imprimir]');
  const tituloVista = document.querySelector<HTMLElement>('#anuario-vista-titulo');
  if (!dialogo || !documento || !botonPie || !cerrar || !imprimir || !tituloVista) return;

  const dlg = dialogo;
  const docEl = documento;
  const btnPie = botonPie;
  const btnCerrar = cerrar;
  const btnImprimir = imprimir;
  const titulo = tituloVista;

  const bloques = leerBloques();

  function actualizarBotonPie(): void {
    if (hayCartasImprimibles(bloques)) {
      btnPie.textContent = TEXTO_CON_CARTAS;
      btnPie.disabled = false;
      btnPie.removeAttribute('aria-disabled');
    } else {
      btnPie.textContent = TEXTO_SIN_CARTAS;
      btnPie.disabled = true;
      btnPie.setAttribute('aria-disabled', 'true');
    }
  }

  function abrirDialogo(): void {
    const dias = diasAbiertosOrdenados().filter((d) => {
      const b = bloques[String(d)];
      return Boolean(b && abrirSellada(b, d));
    });
    if (dias.length === 0) return;

    docEl.replaceChildren(armarDocumento(bloques, dias));
    dlg.showModal();
    titulo.focus({ preventScroll: true });
    sonar('papel');
  }

  function cerrarDialogo(): void {
    if (!dlg.open) return;
    dlg.close();
    docEl.replaceChildren();
    btnPie.focus({ preventScroll: true });
  }

  actualizarBotonPie();
  btnPie.addEventListener('click', () => {
    if (btnPie.disabled) return;
    abrirDialogo();
  });
  btnCerrar.addEventListener('click', () => cerrarDialogo());
  btnImprimir.addEventListener('click', () => window.print());
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    cerrarDialogo();
  });
}