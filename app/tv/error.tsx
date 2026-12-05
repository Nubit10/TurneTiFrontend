'use client'

/**
 * Limite de errores de la app del televisor (`/tv`).
 *
 * El MISMO que el de la cartelera (`app/pantalla/error.tsx`): delante del
 * televisor no hay nadie que sepa recargar. Sin este archivo, una excepcion al
 * pintar subia al limite general, que espera un clic en "Reintentar" que nadie
 * va a dar. Este se recupera solo: vuelve a pintar con espera creciente y, si
 * sigue roto, recarga la pagina en cuanto el servidor contesta.
 */
import ErrorDelTelevisor from '@/app/pantalla/error'

export default ErrorDelTelevisor
