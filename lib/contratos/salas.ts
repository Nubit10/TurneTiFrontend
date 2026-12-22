/**
 * CONTRATO CON EL BACKEND: las SALAS y sus TELEVISORES, y el DISEÑO de cada
 * pantalla (SPEC-30 y SPEC-31 del Backend; SPEC-34 del Frontend). NO CAMBIAR
 * EL CONTRATO SOLO AQUI.
 *
 * Panel (Bearer del personal, seccion `screens`; sin ella 403; id de otro
 * negocio 404). Los errores traen `message` en español (a veces un arreglo):
 * se muestra tal cual.
 *
 *   GET    /api/rooms                         -> { rooms: Room[] }   (con `offices` y `screens[].devices`)
 *   POST   /api/rooms                         { name, floor? } -> 201 { room }
 *   PATCH  /api/rooms/:id                     { name?, floor? } -> { room }   (floor null o "" = sin piso)
 *   DELETE /api/rooms/:id                     -> { ok: true }
 *   PUT    /api/rooms/order                   { roomIds } (todas) -> { rooms }
 *   PUT    /api/rooms/:id/offices             { officeIds } (TODOS los de la sala) -> { room }   (SPEC-38 del Backend)
 *   PUT    /api/rooms/:id/display             { layout?, media? } -> { room }  (toda la sala)
 *   POST   /api/rooms/:id/screens             { name, show?, officeIds?, showAdmissions?, presentation? } -> 201 { screen, pin }
 *   PUT    /api/rooms/:id/screens/order       { screenIds } (todos los de la sala) -> { room }
 *   PATCH  /api/screens/:id                   { name?, roomId?, show?, officeIds?, showAdmissions?, presentation? } -> { screen }
 *   PUT    /api/screens/:id/display           { layout?: ScreenLayout | null, media?: ScreenMedia | null } -> { screen }
 *   POST   /api/screens/:id/pin               -> 201 { screen, pin }
 *   POST   /api/rooms/:id/screens/pair        { name, code, deviceName?, show?, officeIds?, showAdmissions?, presentation? } -> 201 { screen, device }
 *   POST   /api/screens/:id/pair              { code, name? } -> 200 { screen, device }   (AGREGA un aparato; maximo 3)
 *   PATCH  /api/screen-devices/:id            { name?, voice? } -> { device, screen }
 *   DELETE /api/screen-devices/:id            -> 204   (solo ese aparato)
 *   POST   /api/screens/:id/unlink            -> { screen }   (desvincula TODOS los aparatos)
 *   DELETE /api/screens/:id                   -> { ok: true }     (BORRA el televisor)
 *   GET    /api/screens/uncovered-offices     -> { applies, offices: { id, name, number, serviceName, roomId, doctorToday }[] }
 *   PATCH  /api/offices/:id                   { roomId: string | null } (ademas de lo de siempre; puesto de admision -> 400)
 *
 * `show`: 'room' (de fabrica) | 'offices' | 'all' | 'none' (ningun consultorio).
 * `showAdmissions` (de fabrica true): las ventanillas de admisiones de su sala.
 * 'none' con `showAdmissions: false` da 400. `officeIds` solo con
 * 'offices' y al menos uno (si no, 400). Ya en 'offices', no mandarlos
 * conserva los elegidos. `showAll` y `coverage` ya NO existen (400).
 *
 * Al menos una seccion visible (400 `La pantalla tiene que mostrar al menos una
 * sección.`); `showHeader` booleano (400 `"Mostrar encabezado" debe ser sí o no.`).
 *
 * Televisor: `POST /api/screens/link` -> { token, screenId, name, roomName, floor };
 * `GET /api/screens/board` trae ademas `screen: ScreenDisplay`. Canal (panel y
 * televisor): `screen.changed { screenIds }`.
 *
 * YA NO EXISTEN (404): `GET /screens`, `POST /screens/pin`,
 * `PUT /screens/:id/group`, `/screen-groups/*`.
 */
import type { PresentacionDelBackend } from './cobertura-de-televisor'

export type { PresentacionDelBackend } from './cobertura-de-televisor'

export const RUTA_SALAS = '/api/rooms'
export const RUTA_ORDEN_DE_SALAS = '/api/rooms/order'
export const RUTA_CONSULTORIOS_SIN_TELEVISOR = '/api/screens/uncovered-offices'

/** Un televisor tiene hasta 3 aparatos (SPEC-38 del Backend). */
export const MAXIMO_DE_APARATOS = 3

export const rutaDeLaSala = (id: string) => `${RUTA_SALAS}/${encodeURIComponent(id)}`
export const rutaDeConsultoriosDeLaSala = (id: string) => `${rutaDeLaSala(id)}/offices`
export const rutaDelDisenoDeLaSala = (id: string) => `${rutaDeLaSala(id)}/display`
export const rutaDeTelevisoresDeLaSala = (id: string) => `${rutaDeLaSala(id)}/screens`
export const rutaDelOrdenDeTelevisores = (id: string) => `${rutaDeLaSala(id)}/screens/order`

export const rutaDelTelevisor = (id: string) => `/api/screens/${encodeURIComponent(id)}`
export const rutaDelDisenoDelTelevisor = (id: string) => `${rutaDelTelevisor(id)}/display`
export const rutaDelPinDelTelevisor = (id: string) => `${rutaDelTelevisor(id)}/pin`
export const rutaVincularEnLaSala = (id: string) => `${rutaDeLaSala(id)}/screens/pair`
export const rutaAgregarAparato = (id: string) => `${rutaDelTelevisor(id)}/pair`
export const rutaDelAparato = (id: string) => `/api/screen-devices/${encodeURIComponent(id)}`
export const rutaParaDesconectar = (id: string) => `${rutaDelTelevisor(id)}/unlink`

/** Una seccion de la pantalla, en cuadros de una cuadricula de 12 × 12. */
export interface RegionDelBackend {
  visible: boolean
  x: number
  y: number
  w: number
  h: number
}

export interface DisenoDelBackend {
  /** Se puede esconder (SPEC-35 del Backend): el televisor queda de publicidad. */
  queue: RegionDelBackend
  video: RegionDelBackend
  images: RegionDelBackend
  /** Encabezado con logo, nombre y reloj. Si falta en lo que llega, true. */
  showHeader: boolean
}

export interface ContenidoDelBackend {
  /** null = todos los de la galeria; [] = ninguno. */
  videoIds: string[] | null
  imageIds: string[] | null
  slideSeconds: number
  videoMuted: boolean
}

export type LoQueMuestraElTelevisorDelBackend = 'room' | 'offices' | 'all' | 'none'

/** Un aparato fisico del televisor (hasta 3). */
export interface AparatoDelBackend {
  id: string
  /** "Pared norte" o "Aparato 2". */
  name: string
  /** Si dice el llamado en voz alta. */
  voice: boolean
  linkedAt: string
  /** Canal abierto ahora. */
  connected: boolean
  lastConnectionAt: string | null
  appVersion: string | null
  /** User-Agent visto al vincular. */
  agent: string | null
  ip: string | null
}

export interface ConsultorioDeLaSalaDelBackend {
  id: string
  name: string
  number: number | null
  serviceId: string | null
  serviceName: string | null
  isActive: boolean
}

export interface TelevisorDeLaSalaDelBackend {
  id: string
  roomId: string
  name: string
  position: number
  pin: string | null
  show: LoQueMuestraElTelevisorDelBackend
  /** Solo con show = 'offices'. */
  officeIds: string[]
  /** Las ventanillas de admisiones de su sala (SPEC-41 del Backend). */
  showAdmissions?: boolean
  /** Del mas viejo al mas nuevo, maximo 3. */
  devices: AparatoDelBackend[]
  connectedDevices: number
  presentation: PresentacionDelBackend | null
  layout: DisenoDelBackend
  media: ContenidoDelBackend
  /** Solo lectura: Turnos escondido (pantalla de publicidad). */
  adsOnly: boolean
  createdAt: string
}

export interface SalaDelBackend {
  id: string
  name: string
  floor: string | null
  position: number
  createdAt: string
  screens: TelevisorDeLaSalaDelBackend[]
  /** Sin los puestos de admision (esos van en `desks`). */
  offices: ConsultorioDeLaSalaDelBackend[]
}

export interface ConsultorioSinTelevisorDelBackend {
  id: string
  name: string
  number: number | null
  serviceName: string | null
  roomId: string | null
  doctorToday: string | null
}

export interface MedioDeLaPantallaDelBackend {
  id: string
  url: string
  posterUrl: string | null
  width: number
  height: number
  duration: number | null
  name: string
}

/** Lo que el televisor recibe en `screen` de su foto. */
export interface PantallaDelTelevisorDelBackend {
  id: string
  name: string
  roomName: string
  floor: string | null
  layout: DisenoDelBackend
  /** El aparato que pide la foto. Con `voice: false` no le llega la voz. */
  device?: { id: string; name: string; voice: boolean }
  /** Sin Turnos: `slots` llega `[]`, no hay `ticket.called` ni `voice.test`, `GET /screens/voice/:id` da 404. */
  adsOnly: boolean
  media: {
    videos: MedioDeLaPantallaDelBackend[]
    images: MedioDeLaPantallaDelBackend[]
    slideSeconds: number
    videoMuted: boolean
  }
}
