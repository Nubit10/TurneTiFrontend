/**
 * El aviso, DENTRO DEL NAVEGADOR, de que el logo institucional cambio.
 *
 * Lo disparan Ajustes al subir o quitar el logo y el canal en vivo al recibir
 * `marca.cambiada` (ver `crearCanalEnVivo` en `lib/hooks.ts`); lo escucha cada
 * logo pintado (`LogoInstitucional`), que vuelve a pedir la imagen. Asi el
 * televisor, que no recarga nunca la pagina, cambia el logo sin reiniciarse.
 */
const EVENTO = 'turnos:logo-cambiado'

/**
 * Nunca lanza: lo llama el canal en vivo al conectar, y el logo es un adorno.
 * Que falle el repintado no puede tumbar el canal que trae los llamados.
 */
export function avisarLogoCambiado(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event(EVENTO))
    }
  } catch {
    // Sin logo nuevo hasta el proximo aviso; los turnos siguen llegando.
  }
}

/** Devuelve con que dejar de escuchar. */
export function alCambiarElLogo(hacer: () => void): () => void {
  window.addEventListener(EVENTO, hacer)
  return () => window.removeEventListener(EVENTO, hacer)
}
