/**
 * CONTRATO CON EL BACKEND: sesion del medico y pantalla del consultorio
 * (SPEC-14 del Backend y su pantalla del consultorio; SPEC-19 del Frontend).
 * NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   POST   /api/doctor/session            { pin: "JPG-482193" } -> 201 { token, professional, business: { id, name, code, logoUrl } }
 *          (SPEC-40; PIN viejo de 6 digitos con `businessCode` hasta el 2026-12-28)
 *   GET    /api/doctor/session            -> 200 la sesion
 *   DELETE /api/doctor/session            -> 204
 *   GET    /api/doctor/session/lock       -> 200 { blockedUntil } (sin `businessCode`, SPEC-40)
 *   POST   /api/doctor/activity           -> 204
 *   GET    /api/doctor/desk               [?date=AAAA-MM-DD] -> 200 EscritorioDelBackend
 *   POST   /api/doctor/tickets/next       { openTicketId, confirmedFor?, pendingCloses? } -> 200 { ticket }
 *          pendingCloses: [{ ticketId, type: 'attended'|'absent', queuedAt }], max. 50 (SPEC-20)
 *   POST   /api/doctor/tickets/:id/call   { openTicketId, confirmedFor? }
 *   POST   /api/doctor/tickets/:id/repeat { timesCalledSeen }
 *   POST   /api/doctor/tickets/:id/attended
 *   POST   /api/doctor/tickets/:id/absent
 *   POST   /api/doctor/tickets/:id/confirm-close { result: 'ATTENDED' | 'ABSENT' }
 *   POST   /api/doctor/tickets/:id/recall { openTicketId }
 *   (las acciones responden 200 { ticket, alreadyApplied })
 *
 * Todas (menos el ingreso y `lock`) van con el token del MEDICO como Bearer.
 * Lo pone `proxy.ts` desde la cookie `turnos_medico`: el navegador no lo ve.
 * Errores Nest `{ statusCode, message, error }` (`message` puede ser arreglo).
 */

export type EstadoDelTicketDelMedico = 'WAITING' | 'CALLED' | 'IN_ATTENTION' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

/** Sin codigo de turno (SPEC-48): `code` puede seguir llegando hasta la fase 2 del Backend, no se lee. */
export interface TicketDelMedico {
  id: string
  status: EstadoDelTicketDelMedico | string
  patientName: string
  appointmentId: string | null
  appointmentTime: string | null
  arrivedAt: string | null
  late: boolean
  timesCalled: number
  firstCalledAt: string | null
  calledAt: string | null
  servedAt: string | null
  closedAt: string | null
  autoClosed: boolean
  closedByEndOfDay: boolean
  officeId: string | null
  /** La envio admisiones (SPEC-41 del Backend). */
  fromAdmissions?: boolean
}

export type GrupoDeLaAgendaDelMedico = 'IN_SERVICE' | 'WAITING' | 'NO_ANSWER' | 'ATTENDED' | 'NOT_ARRIVED'

export interface FilaDeLaAgendaDelMedico {
  appointmentId: string
  patientName: string
  document: string
  appointmentTime: string
  group: GrupoDeLaAgendaDelMedico
  ticket: TicketDelMedico | null
  queuePosition: number | null
  recoverable: boolean
  recallEndedAt: string | null
}

/** Enviada por admisiones: no tiene cita y no sale en `agenda`. */
export interface EnviadaPorAdmisionesDelBackend {
  group: GrupoDeLaAgendaDelMedico
  ticket: TicketDelMedico
  /** Cuenta a todos juntos, los de la agenda tambien. */
  queuePosition: number | null
  recoverable: boolean
  recallEndedAt: string | null
}

export interface EscritorioDelBackend {
  professional: { id: string; name: string }
  office: { id: string; name: string; number: number | null; isActive: boolean } | null
  service: { id: string; name: string } | null
  outOfUse: string | null
  date: string
  currentTicket: TicketDelMedico | null
  queue: TicketDelMedico[]
  agenda: FilaDeLaAgendaDelMedico[]
  referred?: EnviadaPorAdmisionesDelBackend[]
}

/** El 409 `confirm_call`: llamar antes de la hora o saltarse a los que llegaron a tiempo. */
export interface ConfirmacionDeLlamado {
  ticketId: string
  patientName: string
  appointmentTime: string | null
  beforeTime: boolean
  appointmentsBefore: number
  late: boolean
  onTimeAhead: number
}

export const RUTA_SESION_DEL_MEDICO = '/api/doctor/session'
export const RUTA_ACTIVIDAD_DEL_MEDICO = '/api/doctor/activity'
export const RUTA_ESCRITORIO = '/api/doctor/desk'
export const RUTA_BLOQUEO_DEL_PIN = '/api/doctor/session/lock'
export const rutaDelTicket = (id: string, accion: 'call' | 'repeat' | 'attended' | 'absent' | 'confirm-close' | 'recall') =>
  `/api/doctor/tickets/${encodeURIComponent(id)}/${accion}`
export const RUTA_LLAMAR_SIGUIENTE = '/api/doctor/tickets/next'

/** La cookie donde `proxy.ts` guarda el token del medico. */
export const COOKIE_DEL_MEDICO = 'turnos_medico'
