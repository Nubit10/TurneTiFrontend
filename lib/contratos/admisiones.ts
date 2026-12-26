/**
 * CONTRATO CON EL BACKEND: ADMISIONES sin cita (SPEC-36 y SPEC-41 del Backend;
 * SPEC-39 y SPEC-47 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * En pantalla un `desk` es una "ventanilla" (SPEC-47); la API sigue con `desk`.
 *
 * Roles del negocio: `ADMIN`, `ADMISSIONS` (Admisionista, antes Operador) y
 * `PORTER` (Portero). Mandar `role: 'OPERATOR'` da 400.
 *
 * Usuarios (administrador):
 *   GET   /api/users/roles   -> RolDelBackend[] (tarjetas de rol)
 *   GET   /api/users         -> usuarios con `roomId`, `room: { id, name, floor } | null` y
 *                              `referralOffices: { id, name, number }[]`
 *   POST  /api/users         { fullName, username, password, role, area?, sections?, roomId?, referralOfficeIds? }
 *   PATCH /api/users/:id     { ...lo mismo, isActive? }   (pasar a ADMIN borra la sala)
 *   `referralOfficeIds`: la lista completa; sin el, se conserva; `[]` la vacia. Un
 *   puesto de admision o un servicio `queueMode: 'SHARED'` da 400.
 *   `admissionRoomIds` (portero, SPEC-47 del Backend): a que admisiones puede mandar; `[]` = todas.
 *   Al leer, `admissionRooms: { id, name, floor }[]`.
 *   `deskId` (admisionista): su ventanilla fija, o `null` = la elige al entrar (`roomId` limita
 *   entre cuales). Al leer, `desk: { id, name, number } | null`. 409 si se esta atendiendo a alguien.
 *   400 `La sala elegida no existe.`; portero con otra seccion que no sea
 *   `admission-register` -> 400 `El portero por ahora solo puede registrar personas.`
 *
 * Ventanillas de admisiones (seccion `screens`; pantalla Ventanillas, SPEC-50):
 *   GET    /api/rooms                 cada sala trae `desks[]` y `admissionsWaiting`
 *   POST   /api/rooms/:id/desks       { number, name?, userId?, screenIds? } -> 201 { room }
 *   PATCH  /api/desks/:id             { name?, number?, isActive?, roomId?, userId?: uuid | null } -> { room }
 *        `userId` (SPEC-44 del Backend) = la admisionista que la atiende: una persona, una
 *        ventanilla (asignarla la saca de la otra); null la suelta. 400 si no es una admisionista
 *        activa; 409 si se esta atendiendo a alguien. `desks[].assignedTo` dice quien es; una API
 *        anterior no manda ese campo y rechaza `userId`.
 *   DELETE /api/desks/:id             -> { room } (con historial se desactiva; 409 si atiende a alguien)
 *
 * Admisión, antes «Registrar persona» (seccion `admission-register`):
 *   GET  /api/admissions/rooms               -> SalaDeRegistroDelBackend[]
 *   POST /api/admissions/tickets             { firstName, lastName, roomId?, confirmDuplicate? } -> 201 { ticket, ahead }
 *        sin `roomId`: 400 `Elige a qué sala va.` si la cuenta puede mandar a varias;
 *        403 en una que no es del portero. `suggested` = la de menos espera
 *        409 { code: 'already_waiting', message, ticket } = ya espera hoy en esa sala
 *   GET  /api/admissions/tickets/mine        -> mis registros de hoy (30, mas nuevos primero)
 *   PATCH /api/admissions/tickets/:id        { firstName?, lastName?, roomId? } -> { ticket }
 *   POST /api/admissions/tickets/:id/cancel  -> { ticket }
 *        ya llamada -> 409 `Esta persona ya fue llamada: no se puede cambiar.`
 *
 * Llamar (seccion `admissions`):
 *   GET  /api/admissions/options             -> OpcionDeAdmisionDelBackend[]
 *        con ventanilla asignada solo llega esa (`assigned: true`); sin ella, las que no son de nadie.
 *        `openBy: { userId, name } | null` = otra persona la tiene abierta ahora (solo se avisa)
 *   GET  /api/admissions/desk?officeId=      -> EscritorioDeAdmisionDelBackend
 *   POST /api/admissions/next                { officeId, openTicketId } -> { ticket, closed }
 *        404 nadie espera; 409 `stale_screen` con `openTicket`; otro 409 = puesto de otra persona
 *   POST /api/admissions/tickets/:id/call    { officeId, openTicketId } (solo con `freeOrder`)
 *   POST /api/admissions/tickets/:id/repeat  { timesCalledSeen? } -> { ticket, alreadyApplied }
 *   POST /api/admissions/tickets/:id/attended | /absent -> { ticket, alreadyApplied }
 *
 * Enviar a un consultorio (SPEC-41 del Backend, seccion `admissions`):
 *   GET  /api/admissions/destinations        -> DestinoDelBackend[]
 *   POST /api/admissions/tickets/:id/refer   { officeId, professionalId?, confirmNotHere?, confirmDuplicate? }
 *        -> 200 { ticket, referral, alreadyApplied }  (la cierra como atendida Y la pone en la
 *        fila del medico: no se llama ademas a `/attended`). La misma ruta cambia el destino
 *        mientras el envio siga en `WAITING`.
 *   POST /api/admissions/direct              { deskId, firstName, lastName, officeId, professionalId?, ...lo mismo }
 *        -> 201 { ticket, referral }  (sin pasar por la fila de admisiones). El Frontend ya no
 *        la usa (SPEC-55): se registra en Admisión y se envía desde Atención.
 *        409 `doctor_not_here` -> `confirmNotHere`; `already_waiting` y `has_appointment`
 *        (con `appointment: { id, time }`) -> `confirmDuplicate`. Otro 409: mostrar y releer.
 *   `GET /admissions/desk` se relee cada 60 s: asi la API sabe que la ventanilla atiende.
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
  /** Se le eligen los consultorios a los que envia (SPEC-41 del Backend). */
  usesReferralOffices?: boolean
  defaultSections: string[]
}

export type EstadoDeAdmisionDelBackend = 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

/** A que consultorio la envio admisiones. */
export interface Referral {
  ticketId: string
  status: Exclude<EstadoDeAdmisionDelBackend, 'CANCELLED'>
  office: { id: string; name: string; number: number | null } | null
  professional: { id: string; name: string } | null
}

export interface DestinoDelBackend {
  office: { id: string; name: string; number: number | null; roomName: string | null; floor: string | null }
  available: boolean
  /** Por que no se puede enviar ahi; null si se puede. */
  reason: string | null
  doctors: {
    id: string
    name: string
    serviceName: string | null
    waiting: number
    /** Entro hoy con su PIN. */
    here: boolean
    hours: { from: string; to: string } | null
  }[]
}

export interface AdmissionTicket {
  id: string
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
  referral?: Referral | null
}

export interface PuestoDeLaSalaDelBackend {
  id: string
  name: string
  number: number
  isActive: boolean
  busyBy: { userId: string; name: string } | null
  assignedTo?: { userId: string; name: string } | null
}

export interface SalaDeRegistroDelBackend {
  id: string
  name: string
  floor: string | null
  waiting: number
  desksActive: number
  /** Ventanillas que atienden ahora. */
  desksInUse?: number
  mine: boolean
  /** La que conviene (solo una): la de la cuenta o la menos llena. */
  suggested?: boolean
}

export interface OpcionDeAdmisionDelBackend {
  id: string
  name: string
  floor: string | null
  waiting: number
  mine: boolean
  desks: { id: string; name: string; number: number; busyBy: { userId: string; name: string } | null; mine: boolean; assigned?: boolean }[]
}

export interface EscritorioDeAdmisionDelBackend {
  room: { id: string; name: string; floor: string | null }
  desk: { id: string; name: string; number: number }
  open: AdmissionTicket | null
  waiting: AdmissionTicket[]
  attendedToday: number
  /** Las ultimas 10 que atendio hoy esta cuenta en esta ventanilla. */
  recent?: AdmissionTicket[]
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

export const RUTA_DESTINOS_DE_ADMISION = '/api/admissions/destinations'
export const rutaParaEnviar = (id: string) => `${rutaDeLaPersona(id)}/refer`
