/**
 * Los televisores contra el Backend (SPEC-23): la identidad del equipo en la
 * pantalla del PIN y sus esperas. El panel (salas y televisores) esta en
 * `salas-del-backend.ts` (SPEC-34).
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/televisores-del-backend.test.mjs`.
 */
type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const fecha = (valor: unknown): string | null => {
  const t = texto(valor)
  return t && !Number.isNaN(Date.parse(t)) ? t : null
}

// --- El equipo ------------------------------------------------------------------------

const FORMA_DEL_ID = /^[A-Za-z0-9_-]{8,100}$/

export function esIdDelEquipoValido(valor: unknown): valor is string {
  return typeof valor === 'string' && FORMA_DEL_ID.test(valor)
}

/** Un id al azar de 32 letras hexadecimales. `llenar` es `crypto.getRandomValues` (sirve sin https). */
export function generarIdDelEquipo(llenar: (bytes: Uint8Array) => Uint8Array): string {
  return Array.from(llenar(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// --- La vinculacion -------------------------------------------------------------------

/**
 * `GET /screens/link`: la espera del equipo en la forma de
 * `lib/seguridad/espera-de-pin.ts` (`blockedUntil` + `message`), o `null` si
 * no esta bloqueado.
 */
export function esperaDelEquipo(cuerpo: unknown): { blockedUntil: string; message: string } | null {
  if (!esObjeto(cuerpo) || cuerpo.blocked !== true) return null
  const hasta = fecha(cuerpo.until)
  if (!hasta) return null
  return { blockedUntil: hasta, message: texto(cuerpo.message) ?? 'Este televisor quedó bloqueado. Espera y vuelve a intentarlo.' }
}

/** El 429 de `POST /screens/link`: el mensaje y los segundos de `Retry-After`. */
export function esperaTrasDemasiadosIntentos(cuerpo: unknown, retryAfter: string | null): { message: string; segundos: number } {
  const segundos = retryAfter && /^\d+$/.test(retryAfter.trim()) ? Math.max(1, Number(retryAfter.trim())) : 60
  return { message: mensajeDelBackend(cuerpo) ?? 'Demasiados intentos. Espera y vuelve a intentarlo.', segundos }
}

/** El `message` de un error del Backend (Nest puede mandarlo como arreglo). */
export function mensajeDelBackend(cuerpo: unknown): string | null {
  if (!esObjeto(cuerpo)) return null
  if (Array.isArray(cuerpo.message)) return texto(cuerpo.message.filter((m) => typeof m === 'string').join(' '))
  return texto(cuerpo.message) ?? texto(cuerpo.error)
}
