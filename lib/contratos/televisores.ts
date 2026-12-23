/**
 * CONTRATO CON EL BACKEND: los televisores de la sala (SPEC-20 del Backend;
 * SPEC-23 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Panel del administrador: salas y televisores, en `lib/contratos/salas.ts`
 * (SPEC-34). Ya no hay `GET /api/screens` ni PIN general.
 *
 * App del televisor (SPEC-40: sin escribir nada en el):
 *   POST   /api/screens/pairing           X-Device-Id -> 201 { pairingId, code, expiresAt, secret } (429 Retry-After)
 *   GET    /api/screens/pairing/:id       X-Pairing-Secret -> { status: 'waiting', expiresAt } | { status: 'expired' }
 *                                         | { status: 'linked', token, screen: { id, name, roomName, floor } } (una vez) | 404
 *   `proxy.ts` guarda el `token` de `linked` en la cookie y lo quita de la respuesta.
 *
 * La entrada vieja (codigo del negocio + PIN de 3 digitos; 410 desde el 2026-12-28):
 *   GET    /api/screens/link?businessCode=   X-Device-Id -> { blocked, until?, message? }
 *   POST   /api/screens/link       { businessCode, pin } X-Device-Id -> 201 { token, screenId, name, roomName, floor } (401, 429)
 *   GET    /api/screens/board      Bearer del televisor -> la foto de `/tickets/board`
 *   GET    /api/screens/stream     Bearer del televisor -> canal SSE (como SPEC-18)
 *   GET    /api/screens/voice/:id  Bearer del televisor -> bytes del audio del llamado (SPEC-28)
 *   GET    /api/screens/app-version  publica -> { versionCode, version, url }
 *
 * EL TOKEN DEL TELEVISOR NO LLEGA A LA PAGINA (ADR-0002): `proxy.ts` hace el
 * `POST /api/screens/link`, guarda el token en la cookie `turnos_televisor`
 * (`HttpOnly`, solo `/api/screens`) y pone el Bearer en `board`, `stream` y `brand` (SPEC-29).
 * `DELETE /api/screens/link` no va al Backend: lo responde `proxy.ts` y borra
 * esa cookie (el televisor vuelve al codigo).
 */
import { RUTA_MARCA_DEL_TELEVISOR } from './marca'

export const RUTA_VINCULAR_TELEVISOR = '/api/screens/link'
export const RUTA_EMPAREJAR_TELEVISOR = '/api/screens/pairing'
export const rutaDelEmparejamiento = (id: string) => `${RUTA_EMPAREJAR_TELEVISOR}/${encodeURIComponent(id)}`
/** `GET /api/screens/pairing/:id`: la que trae el token al vincular. */
export function esRutaDeUnEmparejamiento(ruta: string): boolean {
  return ruta.startsWith(`${RUTA_EMPAREJAR_TELEVISOR}/`) && ruta.length > RUTA_EMPAREJAR_TELEVISOR.length + 1
}
/** El secreto del emparejamiento: solo en memoria del televisor. */
export const CABECERA_SECRETO_DEL_EMPAREJAMIENTO = 'x-pairing-secret'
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
/** Lo mas que un navegador guarda una cookie (400 dias). `proxy.ts` la vuelve a poner cada dia que el televisor se usa. */
export const SEGUNDOS_DE_LA_COOKIE_DEL_TELEVISOR = 400 * 24 * 60 * 60

/** La marca de que la cookie ya se renovo hoy: vence al dia, y entonces se renueva otra vez (SPEC-60). */
export const COOKIE_DEL_TELEVISOR_AL_DIA = 'turnos_televisor_al_dia'
export const SEGUNDOS_ENTRE_RENOVACIONES = 24 * 60 * 60

/** Identifica el equipo en la pantalla del PIN, para frenar a quien prueba PINes. */
export const CABECERA_ID_DEL_EQUIPO = 'x-device-id'

/** El `code` del 401 cuando desvincularon el televisor. */
export const CODIGO_TELEVISOR_DESVINCULADO = 'screen_unlinked'
/** El `code` del 401 que da `proxy.ts` si este navegador no tiene televisor vinculado. */
export const CODIGO_TELEVISOR_SIN_VINCULAR = 'screen_not_linked'

export type EstadoDelEquipoDelBackend = { blocked: false } | { blocked: true; until: string; message: string }
