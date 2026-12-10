/**
 * CONTRATO CON EL BACKEND: los televisores de la sala (SPEC-20 del Backend;
 * SPEC-23 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Panel del administrador (seccion `screens`, Bearer del personal):
 *   GET    /api/screens            -> { screens, pin }
 *   POST   /api/screens/pin        -> { pin, createdAt }   crea o cambia el PIN
 *   PATCH  /api/screens/:id        { name } -> el televisor (400, 404)
 *   DELETE /api/screens/:id        -> { ok: true } (404)
 *
 * App del televisor:
 *   GET    /api/screens/link?businessCode=   X-Device-Id -> { blocked, until?, message? }
 *   POST   /api/screens/link       { businessCode, pin } X-Device-Id -> 201 { token, name } (401, 429)
 *   GET    /api/screens/board      Bearer del televisor -> la foto de `/tickets/board`
 *   GET    /api/screens/stream     Bearer del televisor -> canal SSE (como SPEC-18)
 *   GET    /api/screens/voice/:id  Bearer del televisor -> bytes del audio del llamado (SPEC-28)
 *   GET    /api/screens/app-version  publica -> { versionCode, version, url }
 *
 * EL TOKEN DEL TELEVISOR NO LLEGA A LA PAGINA (ADR-0002): `proxy.ts` hace el
 * `POST /api/screens/link`, guarda el token en la cookie `turnos_televisor`
 * (`HttpOnly`, solo `/api/screens`) y pone el Bearer en `board`, `stream` y `brand` (SPEC-29).
 * `DELETE /api/screens/link` no va al Backend: lo responde `proxy.ts` y borra
 * esa cookie (el televisor vuelve al PIN).
 */
import { RUTA_MARCA_DEL_TELEVISOR } from './marca'

export const RUTA_TELEVISORES = '/api/screens'
export const RUTA_PIN_DE_TELEVISORES = '/api/screens/pin'
export const RUTA_VINCULAR_TELEVISOR = '/api/screens/link'
export const RUTA_FOTO_DEL_TELEVISOR = '/api/screens/board'
export const RUTA_CANAL_DEL_TELEVISOR = '/api/screens/stream'

/** El audio del llamado para el televisor (SPEC-23 del Backend, SPEC-28): `GET /api/screens/voice/:id`. */
export const RUTA_AUDIO_DEL_TELEVISOR = '/api/screens/voice/'
export const rutaAudioDelTelevisor = (vozId: string) => `${RUTA_AUDIO_DEL_TELEVISOR}${encodeURIComponent(vozId)}`

/** Las rutas que salen con el token del televisor (y no con el del personal). */
export const RUTAS_CON_TOKEN_DEL_TELEVISOR = [RUTA_FOTO_DEL_TELEVISOR, RUTA_CANAL_DEL_TELEVISOR, RUTA_MARCA_DEL_TELEVISOR] as const

export function esRutaConTokenDelTelevisor(ruta: string): boolean {
  return (RUTAS_CON_TOKEN_DEL_TELEVISOR as readonly string[]).includes(ruta) || ruta.startsWith(RUTA_AUDIO_DEL_TELEVISOR)
}

export const COOKIE_DEL_TELEVISOR = 'turnos_televisor'
/** Lo mas que un navegador guarda una cookie (400 dias). Se renueva al vincular otra vez. */
export const SEGUNDOS_DE_LA_COOKIE_DEL_TELEVISOR = 400 * 24 * 60 * 60

/** Identifica el equipo en la pantalla del PIN, para frenar a quien prueba PINes. */
export const CABECERA_ID_DEL_EQUIPO = 'x-device-id'

/** El `code` del 401 cuando desvincularon el televisor. */
export const CODIGO_TELEVISOR_DESVINCULADO = 'screen_unlinked'
/** El `code` del 401 que da `proxy.ts` si este navegador no tiene televisor vinculado. */
export const CODIGO_TELEVISOR_SIN_VINCULAR = 'screen_not_linked'

export interface TelevisorDelBackend {
  id: string
  name: string
  createdAt: string
  lastConnectionAt: string | null
  appVersion: string | null
  /** Tiene el canal abierto AHORA (una foto: no se actualiza sola). */
  connected: boolean
}

export interface PinDeTelevisoresDelBackend {
  pin: string
  createdAt: string
}

export interface ListaDeTelevisoresDelBackend {
  screens: TelevisorDelBackend[]
  pin: PinDeTelevisoresDelBackend | null
}

export type EstadoDelEquipoDelBackend = { blocked: false } | { blocked: true; until: string; message: string }
