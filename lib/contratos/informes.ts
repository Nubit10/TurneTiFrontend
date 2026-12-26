/**
 * CONTRATO CON EL BACKEND: HISTORIAL DE TURNOS y REPORTES (SPEC-27 del
 * Backend; SPEC-31 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET /api/history          ?from&to&professionalId&serviceId&status   (seccion `history`)
 *   GET /api/reports/tickets  ?from&to&serviceId&officeId&professionalId&status&floor&roomId   (seccion `reports`)
 *
 * Fechas AAAA-MM-DD, hasta 92 dias. Sin fechas: historial = ayer, reportes =
 * hoy. Errores con `message`: 400, 403, 429 (`Retry-After`).
 *
 * Sin codigo de turno (SPEC-48): `code` y `ticketCode` pueden seguir llegando
 * hasta la fase 2 del Backend, pero no se leen, y el filtro `code` ya no se manda.
 */
export type HistoryStatus = 'NOT_ARRIVED' | 'UNCLOSED' | 'ATTENDED' | 'ABSENT'
export type CierreSinConfirmarDelBackend = 'NEXT' | 'END_OF_DAY'

export interface HistoryRow {
  appointmentId: string
  date: string
  /** HH:mm, hora del negocio. */
  time: string
  startsAt: string
  patientName: string
  /** `null` si el archivo de citas no lo trae (SPEC-58). */
  patientDocument: string | null
  documentType: string | null
  professionalId: string
  serviceId: string
  officeId: string | null
  status: HistoryStatus
  arrivedAt: string | null
  firstCalledAt: string | null
  recalls: string | null
  movedFrom: string | null
  unconfirmedClose: CierreSinConfirmarDelBackend | null
}

export interface DoctorDay {
  date: string
  professionalId: string
  shift: 'MORNING' | 'AFTERNOON' | 'FULL_DAY' | null
  from: string
  to: string
  scheduled: number
  attended: number
  absent: number
  notArrived: number
  unclosed: number
  moved: number
}

export interface History {
  from: string
  to: string
  appointments: HistoryRow[]
  doctorsByDay: DoctorDay[]
  truncated: boolean
}

export type TicketStatus = 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

export interface ReportRow {
  ticketId: string
  date: string
  status: TicketStatus
  arrivedAt: string
  firstCalledAt: string | null
  servedAt: string | null
  closedAt: string | null
  patient: string
  document: string
  professionalId: string | null
  professional: string
  serviceId: string
  service: string
  officeId: string | null
  office: string
  procedure: string
  recalls: string
  unconfirmedClose: CierreSinConfirmarDelBackend | null
}

export interface ReportByProfessional {
  professionalId: string | null
  name: string
  service: string
  total: number
  attended: number
  absent: number
  cancelled: number
  pending: number
  attendedPercent: number
  averageWaitMin: number | null
}

export interface Report {
  from: string
  to: string
  rows: ReportRow[]
  summary: {
    total: number
    attended: number
    absent: number
    averageWaitMin: number | null
    byStatus: Record<TicketStatus, number>
  }
  /** Cuentan TODO el periodo filtrado aunque `rows` venga recortado. */
  byProfessional: ReportByProfessional[]
  truncated: boolean
}

export const RUTA_HISTORIAL = '/api/history'
export const RUTA_REPORTE_DE_TURNOS = '/api/reports/tickets'
/** Los turnos de hoy, por llegada, para "Turnos en curso" (seccion `tickets`, SPEC-45 del Backend). */
export const RUTA_TURNOS_DE_HOY = '/api/tickets/today'
export const DIAS_MAXIMOS_DEL_PERIODO = 92
