/**
 * Keep Auth.js and the route proxy on one deterministic cookie policy.
 *
 * Production is HTTPS-only, even when a reverse proxy forwards the request to
 * Next.js over HTTP. Deriving this from request headers can otherwise create
 * both secure and non-secure session cookies for the same browser.
 */
export const useSecureAuthCookies = process.env.NODE_ENV === 'production'

/**
 * Nombre propio, y no el de Auth.js: CliqCut comparte su sesion con todos los
 * subdominios de cliqcut.com con el nombre de fabrica. En demo.cliqcut.com el
 * navegador manda las dos, y Turnetix leia la ajena y pedia entrar otra vez.
 */
export const COOKIE_DE_LA_SESION = useSecureAuthCookies ? '__Secure-turnetix.session-token' : 'turnetix.session-token'

const sessionCookieBases = [
  'turnetix.session-token',
  '__Secure-turnetix.session-token',
  // Las de antes: se siguen borrando al salir.
  'authjs.session-token',
  '__Secure-authjs.session-token',
  'next-auth.session-token',
  '__Secure-next-auth.session-token',
] as const

export function isAuthSessionCookie(name: string) {
  return sessionCookieBases.some((base) => name === base || name.startsWith(`${base}.`))
}

export function isSecureCookieName(name: string) {
  return name.startsWith('__Secure-') || name.startsWith('__Host-')
}
