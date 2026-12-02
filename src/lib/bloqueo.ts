/**
 * Cierre temporal por obras: hasta este instante la página entera queda tapada
 * por la pantalla de «estoy mejorando esto». Pasado el instante, el cierre deja
 * de existir solo, sin volver a publicar.
 */

/** 00:00 del 3 de diciembre de 2026 en Bogotá (UTC−5) = 05:00 UTC. */
export const FIN_BLOQUEO_MS = Date.UTC(2026, 11, 3, 5, 0, 0);

/** Ya leyó el mensaje y lo aceptó: al volver solo ve la cuenta atrás. */
export const CLAVE_BLOQUEO_ACEPTADO = 'adviento-daniela:bloqueo-aceptado';
