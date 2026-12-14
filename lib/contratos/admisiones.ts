/**
 * CONTRATO CON EL BACKEND: ADMISIONES sin cita (SPEC-36 del Backend; SPEC-39
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Roles del negocio: `ADMIN`, `ADMISSIONS` (Admisionista, antes Operador) y
 * `PORTER` (Portero). Mandar `role: 'OPERATOR'` da 400.
 *
 * Usuarios (administrador):
 *   GET   /api/users/roles   -> RolDelBackend[] (tarjetas de rol)
 *   GET   /api/users         -> usuarios con `roomId` y `room: { id, name, floor } | null`
 *   POST  /api/users         { fullName, username, password, role, area?, sections?, roomId? }
 *   PATCH /api/users/:id     { ...lo mismo, isActive? }   (pasar a ADMIN borra la sala)
 *   400 `La sala elegida no existe.`; portero con otra seccion que no sea
 *   `admission-register` -> 400 `El portero por ahora solo puede registrar personas.`
 *
 * Puestos de admision (seccion `screens`, en Salas y televisores):
 *   GET    /api/rooms                 cada sala trae `desks[]` y `admissionsWaiting`
 *   POST   /api/rooms/:id/desks       { number, name? } -> 201 { room }
 *   PATCH  /api/desks/:id             { name?, number?, isActive?, roomId? } -> { room }
 *   DELETE /api/desks/:id             -> { room } (con historial se desactiva; 409 si atiende a alguien)
 *
 * Registrar persona (seccion `admission-register`):
 *   GET  /api/admissions/rooms               -> SalaDeRegistroDelBackend[]
 *   POST /api/admissions/tickets             { firstName, lastName, roomId, confirmDuplicate? } -> 201 { ticket, ahead }
 *        409 { code: 'already_waiting', message, ticket } = ya espera hoy en esa sala
 *   GET  /api/admissions/tickets/mine        -> mis registros de hoy (30, mas nuevos primero)
 *   PATCH /api/admissions/tickets/:id        { firstName?, lastName?, roomId? } -> { ticket }
 *   POST /api/admissions/tickets/:id/cancel  -> { ticket }
 *        ya llamada -> 409 `Esta persona ya fue llamada: no se puede cambiar.`
 *
 * Llamar (seccion `admissions`):
 *   GET  /api/admissions/options             -> OpcionDeAdmisionDelBackend[]
 *   GET  /api/admissions/desk?officeId=      -> EscritorioDeAdmisionDelBackend
 *   POST /api/admissions/next                { officeId, openTicketId } -> { ticket, closed }
 *        404 nadie espera; 409 `stale_screen` con `openTicket`; otro 409 = puesto de otra persona
 *   POST /api/admissions/tickets/:id/call    { officeId, openTicketId } (solo con `freeOrder`)
 *   POST /api/admissions/tickets/:id/repeat  { timesCalledSeen? } -> { ticket, alreadyApplied }
 *   POST /api/admissions/tickets/:id/attended | /absent -> { ticket, alreadyApplied }
 *
 * Canal del personal: `admissions.changed { type, roomIds }` (los televisores
 * no lo reciben). Televisor: las casillas de los puestos traen `roomId` y,
 * con alguien llamado, `patientName` siempre.
 *
 * Errores `{ statusCode, message, code? }`: `message` se muestra tal cual.
 */

export type RolDelNegocio = 'ADMIN' | 'ADMISSIONS' | 'PORTER'

export interface RolDelBackend {
  role: RolDelNegocio
  label: string
  description: string
  usesRoom: boolean
  defaultSections: string[]
}

export type EstadoDeAdmisionDelBackend = 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

export interface AdmissionTicket {
  id: string
  /** ADM-004: para buscar; el televisor muestra el nombre. */
  code: string
  firstName: string
  lastName: string
  /** "Juan Pérez" */
  name: string
  status: EstadoDeAdmisionDelBackend
  room: { id: string; name: string; floor: string | null } | null
  /** Donde la llamaron. */
  desk: { id: string; name: string; number: number } | null
  arrivedAt: string
  /** Hasta el primer llamado (o hasta ahora). */
  waitingMinutes: number
  /** 1 = la siguiente; null si ya no espera. */
  position: number | null
  timesCalled: number
  calledAt: string | null
  closedAt: string | null
  registeredBy: { id: string; name: string; role: RolDelNegocio } | null
  calledBy: { id: string; name: string } | null
}

export interface PuestoDeLaSalaDelBackend {
  id: string
  name: string
  number: number
  isActive: boolean
  busyBy: { userId: string; name: string } | null
}

export interface SalaDeRegistroDelBackend {
  id: string
  name: string
  floor: string | null
  waiting: number
  desksActive: number
  mine: boolean
}

export interface OpcionDeAdmisionDelBackend {
  id: string
  name: string
  floor: string | null
  waiting: number
  mine: boolean
  desks: { id: string; name: string; number: number; busyBy: { userId: string; name: string } | null; mine: boolean }[]
}

export interface EscritorioDeAdmisionDelBackend {
  room: { id: string; name: string; floor: string | null }
  desk: { id: string; name: string; number: number }
  open: AdmissionTicket | null
  waiting: AdmissionTicket[]
  attendedToday: number
  canRegister: boolean
  freeOrder: boolean
}

export const RUTA_ROLES_DE_USUARIO = '/api/users/roles'
export const RUTA_USUARIOS = '/api/users'
export const rutaDelUsuario = (id: string) => `${RUTA_USUARIOS}/${encodeURIComponent(id)}`

export const rutaDePuestosDeLaSala = (salaId: string) => `/api/rooms/${encodeURIComponent(salaId)}/desks`
export const rutaDelPuesto = (puestoId: string) => `/api/desks/${encodeURIComponent(puestoId)}`

export const RUTA_SALAS_PARA_REGISTRAR = '/api/admissions/rooms'
export const RUTA_REGISTRAR_PERSONA = '/api/admissions/tickets'
export const RUTA_MIS_REGISTROS = '/api/admissions/tickets/mine'
export const rutaDeLaPersona = (id: string) => `${RUTA_REGISTRAR_PERSONA}/${encodeURIComponent(id)}`
export const rutaParaAnular = (id: string) => `${rutaDeLaPersona(id)}/cancel`

export const RUTA_OPCIONES_DE_ADMISION = '/api/admissions/options'
export const rutaDelEscritorioDeAdmision = (puestoId: string) => `/api/admissions/desk?officeId=${encodeURIComponent(puestoId)}`
export const RUTA_LLAMAR_SIGUIENTE_EN_ADMISION = '/api/admissions/next'
export type AccionSobreLaPersona = 'call' | 'repeat' | 'attended' | 'absent'
export const rutaDeAccionEnAdmision = (id: string, accion: AccionSobreLaPersona) => `${rutaDeLaPersona(id)}/${accion}`
