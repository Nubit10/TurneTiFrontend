/**
 * CONTRATO CON EL BACKEND: ENTREGAR TURNO y VENTANILLA (SPEC-28 del Backend;
 * SPEC-32 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Seccion `walk-in`:
 *   GET  /api/walk-in-tickets/services         -> ServicioDeEntregaDelBackend[]
 *   POST /api/walk-in-tickets { serviceId }    -> 201 { ticket, receipt }
 *   GET  /api/tickets/:id/receipt              -> comprobante (reimprimir)
 *
 * Seccion `counter`:
 *   GET  /api/counter/options                  -> OpcionDeVentanillaDelBackend[]
 *   GET  /api/counter?serviceId&officeId       -> EscritorioDeVentanillaDelBackend
 *   POST /api/counter/next { serviceId, officeId, openTicketId }  -> { ticket, closed }
 *   POST /api/counter/tickets/:id/repeat { timesCalledSeen }      -> { ticket, alreadyApplied }
 *   POST /api/counter/tickets/:id/attended     -> { ticket, alreadyApplied }
 *   POST /api/counter/tickets/:id/absent       -> { ticket, alreadyApplied }
 *
 * Errores con `message` en español. 404 al llamar = fila vacia. 409 con
 * `code: "stale_screen"` trae `openTicket`; otro 409 al llamar = la ventanilla
 * la usa otra persona.
 */

export interface ServicioDeEntregaDelBackend {
  id: string
  name: string
  prefix: string
  waiting: number
}

export interface TurnoDeVentanillaDelBackend {
  id: string
  code: string
  status: 'WAITING' | 'CALLED' | 'IN_ATTENTION' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'
  serviceId: string
  officeId: string | null
  arrivedAt: string
  waitingMinutes: number
  timesCalled: number
  firstCalledAt: string | null
  calledAt: string | null
  closedAt: string | null
  autoClosed: boolean
}

export interface OpcionDeVentanillaDelBackend {
  id: string
  name: string
  prefix: string
  waiting: number
  offices: { id: string; name: string; number: number | null; generic: boolean }[]
}

export interface EscritorioDeVentanillaDelBackend {
  service: { id: string; name: string; prefix: string }
  office: { id: string; name: string; number: number | null }
  waiting: { id: string; code: string; arrivedAt: string; waitingMinutes: number }[]
  open: TurnoDeVentanillaDelBackend | null
}

export const RUTA_SERVICIOS_DE_ENTREGA = '/api/walk-in-tickets/services'
export const RUTA_ENTREGAR_TURNO = '/api/walk-in-tickets'
export const RUTA_OPCIONES_DE_VENTANILLA = '/api/counter/options'
export const RUTA_LLAMAR_SIGUIENTE = '/api/counter/next'

export const rutaDelEscritorio = (servicioId: string, ventanillaId: string) =>
  `/api/counter?serviceId=${encodeURIComponent(servicioId)}&officeId=${encodeURIComponent(ventanillaId)}`

export type AccionSobreTurno = 'repeat' | 'attended' | 'absent'

export const rutaDeAccion = (turnoId: string, accion: AccionSobreTurno) =>
  `/api/counter/tickets/${encodeURIComponent(turnoId)}/${accion}`
