/**
 * La sesion del medico (SPEC-19): lo que `proxy.ts` saca de la respuesta de
 * `POST /doctor/session` y lo que la entrada con PIN muestra.
 *
 * TypeScript puro. El token se queda en el servidor del Frontend (cookie
 * `HttpOnly`): al navegador le llega la misma respuesta SIN el token.
 */

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)

/** El token del medico (`token`, o `accessToken` si el Backend lo llama asi). */
export function tokenDeLaSesion(cuerpo: unknown): string | null {
  if (!esObjeto(cuerpo)) return null
  return texto(cuerpo.token) ?? texto(cuerpo.accessToken) ?? texto(cuerpo.access_token)
}

/** La respuesta para el navegador: igual, sin ningun token. */
export function sinToken(cuerpo: unknown): unknown {
  if (!esObjeto(cuerpo)) return cuerpo
  const { token: _token, accessToken: _accessToken, access_token: _access, refreshToken: _refresh, ...resto } = cuerpo
  return resto
}

/** El nombre del medico en la respuesta del ingreso o de `GET /doctor/session`. */
export function nombreDelMedico(cuerpo: unknown): string | null {
  if (!esObjeto(cuerpo)) return null
  for (const llave of ['professional', 'doctor', 'user']) {
    const dentro = cuerpo[llave]
    if (esObjeto(dentro)) {
      const nombre = texto(dentro.name) ?? texto(dentro.nombre)
      if (nombre) return nombre
    }
  }
  return texto(cuerpo.professionalName) ?? texto(cuerpo.name) ?? texto(cuerpo.nombre)
}

/** Lo que vive la cookie del medico: el tope de 12 h de toda sesion del Frontend. */
export const SEGUNDOS_DE_LA_SESION_DEL_MEDICO = 12 * 60 * 60
