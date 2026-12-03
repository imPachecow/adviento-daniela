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
 */
export type Efecto = 'clavija' | 'sello' | 'acierto' | 'fallo' | 'plancha' | 'papel' | 'campana' | 'rascar';

/** Suena un efecto si el sonido está activo. Seguro de llamar siempre. */
export function sonar(_efecto: Efecto): void {
  /* la implementación llega con la tarea de sonido */
}

/** ¿El sonido está activo en este dispositivo? */
export function sonidoActivo(): boolean {
  return false;
}
