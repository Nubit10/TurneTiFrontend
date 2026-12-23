/**
 * El aviso, DENTRO DEL NAVEGADOR, de que el logo o el nombre del negocio
 * cambio (SPEC-29 y SPEC-51).
 *
 * Lo disparan Ajustes al subir o quitar el logo y el canal en vivo al recibir
 * `brand.changed` (ver `lib/api/canal-en-vivo.ts`); lo escucha
 * `useLogoDelNegocio`, que repinta cada logo. Asi el televisor, que no recarga
 * nunca la pagina, cambia el logo sin reiniciarse.
 *
 * Con `logo` (o `null`, el de fabrica) se pinta ese; sin el (`undefined`) se
 * vuelve a pedir al Backend. `nombre` solo cuenta si viene con el logo.
 */
import type { LogoDelNegocio } from './backend'

const EVENTO = 'turnos:logo-cambiado'

export type AvisoDeLogo = { logo: LogoDelNegocio | null | undefined; nombre?: string | null }

/**
 * Nunca lanza: lo llama el canal en vivo, y el logo es un adorno. Que falle
 * el repintado no puede tumbar el canal que trae los llamados.
 */
export function avisarLogoCambiado(logo?: LogoDelNegocio | null, nombre?: string | null): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent<AvisoDeLogo>(EVENTO, { detail: { logo, nombre } }))
    }
  } catch {
    // Sin logo nuevo hasta el proximo aviso; los turnos siguen llegando.
  }
}

/** Devuelve con que dejar de escuchar. */
export function alCambiarElLogo(hacer: (aviso: AvisoDeLogo) => void): () => void {
  const oyente = (evento: Event) => hacer((evento as CustomEvent<AvisoDeLogo>).detail ?? { logo: undefined })
  window.addEventListener(EVENTO, oyente)
  return () => window.removeEventListener(EVENTO, oyente)
}
