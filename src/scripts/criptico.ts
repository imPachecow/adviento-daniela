/**
 * El críptico en la página: frase con sus marcas, casillas de la respuesta,
 * abecedario de la hoja (y teclado físico), las cuatro ayudas y «Comprobar».
 * Es un widget suelto: lo usan el reto de la ruleta, la carta y la cápsula.
 * Estilos en src/styles/criptico.css.
 */
import {
  COSTE,
  MAX_LETRAS,
  TIPOS,
  enumeracion,
  esCorrecta,
  letras,
  pistasUsadas,
  puntos,
  textoEnumeracion,
  tramos,
  trozos,
  type Marca,
  type PistaCriptica,
  type Usadas,
} from '../lib/criptico';
import { movimientoReducido } from './imprenta';
import { sonar } from './sonido';

export type { PistaCriptica };

export interface OpcionesCriptico {
  /** Se llama una sola vez, al acertar. */
  alResolver?: (r: { puntos: number; pistasUsadas: number }) => void;
  /** Ya resuelta: se enseña la respuesta con su explicación, sin jugar. */
  resuelta?: boolean;
  /** Nota al pie del widget. */
  pie?: string;
  /** Clave de localStorage para recordar las ayudas gastadas (p. ej. una por día). Sin ella, cada montaje empieza de cero. */
  memoria?: string;
}

const MARCAS: readonly Marca[] = ['definicion', 'indicador', 'relleno'];
const NOMBRE: Record<Marca | 'letra', string> = { definicion: 'Definición', indicador: 'Indicador', relleno: 'Relleno', letra: 'Letra' };
const FILAS = ['ABCDEFGHI', 'JKLMNÑOPQ', 'RSTUVWXYZ'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  nodo.append(...hijos);
  return nodo;
}

function boton(clase: string, ...hijos: (Node | string)[]): HTMLButtonElement {
  const b = el('button', clase, ...hijos);
  b.type = 'button';
  return b;
}

function leerMemoria(clave: string | undefined): Usadas {
  const vacia: Usadas = { definicion: false, indicador: false, relleno: false, letras: [] };
  if (!clave) return vacia;
  try {
    const d = JSON.parse(localStorage.getItem(clave) ?? 'null') as Partial<Usadas> | null;
    if (!d) return vacia;
    return {
      definicion: d.definicion === true,
      indicador: d.indicador === true,
      relleno: d.relleno === true,
      letras: Array.isArray(d.letras) ? d.letras.filter((n): n is number => Number.isInteger(n)).slice(0, MAX_LETRAS) : [],
    };
  } catch {
    return vacia;
  }
}

function guardarMemoria(clave: string | undefined, u: Usadas): void {
  if (!clave) return;
  try {
    localStorage.setItem(clave, JSON.stringify(u));
  } catch {
    /* sin almacenamiento: las ayudas valen solo en este montaje */
  }
}

export function montarCriptico(pista: PistaCriptica, opciones: OpcionesCriptico = {}): HTMLElement {
  const solucion = letras(pista.respuesta);
  const usadas = leerMemoria(opciones.memoria);
  usadas.letras = usadas.letras.filter((i) => i >= 0 && i < solucion.length);
  const valores: string[] = [...solucion].map((c, i) => (usadas.letras.includes(i) || opciones.resuelta ? c : ''));
  const fija = (i: number): boolean => usadas.letras.includes(i);
  let cursor = 0;
  let resuelta = false;

  const raiz = el('div', 'criptico');
  raiz.tabIndex = 0;
  raiz.setAttribute('role', 'group');
  raiz.setAttribute('aria-label', 'Críptico: escribe la respuesta de la pista');

  const marcador = el('p', 'criptico__marcador');
  const frase = el('p', 'criptico__frase');
  const notas = el('ul', 'criptico__notas');
  notas.setAttribute('aria-live', 'polite');

  // Casillas: una por letra, agrupadas por palabra según la enumeración.
  const casillas: HTMLButtonElement[] = [];
  const grupo = el('div', 'criptico__casillas');
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', `Respuesta de ${solucion.length} letras ${textoEnumeracion(pista)}`);
  enumeracion(pista).forEach((largo) => {
    const palabra = el('span', 'criptico__palabra');
    for (let k = 0; k < largo; k++) {
      const i = casillas.length;
      const c = boton('criptico__casilla');
      c.dataset.i = String(i);
      casillas.push(c);
      palabra.append(c);
    }
    grupo.append(palabra);
  });

  const aviso = el('p', 'criptico__aviso');
  aviso.setAttribute('aria-live', 'polite');

  const ayudas = el('div', 'criptico__ayudas');
  const botonesAyuda = new Map<Marca | 'letra', HTMLButtonElement>();
  for (const a of [...MARCAS, 'letra'] as const) {
    const b = boton(`boton boton--cartela boton--chico criptico__ayuda criptico__ayuda--${a}`);
    b.dataset.ayuda = a;
    botonesAyuda.set(a, b);
    ayudas.append(b);
  }

  const teclado = el('div', 'criptico__teclado');
  for (const letra of FILAS.join('')) {
    const tecla = boton('criptico__tecla', letra);
    tecla.value = letra;
    teclado.append(tecla);
  }
  const borrarBtn = boton('criptico__tecla criptico__tecla--borrar', 'Borrar');
  const comprobarBtn = boton('criptico__tecla criptico__tecla--comprobar', '¡Comprobar!');
  teclado.append(borrarBtn, comprobarBtn);

  const resultado = el('div', 'criptico__resultado');
  resultado.hidden = true;

  raiz.append(marcador, frase, notas, grupo, aviso, ayudas, teclado, resultado);
  if (opciones.pie) raiz.append(el('p', 'criptico__pie', opciones.pie));

  // ── Pintar ──

  function visibles(): Set<Marca> {
    return new Set(resuelta ? MARCAS : MARCAS.filter((m) => usadas[m]));
  }

  function pintarFrase(): void {
    const v = visibles();
    frase.replaceChildren(
      ...tramos(pista, v).map((t) => {
        if (!t.marcas.length) return t.texto;
        const marca = el('mark', `criptico__marca ${t.marcas.map((m) => `criptico__marca--${m}`).join(' ')}`, t.texto);
        return marca;
      }),
      ' ',
      el('span', 'criptico__enumeracion', textoEnumeracion(pista)),
    );
    notas.replaceChildren(
      ...MARCAS.filter((m) => v.has(m)).map((m) => {
        const nota = el('li', `criptico__nota criptico__nota--${m}`, el('b', '', `${NOMBRE[m]}: `));
        const texto = trozos(pista, m).map((t) => `«${t}»`).join(' y ');
        if (m === 'indicador') {
          const tipo = TIPOS[pista.tipo];
          nota.append(texto ? `${texto} → ` : 'no hay; ', `${tipo.nombre.toLowerCase()}: ${tipo.como}.`);
        } else {
          nota.append(texto);
        }
        return nota;
      }),
    );
  }

  function pintarCasillas(): void {
    casillas.forEach((c, i) => {
      c.textContent = valores[i] ?? '';
      c.toggleAttribute('data-fija', fija(i));
      c.setAttribute('aria-current', String(!resuelta && i === cursor));
      c.setAttribute('aria-label', `Letra ${i + 1} de ${casillas.length}${valores[i] ? `: ${valores[i]}` : ', vacía'}`);
      c.disabled = resuelta;
    });
  }

  function pintarAyudas(): void {
    marcador.textContent = `${puntos(usadas)} puntos`;
    for (const [a, b] of botonesAyuda) {
      const gastada = a === 'letra' ? usadas.letras.length >= MAX_LETRAS : usadas[a];
      const quedan = a === 'letra' ? ` · quedan ${MAX_LETRAS - usadas.letras.length}` : '';
      b.replaceChildren(
        el('span', 'criptico__ayuda-nombre', NOMBRE[a]),
        el('span', 'criptico__ayuda-coste', gastada ? (a === 'letra' ? 'agotadas' : 'vista') : `−${COSTE[a]}${quedan}`),
      );
      b.disabled = gastada;
    }
  }

  function pintar(): void {
    pintarFrase();
    pintarCasillas();
    pintarAyudas();
  }

  // ── Jugar ──

  const libre = (i: number): boolean => i >= 0 && i < casillas.length && !fija(i);

  function mover(paso: 1 | -1, desde = cursor): void {
    for (let i = desde + paso; i >= 0 && i < casillas.length; i += paso) {
      if (libre(i)) {
        cursor = i;
        return;
      }
    }
  }

  function escribir(letra: string): void {
    if (resuelta || !libre(cursor)) return;
    valores[cursor] = letra;
    aviso.textContent = '';
    mover(1);
    pintarCasillas();
  }

  function borrar(): void {
    if (resuelta) return;
    if (libre(cursor) && valores[cursor]) valores[cursor] = '';
    else {
      mover(-1);
      if (libre(cursor)) valores[cursor] = '';
    }
    aviso.textContent = '';
    pintarCasillas();
  }

  function resolver(): void {
    resuelta = true;
    raiz.dataset.estado = 'resuelta';
    [...solucion].forEach((c, i) => (valores[i] = c));
    const conPuntos = !opciones.resuelta;
    resultado.replaceChildren(
      el('p', 'criptico__sello', '¡Resuelto!'),
      el('p', 'criptico__respuesta', pista.respuesta.toUpperCase()),
      ...(conPuntos ? [el('p', 'criptico__puntos', `${puntos(usadas)} puntos`)] : []),
      el('p', 'criptico__explicacion', pista.explicacion),
    );
    resultado.hidden = false;
    pintar();
  }

  function comprobar(): void {
    if (resuelta) return;
    if (valores.some((v) => !v)) {
      aviso.textContent = 'Faltan letras por poner.';
      return;
    }
    if (esCorrecta(pista, valores.join(''))) {
      sonar('acierto');
      resolver();
      opciones.alResolver?.({ puntos: puntos(usadas), pistasUsadas: pistasUsadas(usadas) });
      return;
    }
    sonar('fallo');
    aviso.textContent = 'No es esa. ¡Prueba otra vez!';
    if (!movimientoReducido()) {
      grupo.classList.remove('criptico__casillas--tiembla');
      void grupo.offsetWidth; // reinicia la animación si se falla dos veces seguidas
      grupo.classList.add('criptico__casillas--tiembla');
    }
  }

  function ayudar(a: Marca | 'letra'): void {
    if (resuelta) return;
    if (a === 'letra') {
      // La primera casilla que no tiene ya su letra correcta.
      const i = valores.findIndex((v, k) => !fija(k) && v !== solucion[k]);
      if (i < 0 || usadas.letras.length >= MAX_LETRAS) {
        aviso.textContent = i < 0 ? 'Ya está todo bien: ¡compruébalo!' : '';
        return;
      }
      usadas.letras.push(i);
      valores[i] = solucion[i] ?? '';
      if (cursor === i) mover(1);
    } else {
      if (usadas[a]) return;
      usadas[a] = true;
    }
    guardarMemoria(opciones.memoria, usadas);
    sonar('sello');
    aviso.textContent = `${NOMBRE[a]}: −${COSTE[a]} puntos.`;
    if (!libre(cursor)) mover(1, -1);
    pintar();
  }

  // Las teclas y casillas no se quedan el foco: así Intro sigue comprobando y el teclado físico sigue escribiendo.
  raiz.addEventListener('mousedown', (e) => {
    if ((e.target as Element).closest('.criptico__tecla, .criptico__casilla')) e.preventDefault();
  });

  raiz.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b || b.disabled || resuelta) return;
    if (b.matches('.criptico__tecla, .criptico__casilla')) raiz.focus({ preventScroll: true });
    if (b.classList.contains('criptico__casilla')) {
      const i = Number(b.dataset.i);
      if (libre(i)) cursor = i;
      pintarCasillas();
    } else if (b === borrarBtn) borrar();
    else if (b === comprobarBtn) comprobar();
    else if (b.dataset.ayuda) ayudar(b.dataset.ayuda as Marca | 'letra');
    else if (b.value) escribir(b.value);
  });

  raiz.addEventListener('keydown', (e) => {
    if (resuelta || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    // Intro y espacio sobre un botón ya lo pulsan: no se duplica la acción.
    if ((k === 'Enter' || k === ' ') && e.target instanceof HTMLButtonElement) return;
    const letra = k.length === 1 ? letras(k) : '';
    if (letra) escribir(letra);
    else if (k === 'Backspace') borrar();
    else if (k === 'Delete') {
      if (libre(cursor)) valores[cursor] = '';
      pintarCasillas();
    } else if (k === 'ArrowRight') {
      mover(1);
      pintarCasillas();
    } else if (k === 'ArrowLeft') {
      mover(-1);
      pintarCasillas();
    } else if (k === 'Enter') comprobar();
    else return;
    e.preventDefault();
  });

  if (!libre(cursor)) mover(1, -1);
  raiz.dataset.estado = 'jugando';
  if (opciones.resuelta) resolver();
  else pintar();
  return raiz;
}
