/**
 * La carta de la caja de música: la caja en 3D, «Darle cuerda» (abre la tapa,
 * gira la llave y suena «Noche de paz» mientras bailamos) y la playlist; si
 * todavía no tiene enlace, una notica de papel que avisa que viene en camino.
 */
import { acciones, boton, el, guardarComoImagen, objeto3d, rotulo, type De, type Piezas } from './comun';

const RESPALDO =
  '<path d="M18 46L50 34L82 46L82 52L18 52Z" fill="#e4372c" stroke="#141414" stroke-width="3" stroke-linejoin="round"/>' +
  '<rect x="18" y="52" width="64" height="32" fill="#e4372c" stroke="#141414" stroke-width="3"/>' +
  '<rect x="23" y="57" width="54" height="22" fill="none" stroke="#f5d223" stroke-width="3"/>' +
  '<path d="M82 66H88M88 60V72" stroke="#141414" stroke-width="3"/><ellipse cx="90" cy="60" rx="3" ry="5" fill="#f5d223" stroke="#141414" stroke-width="2"/><ellipse cx="90" cy="72" rx="3" ry="5" fill="#f5d223" stroke="#141414" stroke-width="2"/>' +
  '<g fill="#f5d223" stroke="#141414" stroke-width="2"><ellipse cx="34" cy="22" rx="5" ry="4"/><ellipse cx="64" cy="16" rx="5" ry="4"/></g>' +
  '<path d="M39 22V6L46 11M69 16V2L76 7" fill="none" stroke="#141414" stroke-width="2.5"/>';

export function pintar(s: De<'caja-musica'>, _dia: number, piezas: Piezas): HTMLElement[] {
  const { figura, listo } = objeto3d({
    etiqueta: `Tu caja de música, «${s.nombre}». Gírala con el dedo, el ratón o las flechas; con «Darle cuerda» se abre y suena «Noche de paz».`,
    pista: 'Gírala con el dedo',
    respaldo: RESPALDO,
    montar: async (lienzo) => (await import('../objetos/caja-musica')).montarCajaMusica(lienzo, { nombre: s.nombre }),
  });

  const cuerda = boton('Darle cuerda');
  cuerda.disabled = true;
  cuerda.setAttribute('aria-pressed', 'false');
  void listo.then((m) => {
    if (!m) {
      cuerda.hidden = true;
      return;
    }
    cuerda.disabled = false;
    cuerda.addEventListener('click', async () => {
      if (cuerda.getAttribute('aria-pressed') === 'true') {
        m.detener();
        return;
      }
      cuerda.setAttribute('aria-pressed', 'true');
      cuerda.textContent = 'Parar la música';
      await m.tocar();
      cuerda.setAttribute('aria-pressed', 'false');
      cuerda.textContent = 'Darle cuerda otra vez';
    });
  });

  // La playlist llega con su propio rótulo; se le pone el nombre de la nuestra.
  const titulo = `Nuestra playlist: «${s.nombre}»`;
  let playlist: HTMLElement[];
  if (s.playlist) {
    playlist = piezas.cancion(s.playlist);
    if (playlist[0]?.classList.contains('sorpresa__rotulo')) playlist[0].textContent = titulo;
    else playlist.unshift(rotulo(titulo));
  } else {
    playlist = [
      rotulo(titulo),
      el(
        'div',
        'caja-musica__pronto',
        el('p', 'caja-musica__sello', 'Muy pronto'),
        el('p', 'caja-musica__aviso', `La playlist «${s.nombre}» se está preparando: muy pronto suena aquí.`),
      ),
    ];
  }

  return [
    rotulo('Tu caja de música'),
    figura,
    acciones(cuerda, guardarComoImagen(listo, 'La caja de música', 'caja-de-musica.png')),
    ...playlist,
  ];
}
