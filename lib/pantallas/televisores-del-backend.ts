/**
 * Los televisores contra el Backend (SPEC-23): la lista del panel, la
 * identidad del equipo en la pantalla del PIN y como saber que un televisor
 * quedo desvinculado.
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

// --- El panel -------------------------------------------------------------------------

export interface Televisor {
  id: string
  nombre: string
  creadoEn: string | null
  ultimaConexion: string | null
  versionApp: string | null
  conectado: boolean
  /** El grupo de televisores (SPEC-25); null = sin grupo, muestra todo. */
  grupoId: string | null
}

export interface PinDeTelevisores {
  pin: string
  creadoEn: string | null
  /** El grupo al que paso este PIN general (SPEC-25), o null si sigue mostrando todo. */
  cedidoAGrupo: string | null
  /** Si ese grupo todavia lo usa. */
  cedidoEnUso: boolean
}

export interface ListaDeTelevisores {
  televisores: Televisor[]
  pin: PinDeTelevisores | null
}

/** Un televisor del Backend; sin `id` no se puede renombrar ni desvincular: se descarta. */
export function televisorDesdeElBackend(valor: unknown): Televisor | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  if (!id) return null
  return {
    id,
    nombre: texto(valor.name) ?? 'Televisor sin nombre',
    creadoEn: fecha(valor.createdAt),
    ultimaConexion: fecha(valor.lastConnectionAt),
    versionApp: texto(valor.appVersion),
    conectado: valor.connected === true,
    grupoId: texto(valor.groupId),
  }
}

export function pinDesdeElBackend(valor: unknown): PinDeTelevisores | null {
  if (!esObjeto(valor)) return null
  const pin = texto(valor.pin)
  if (!pin) return null
  return { pin, creadoEn: fecha(valor.createdAt), cedidoAGrupo: texto(valor.cededTo), cedidoEnUso: valor.cededInUse === true }
}

/** `GET /screens`, en el orden en que llega (del mas nuevo al mas viejo). */
export function listaDesdeElBackend(respuesta: unknown): ListaDeTelevisores {
  if (!esObjeto(respuesta)) return { televisores: [], pin: null }
  const televisores = Array.isArray(respuesta.screens)
    ? respuesta.screens.map(televisorDesdeElBackend).filter((t): t is Televisor => t !== null)
    : []
  return { televisores, pin: pinDesdeElBackend(respuesta.pin) }
}

/** El nombre como lo acepta el Backend: de 1 a 60 letras. */
export const MAXIMO_NOMBRE_DEL_TELEVISOR = 60

export function errorDelNombre(nombre: string): string | null {
  const limpio = nombre.trim()
  if (!limpio) return 'Escribe un nombre para el televisor.'
  if (limpio.length > MAXIMO_NOMBRE_DEL_TELEVISOR) return `El nombre puede tener hasta ${MAXIMO_NOMBRE_DEL_TELEVISOR} letras.`
  return null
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

/** El nombre que trae el 201 de `POST /screens/link` ("Televisor 3"). */
export function nombreDelVinculo(cuerpo: unknown): string | null {
  return esObjeto(cuerpo) ? texto(cuerpo.name) : null
}

/**
 * `GET /screens/link`: la espera del equipo en la forma de
 * `lib/seguridad/espera-de-pin.ts` (`blockedUntil` + `message`), o `null` si
 * no esta bloqueado.
 */
export function esperaDelEquipo(cuerpo: unknown): { blockedUntil: string; message: string } | null {
  if (!esObjeto(cuerpo) || cuerpo.blocked !== true) return null
  const hasta = fecha(cuerpo.until)
  if (!hasta) return null
  return { blockedUntil: hasta, message: texto(cuerpo.message) ?? 'Este televisor quedo bloqueado. Espera y vuelve a intentarlo.' }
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
