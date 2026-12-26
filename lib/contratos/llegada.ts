/**
 * CONTRATO CON EL BACKEND: registro de llegada y comprobante (SPEC-13 del
 * Backend, SPEC-18 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   POST /api/appointments/:id/arrival     (sin cuerpo) -> 201 RespuestaDeLlegadaDelBackend
 *   GET  /api/tickets/:ticketId/receipt    -> 200 ComprobanteDelBackend (o { receipt })
 *   POST /api/appointments/search          { document } o { name } -> 200 citas con ticket, cannotAdmitReason
 *
 * Lo pueden usar las cuentas con la seccion arrivals, appointments o agenda.
 * Errores `{ statusCode, message }` en español: 400 (cancelada, otro dia, ya
 * atendida, el medico no atiende hoy), 404 (no existe), 409 (cambio mientras
 * se registraba: volver a buscarla).
 *
 * El comprobante lleva el NOMBRE, sin codigo ni numero (SPEC-48): `code` y
 * `ticketCode` pueden seguir llegando hasta la fase 2 del Backend, no se leen.
 */

export type EstadoDelTurnoDelBackend = 'WAITING' | 'CALLED' | 'IN_ATTENTION' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

export interface TurnoDelBackend {
  id: string
  status: EstadoDelTurnoDelBackend
  appointmentTime: string
  arrivedAt: string
  late: boolean
}

export interface ComprobanteDelBackend {
  ticketId: string
  service: string
  /** `null` en una ventanilla: sin medico, consultorio ni hora de cita. */
  professional: string | null
  professionalId: string | null
  office: string | null
  officeId: string | null
  officeNumber: number | null
  /** La sala donde espera y su piso (SPEC-62 del Backend); null si el consultorio no tiene sala. */
  room: string | null
  floor: number | null
  appointmentTime: string | null
  /** `null` solo en un turno viejo sin nombre. */
  patientName: string | null
  ticketStatus: EstadoDelTurnoDelBackend
  late: boolean
  ahead: number
}

export interface RespuestaDeLlegadaDelBackend {
  ticket: TurnoDelBackend
  receipt: ComprobanteDelBackend
  alreadyRegistered: boolean
}

/**
 * Uno de los dos (SPEC-58). `name`: 3 letras o mas, todas las palabras en
 * cualquier orden y sin importar tildes. Hasta 20 citas de hoy y 20 de otros
 * dias. `patientDocument` puede venir `null` en la respuesta.
 */
export type CuerpoDeBusquedaDelBackend = { document: string } | { name: string }

export const rutaDeLaLlegada = (citaId: string) => `/api/appointments/${encodeURIComponent(citaId)}/arrival`
export const rutaDelComprobante = (turnoId: string) => `/api/tickets/${encodeURIComponent(turnoId)}/receipt`
export const RUTA_BUSQUEDA_DE_CITAS = '/api/appointments/search'
