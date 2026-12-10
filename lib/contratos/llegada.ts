/**
 * CONTRATO CON EL BACKEND: registro de llegada y comprobante (SPEC-13 del
 * Backend, SPEC-18 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   POST /api/appointments/:id/arrival     (sin cuerpo) -> 201 RespuestaDeLlegadaDelBackend
 *   GET  /api/tickets/:ticketId/receipt    -> 200 ComprobanteDelBackend (o { receipt })
 *   POST /api/appointments/search          { document } -> 200 citas con ticketCode, ticket, cannotAdmitReason
 *
 * Lo pueden usar las cuentas con la seccion arrivals, appointments o agenda.
 * Errores `{ statusCode, message }` en español: 400 (cancelada, otro dia, ya
 * atendida, el medico no atiende hoy), 404 (no existe), 409 (cambio mientras
 * se registraba: volver a buscarla).
 */

export type EstadoDelTurnoDelBackend = 'WAITING' | 'CALLED' | 'IN_ATTENTION' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

export interface TurnoDelBackend {
  id: string
  code: string
  status: EstadoDelTurnoDelBackend
  appointmentTime: string
  arrivedAt: string
  late: boolean
}

export interface ComprobanteDelBackend {
  code: string
  service: string
  professional: string
  office: string
  officeNumber: number | null
  appointmentTime: string
  patientName: string
  late: boolean
  ahead: number
}

export interface RespuestaDeLlegadaDelBackend {
  ticket: TurnoDelBackend
  receipt: ComprobanteDelBackend
  alreadyRegistered: boolean
}

export interface CuerpoDeBusquedaDelBackend {
  document: string
}

export const rutaDeLaLlegada = (citaId: string) => `/api/appointments/${encodeURIComponent(citaId)}/arrival`
export const rutaDelComprobante = (turnoId: string) => `/api/tickets/${encodeURIComponent(turnoId)}/receipt`
export const RUTA_BUSQUEDA_DE_CITAS = '/api/appointments/search'
