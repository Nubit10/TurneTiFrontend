/**
 * CONTRATO CON EL BACKEND: soporte tecnico con tickets (SPEC-66; SPEC-55 del
 * Backend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Quien pide ayuda usa `RUTA_SOPORTE` (personal) o `RUTA_SOPORTE_DEL_MEDICO`;
 * el super administrador, `RUTA_SOPORTE_DE_LA_PLATAFORMA`:
 *
 *   GET   …/summary                 -> { schedule, unread, open }
 *   GET   …/tickets                 -> { schedule, limits, total, items }
 *   POST  …/tickets                 multipart topic, text, file? -> DetalleDelTicket
 *   GET   …/tickets/:id             -> DetalleDelTicket
 *   POST  …/tickets/:id/messages    multipart text?, file? -> DetalleDelTicket
 *   POST  …/tickets/:id/read        -> 204
 *   GET   …/files/:messageId        -> los bytes
 *
 * Solo la plataforma: `PATCH …/tickets/:id { isPriority }`,
 * `POST …/tickets/:id/close` (borra los archivos) y `GET …/stream` (SSE).
 */
export const RUTA_SOPORTE = '/api/support'
export const RUTA_SOPORTE_DEL_MEDICO = '/api/doctor/support'
export const RUTA_SOPORTE_DE_LA_PLATAFORMA = '/api/platform/support'
export const RUTA_CANAL_DE_SOPORTE = '/api/platform/support/stream'

export type BaseDeSoporte = typeof RUTA_SOPORTE | typeof RUTA_SOPORTE_DEL_MEDICO | typeof RUTA_SOPORTE_DE_LA_PLATAFORMA

export type TemaDeSoporte = 'SCREEN' | 'VOICE' | 'APPOINTMENTS' | 'CALLS' | 'ACCESS' | 'OTHER'
export type RolDeSoporte = 'ADMIN' | 'ADMISSIONS' | 'PORTER' | 'DOCTOR'
export type EstadoDelTicket = 'open' | 'paused' | 'closed'
export type ClaseDeArchivo = 'image' | 'video' | 'document'

export interface HorarioDeSoporte {
  attending: boolean
  /** Hasta cuando se atiende hoy; `null` si no se esta atendiendo. */
  until: string | null
  opensAt: string | null
  holiday: boolean
  hours: string
}

export interface LimitesDeSoporte {
  fileBytes: number
  filesPerTicket: number
  openTicketsPerPerson: number
  textLength: number
}

export interface MensajeDeSoporte {
  id: string
  fromSupport: boolean
  authorName: string
  text: string
  /** `available: false`: el ticket se cerro y el archivo se borro. */
  file: { name: string; kind: ClaseDeArchivo; type: string; bytes: number; available: boolean } | null
  createdAt: string
}

export interface TicketDeSoporte {
  id: string
  number: number
  topic: TemaDeSoporte
  state: EstadoDelTicket
  isPriority: boolean
  /** Lo abrio quien mira: solo ahi puede escribir. */
  mine: boolean
  unread: number
  business: { id: string; name: string; city: string | null; department: string | null }
  requester: { name: string; role: RolDeSoporte }
  last: { text: string; fromSupport: boolean; at: string }
  createdAt: string
  closedAt: string | null
}

export interface ListaDeTicketsDeSoporte {
  schedule: HorarioDeSoporte
  limits: LimitesDeSoporte
  total: number
  items: TicketDeSoporte[]
}

export interface DetalleDelTicket {
  schedule: HorarioDeSoporte
  limits: LimitesDeSoporte
  ticket: TicketDeSoporte & { messages: MensajeDeSoporte[] }
}

export interface ResumenDeSoporte {
  schedule: HorarioDeSoporte
  /** Mensajes sin leer por quien pregunta. */
  unread: number
  /** Tickets abiertos (los suyos, o todos para la plataforma). */
  open: number
}

/** El 409 al responder un ticket en pausa. */
export const CODIGO_SOPORTE_EN_PAUSA = 'support_paused'

/**
 * Avisos al celular y al computador del super administrador (Web Push):
 *   GET    /api/platform/push              -> { publicKey, devices }
 *   POST   /api/platform/push/devices      { endpoint, keys, device, site } -> lo mismo
 *   DELETE /api/platform/push/devices/:id  -> 204
 *   POST   /api/platform/push/test         -> { sent, failed }
 */
export const RUTA_AVISOS = '/api/platform/push'
export const RUTA_EQUIPOS_CON_AVISOS = '/api/platform/push/devices'
export const RUTA_PROBAR_AVISOS = '/api/platform/push/test'

export interface EstadoDeLosAvisos {
  publicKey: string
  devices: { id: string; device: string; endpoint: string; createdAt: string; lastSentAt: string | null }[]
}
