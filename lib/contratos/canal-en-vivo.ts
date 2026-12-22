/**
 * CONTRATO CON EL BACKEND: el canal en vivo (SSE, SPEC-18 del Backend; SPEC-21
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET /api/realtime/stream  Bearer del personal (ADMIN u OPERATOR)
 *   GET /api/doctor/stream    Bearer de la sesion del medico
 *   GET /api/screens/stream   Bearer del televisor (SPEC-23)
 *
 * Cada mensaje trae `id:` (se manda de vuelta en `Last-Event-ID` al
 * reconectar) y `data:` con un JSON `{ type, ... }`. Los avisos no traen datos
 * del paciente: solo dicen QUE cambio. El token lo pone `proxy.ts`.
 */

export const RUTA_CANAL_DEL_PERSONAL = '/api/realtime/stream'
export const RUTA_CANAL_DEL_MEDICO = '/api/doctor/stream'

/** La casilla de un llamado. */
export interface SlotDelCanal {
  officeId: string
  officeName: string
  officeNumber: number | null
  /** `${officeId}:${professionalId}` */
  seat: string
  serviceId: string
  serviceName: string
  professionalId: string | null
  professionalName: string | null
  /** El turno llamado: con `timesCalled` dice si es el mismo llamado (SPEC-48). */
  ticketId: string
  calledAt: string
  timesCalled: number
  /** Siempre; `null` en un turno viejo sin nombre. */
  patientName: string | null
  /** SPEC-19 del Backend: solo si una columna activa de la cartelera los pide. */
  documentLast4?: string | null
  program?: string | null
  specialty?: string | null
}

export type MensajeDeControlDelCanal =
  | { type: 'channel.ready'; upToDate: boolean }
  | { type: 'heartbeat' }
  /** Solo `/doctor/stream`: la sesion del medico se cerro. No se reconecta. */
  | { type: 'session.closed' }
  /** Solo `/screens/stream` (SPEC-20 del Backend): desvincularon el televisor. No se reconecta. */
  | { type: 'screen.unlinked' }

export type EventoDelCanal =
  | { type: 'ticket.called'; slot: SlotDelCanal; repeated: boolean }
  | { type: 'office.freed'; officeId: string; seat: string }
  | { type: 'queue.changed'; serviceId: string; professionalId: string | null }
  | { type: 'board.changed' }
  | { type: 'settings.changed' }
  | { type: 'day.changed' }
