/**
 * CONTRATO CON EL BACKEND: parrilla de citas, consultorio temporal y
 * definitivo, cupo de consultorio y profesionales. NO CAMBIAR EL CONTRATO SOLO
 * AQUI (ver `docs/specs/SPEC-14-parrilla-y-consultorios.md` y SPEC-03).
 *
 *   POST /api/appointments/schedule/search                  { date, shift?, q?, serviceId?, limit? } -> 200 (seccion appointments o agenda)
 *   POST /api/appointments/schedule/:professionalId/search  { date, shift?, q?, serviceId?, limit?, offset? } -> 200, paginas de una tarjeta
 *        Los GET de antes, con lo mismo en la direccion, solo para el Backend sin la fase 2 (SPEC-48).
 *   POST /api/appointments                             { patientDocument, patientName, professionalId, date, time } -> 201 cita
 *   PATCH /api/appointments/:id/reschedule             { date, time, professionalId?, reason? } -> cita (solo programada)
 *   POST /api/appointments/:id/cancel                  { reason? } -> 200 cita
 *   GET  /api/appointments/target-professionals?date=  -> [{ serviceId, service, professionals: [{ id, name, office, shift }] }]
 *   POST /api/appointments/:id/change-professional     { professionalId, reason } -> 200 cita
 *   GET  /api/programs/by-professional | /api/specialties/by-professional
 *   POST /api/professionals/:id/temporary-office      { officeId, from, to, reason?, onConflict? } -> 201 { assignments, message }
 *   GET  /api/professionals/:id/usual-office           -> { temporaries: [...] }
 *   POST /api/professionals/:id/usual-office           { officeId, onConflict?, cancelTemporaries? } -> 200 { cancelled, message }
 *   GET  /api/office-assignments?date=                 -> [asignacion]
 *   POST /api/office-assignments/:id/cancel            -> { assignment, change }
 *   GET  /api/professionals?all=true&date=             -> [profesional con dayOffice]
 *   POST /api/professionals                            { name, serviceId, shift, fixedShift?, officeId? }
 *   PATCH /api/professionals/:id                       { ..., onConflict? } -> 200 | 409 | 400
 *   GET  /api/professionals/shifts-today               -> { date, shifts: [{ professionalId, shift }] }
 *   PUT  /api/professionals/:id/programs               { programIds }
 *   PUT  /api/professionals/:id/specialties            { specialtyIds }
 *   GET  /api/offices?all=true                         -> [consultorio]
 *   POST /api/offices                                  { name, serviceId, roomId, isActive?, number?, screenName? } -> 201; si algo es invalido, no crea nada
 *   PATCH /api/offices/:id                             lo mismo, todo opcional (la sala se cambia, no se quita); `screenName: null` lo quita; en una ventanilla de admision -> 400
 *
 * Un consultorio trae `screenName` (lo que ve y oye el paciente). Con el,
 * `label` y `effectiveNumber` son los del paciente: el personal usa `name`.
 * Trae `roomId` y `room: { id, name, floor } | null`: la sala donde esperan sus
 * pacientes (SPEC-62 del Backend); null si llego con la agenda y falta elegirla.
 *
 * 409 del cupo: `{ conflicts: [{ id, name, shift, patients }] }`; se reenvia el
 * mismo cuerpo con `onConflict: 'swap' | 'continue'`. Errores
 * `{ statusCode, message, error }` con `message` en español.
 */

export type JornadaDelBackend = 'MORNING' | 'AFTERNOON' | 'FULL_DAY'
export type AlChocarDelBackend = 'swap' | 'continue'

export interface FilaDelBackend {
  time: string
  bookable: boolean
}

export interface ColumnaDelBackend {
  professionalId: string
  name: string
  serviceId: string
  service: string
  officeId: string | null
  office: string | null
  officeService: string | null
  temporary: boolean
  appointments: number
}

export interface BloqueDelBackend {
  shift: 'MORNING' | 'AFTERNOON'
  label: string
  from: string
  to: string
  rows: FilaDelBackend[]
  columns: ColumnaDelBackend[]
  cells: Record<string, unknown[]>
}

export interface HorarioDelBackend {
  date: string
  appointmentMinutes: number
  blocks: BloqueDelBackend[]
  outsideHours: unknown[]
}

export interface ChoqueDelBackend {
  id: string
  name: string
  shift: JornadaDelBackend
  patients: number
}

export interface AsignacionDelBackend {
  id: string
  professionalId: string
  professional: string
  officeId: string
  office: string
  startDate: string
  endDate: string
  reason: string | null
  label: string
}

export interface TemporalDelMedicoDelBackend {
  id: string
  officeId: string
  office: string
  startDate: string
  endDate: string
  current: boolean
}

export type CambioDeLaCancelacion = 'cancelled' | 'trimmed' | 'none'

export const RUTA_HORARIO = '/api/appointments/schedule'
export const RUTA_CITAS = '/api/appointments'
export const RUTA_MEDICOS_DESTINO = '/api/appointments/target-professionals'
export const RUTA_PROGRAMAS_POR_MEDICO = '/api/programs/by-professional'
export const RUTA_ESPECIALIDADES_POR_MEDICO = '/api/specialties/by-professional'
export const RUTA_ASIGNACIONES = '/api/office-assignments'
export const RUTA_PROFESIONALES = '/api/professionals'
export const RUTA_JORNADAS_DE_HOY = '/api/professionals/shifts-today'
export const RUTA_CONSULTORIOS = '/api/offices'

export const rutaReprogramar = (citaId: string) => `${RUTA_CITAS}/${citaId}/reschedule`
export const rutaCancelarCita = (citaId: string) => `${RUTA_CITAS}/${citaId}/cancel`
export const rutaCambiarProfesional = (citaId: string) => `${RUTA_CITAS}/${citaId}/change-professional`
export const rutaTemporal = (profesionalId: string) => `${RUTA_PROFESIONALES}/${profesionalId}/temporary-office`
export const rutaHabitual = (profesionalId: string) => `${RUTA_PROFESIONALES}/${profesionalId}/usual-office`
export const rutaCancelarAsignacion = (id: string) => `${RUTA_ASIGNACIONES}/${id}/cancel`
export const rutaProgramasDelMedico = (profesionalId: string) => `${RUTA_PROFESIONALES}/${profesionalId}/programs`
export const rutaEspecialidadesDelMedico = (profesionalId: string) => `${RUTA_PROFESIONALES}/${profesionalId}/specialties`

/** Llaves del Backend que valen como permiso, ademas de las rutas del menu. */
export const LLAVE_CAMBIAR_PROFESIONAL = 'action:change-professional'
export const LLAVE_PROFESIONALES = 'professionals'

// ---------------------------------------------------------------------------
// SPEC-16 (SPEC-12 del Backend): agenda por jornada con tarjetas paginadas.
// Reemplaza a `HorarioDelBackend` (blocks / cells / rows / outsideHours).
// ---------------------------------------------------------------------------

export type JornadaDeLaAgenda = 'MORNING' | 'AFTERNOON'

export interface JornadaDeLaAgendaDelBackend {
  shift: JornadaDeLaAgenda
  label: string
  from: string
  to: string
  /** Citas de la jornada, ya filtradas por `q` y `serviceId`. */
  appointments: number
  /** Horas sugeridas para agendar a mano. */
  slots: string[]
}

export interface TarjetaDeLaAgendaDelBackend {
  professionalId: string
  name: string
  serviceId: string
  service: string
  officeId: string | null
  office: string | null
  officeServiceId: string | null
  officeService: string | null
  officeNumber: number | null
  temporary: boolean
  matchedBy: 'professional' | 'office' | 'patient' | null
  total: number
  attended: number
  /** Primera pagina de citas (10). */
  appointments: unknown[]
  hasMore: boolean
}

export interface AgendaDelBackend {
  date: string
  shift: JornadaDeLaAgenda
  summary: { appointments: number; attended: number; professionals: number }
  shifts: JornadaDeLaAgendaDelBackend[]
  cards: TarjetaDeLaAgendaDelBackend[]
}

export interface PaginaDeTarjetaDelBackend {
  professionalId: string
  offset: number
  limit: number
  total: number
  items: unknown[]
  hasMore: boolean
}

/** Citas por pagina de una tarjeta (el Backend acepta hasta 50). */
export const CITAS_POR_PAGINA = 10
