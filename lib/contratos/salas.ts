/**
 * CONTRATO CON EL BACKEND: los PISOS, sus SALAS DE ESPERA y sus TELEVISORES
 * (SPEC-62 del Backend; SPEC-74 aqui), y el DISEÑO de cada pantalla (SPEC-31).
 * NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Una sala esta en un piso (`floor`, de 1 a 99) y tiene consultorios y
 * ventanillas. Un televisor esta en un piso y muestra una o varias salas de
 * ese piso (`roomIds`); solo uno de publicidad puede no mostrar ninguna.
 *
 * Panel (Bearer del personal). Las rutas de salas, con la seccion `screens` u
 * `offices`; las de televisores, con `screens` (403 sin ella). Un id de otro
 * negocio, 404. Los errores traen `message` en español: se muestra tal cual.
 *
 *   GET    /api/rooms                  -> { rooms, screens, withoutRoom }   (`screens` vacio sin la seccion)
 *   POST   /api/rooms                  { name, floor } -> 201 { room }
 *   PATCH  /api/rooms/:id              { name?, floor? } -> { room }
 *   DELETE /api/rooms/:id              -> { ok: true }   (con consultorios o ventanillas activos, no se deja)
 *   PUT    /api/rooms/order            { roomIds } (todas) -> lo de GET /rooms
 *   POST   /api/screens                { name, floor, roomIds, presentation? } -> 201 { screen, pin }
 *   POST   /api/screens/pair           { code, name, floor, roomIds, deviceName?, presentation? } -> 201 { screen, device }
 *   PUT    /api/screens/order          { floor, screenIds } (todos los del piso) -> { screens }
 *   PUT    /api/screens/display        { floor, layout?, media? } -> { screens }   (todos los del piso)
 *   PATCH  /api/screens/:id            { name?, floor?, roomIds?, presentation? } -> { screen }   (con `floor` nuevo, `roomIds` obligatorio)
 *   PUT    /api/screens/:id/display    { layout?: ScreenLayout | null, media?: ScreenMedia | null } -> { screen }
 *   POST   /api/screens/:id/pin        -> 201 { screen, pin }
 *   POST   /api/screens/:id/pair       { code, name? } -> 200 { screen, device }   (AGREGA un aparato; maximo 3)
 *   PATCH  /api/screen-devices/:id     { name?, voice? } -> { device, screen }
 *   DELETE /api/screen-devices/:id     -> 204   (solo ese aparato)
 *   POST   /api/screens/:id/unlink     -> { screen }   (desvincula TODOS los aparatos)
 *   DELETE /api/screens/:id            -> { ok: true }     (BORRA el televisor)
 *
 * `withoutRoom`: consultorios activos sin sala (llegaron con la agenda). Sus
 * llamados no salen en ningun televisor hasta que se les elija una.
 *
 * Al menos una seccion visible (400 `La pantalla tiene que mostrar al menos una
 * sección.`); `showHeader` booleano (400 `"Mostrar encabezado" debe ser sí o no.`).
 *
 * Televisor: `POST /api/screens/link` -> { token, screenId, name, roomName, floor };
 * `GET /api/screens/board` trae ademas `screen: ScreenDisplay`. `roomName` son
 * los nombres de sus salas, juntos. Canal (panel y televisor): `screen.changed { screenIds }`.
 */
import type { PresentacionDelBackend } from './cobertura-de-televisor'

export type { PresentacionDelBackend } from './cobertura-de-televisor'

export const RUTA_SALAS = '/api/rooms'
export const RUTA_ORDEN_DE_SALAS = '/api/rooms/order'
export const RUTA_VINCULAR_TELEVISOR = '/api/screens/pair'
export const RUTA_ORDEN_DE_TELEVISORES = '/api/screens/order'
/** El diseño de todos los televisores de un piso. */
export const RUTA_DISENO_DEL_PISO = '/api/screens/display'

/** Un televisor tiene hasta 3 aparatos (SPEC-38 del Backend). */
export const MAXIMO_DE_APARATOS = 3

export const rutaDeLaSala = (id: string) => `${RUTA_SALAS}/${encodeURIComponent(id)}`

export const rutaDelTelevisor = (id: string) => `/api/screens/${encodeURIComponent(id)}`
export const rutaDelDisenoDelTelevisor = (id: string) => `${rutaDelTelevisor(id)}/display`
export const rutaDelPinDelTelevisor = (id: string) => `${rutaDelTelevisor(id)}/pin`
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

export interface TelevisorDelPisoDelBackend {
  id: string
  /** De 1 a 99. */
  floor: number
  name: string
  position: number
  pin: string | null
  /** Las salas de su piso que muestra. Vacia, solo en uno de publicidad. */
  roomIds: string[]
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

export interface ConsultorioDeLaSalaDelBackend {
  id: string
  name: string
  number: number | null
}

export interface SalaDelBackend {
  id: string
  name: string
  /** De 1 a 99. */
  floor: number
  position: number
  createdAt: string
  /** Los consultorios activos cuyos pacientes esperan aqui. Las ventanillas, en `desks` (`admisiones.ts`). */
  offices: ConsultorioDeLaSalaDelBackend[]
  /** Cuantas personas esperan hoy en admisiones. */
  admissionsWaiting: number
  /** Los nombres de los televisores que la muestran (sin los de publicidad). */
  shownIn: string[]
}

export interface PisosDelBackend {
  rooms: SalaDelBackend[]
  screens: TelevisorDelPisoDelBackend[]
  withoutRoom: ConsultorioDeLaSalaDelBackend[]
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
  /** Los nombres de sus salas, juntos; vacio en uno de publicidad. */
  roomName: string
  floor: number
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
