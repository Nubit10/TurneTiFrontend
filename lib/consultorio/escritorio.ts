/**
 * La pantalla del consultorio contra el Backend (SPEC-19): leer `desk`,
 * decidir que se le ofrece al medico en cada fila y traducir las respuestas
 * especiales (409 `confirm_call` / `stale_screen`, 404, 503).
 *
 * TypeScript puro: sin red, sin React. Lo usa `app/consultorio`.
 */
import type {
  ConfirmacionDeLlamado,
  EnviadaPorAdmisionesDelBackend,
  EscritorioDelBackend,
  FilaDeLaAgendaDelMedico,
  GrupoDeLaAgendaDelMedico,
  TicketDelMedico,
} from '@/lib/contratos/consultorio-del-medico'
import { aLaHora } from '@/lib/turnos/tiempo'

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const numero = (valor: unknown): number | null => (typeof valor === 'number' && Number.isFinite(valor) ? valor : null)

export function ticketDesdeBackend(valor: unknown): TicketDelMedico | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  if (!id) return null
  return {
    id,
    status: texto(valor.status) ?? 'WAITING',
    patientName: texto(valor.patientName) ?? '',
    appointmentId: texto(valor.appointmentId),
    appointmentTime: texto(valor.appointmentTime),
    arrivedAt: texto(valor.arrivedAt),
    late: valor.late === true,
    timesCalled: numero(valor.timesCalled) ?? 0,
    firstCalledAt: texto(valor.firstCalledAt),
    calledAt: texto(valor.calledAt),
    servedAt: texto(valor.servedAt),
    closedAt: texto(valor.closedAt),
    autoClosed: valor.autoClosed === true,
    closedByEndOfDay: valor.closedByEndOfDay === true,
    officeId: texto(valor.officeId),
    fromAdmissions: valor.fromAdmissions === true,
  }
}

const GRUPOS: readonly GrupoDeLaAgendaDelMedico[] = ['IN_SERVICE', 'WAITING', 'NO_ANSWER', 'ATTENDED', 'NOT_ARRIVED']

function filaDesdeBackend(valor: unknown): FilaDeLaAgendaDelMedico | null {
  if (!esObjeto(valor)) return null
  const appointmentId = texto(valor.appointmentId)
  if (!appointmentId) return null
  const grupo = GRUPOS.find((g) => g === valor.group) ?? 'NOT_ARRIVED'
  return {
    appointmentId,
    patientName: texto(valor.patientName) ?? '',
    document: texto(valor.document) ?? '',
    appointmentTime: texto(valor.appointmentTime) ?? '',
    group: grupo,
    ticket: ticketDesdeBackend(valor.ticket),
    queuePosition: numero(valor.queuePosition),
    recoverable: valor.recoverable === true,
    recallEndedAt: texto(valor.recallEndedAt),
  }
}

/** Una de `referred`; sin turno no se puede llamar: se descarta. */
function enviadaDesdeBackend(valor: unknown): EnviadaPorAdmisionesDelBackend | null {
  if (!esObjeto(valor)) return null
  const ticket = ticketDesdeBackend(valor.ticket)
  const grupo = GRUPOS.find((g) => g === valor.group)
  if (!ticket || !grupo) return null
  return { group: grupo, ticket, queuePosition: numero(valor.queuePosition), recoverable: valor.recoverable === true, recallEndedAt: texto(valor.recallEndedAt) }
}

function listaDe<T>(valor: unknown, leer: (v: unknown) => T | null): T[] {
  return Array.isArray(valor) ? valor.map(leer).filter((v): v is T => v !== null) : []
}

/** `GET /doctor/desk`, ya revisado. `null` si no trae al medico (respuesta que no es la pantalla). */
export function escritorioDesdeBackend(cuerpo: unknown): EscritorioDelBackend | null {
  if (!esObjeto(cuerpo) || !esObjeto(cuerpo.professional)) return null
  const office = esObjeto(cuerpo.office) ? cuerpo.office : null
  const service = esObjeto(cuerpo.service) ? cuerpo.service : null
  return {
    professional: { id: texto(cuerpo.professional.id) ?? '', name: texto(cuerpo.professional.name) ?? 'Médico' },
    office: office
      ? { id: texto(office.id) ?? '', name: texto(office.name) ?? '', number: numero(office.number), isActive: office.isActive !== false }
      : null,
    service: service ? { id: texto(service.id) ?? '', name: texto(service.name) ?? '' } : null,
    outOfUse: texto(cuerpo.outOfUse),
    date: texto(cuerpo.date) ?? '',
    currentTicket: ticketDesdeBackend(cuerpo.currentTicket),
    queue: listaDe(cuerpo.queue, ticketDesdeBackend),
    agenda: listaDe(cuerpo.agenda, filaDesdeBackend),
    referred: listaDe(cuerpo.referred, enviadaDesdeBackend),
  }
}

/** Cerrado solo al llamar a otro (o al terminar la jornada): el medico aun no dijo si vino. */
export function estaSinConfirmar(ticket: TicketDelMedico | null): boolean {
  return ticket !== null && ticket.status === 'ATTENDED' && ticket.autoClosed
}

export type EstadoDeLaFila = 'en-atencion' | 'en-espera' | 'sin-confirmar' | 'ausente' | 'atendido' | 'no-ha-llegado'

export function estadoDeLaFila(fila: FilaDeLaAgendaDelMedico): EstadoDeLaFila {
  if (fila.group === 'IN_SERVICE') return 'en-atencion'
  if (fila.group === 'WAITING') return 'en-espera'
  if (fila.group === 'NOT_ARRIVED' || !fila.ticket) return 'no-ha-llegado'
  if (estaSinConfirmar(fila.ticket)) return 'sin-confirmar'
  if (fila.ticket.status === 'ABSENT') return 'ausente'
  return fila.group === 'NO_ANSWER' ? 'ausente' : 'atendido'
}

export function rotuloDeLaFila(fila: FilaDeLaAgendaDelMedico): string {
  const estado = estadoDeLaFila(fila)
  if (estado === 'sin-confirmar') return fila.ticket?.closedByEndOfDay ? 'Cerrado al terminar la jornada' : 'Sin confirmar'
  if (estado === 'en-espera') return fila.queuePosition === 1 ? 'Es el próximo' : 'En espera'
  return ROTULO_DEL_ESTADO[estado]
}

const ROTULO_DEL_ESTADO: Record<EstadoDeLaFila, string> = {
  'en-atencion': 'En atención',
  'en-espera': 'En espera',
  'sin-confirmar': 'Sin confirmar',
  ausente: 'No se presentó',
  atendido: 'Atendido',
  'no-ha-llegado': 'No ha llegado',
}

export const TITULO_DEL_GRUPO: Record<GrupoDeLaAgendaDelMedico, string> = {
  IN_SERVICE: 'En atención',
  WAITING: 'En espera',
  NO_ANSWER: 'No respondió',
  ATTENDED: 'Atendidos',
  NOT_ARRIVED: 'No han llegado',
}

/** La agenda partida por grupo, en el orden del Backend (sin reordenar). Los grupos vacios no salen. */
export function agendaPorGrupo(agenda: readonly FilaDeLaAgendaDelMedico[]) {
  return GRUPOS.map((grupo) => ({ grupo, titulo: TITULO_DEL_GRUPO[grupo], filas: agenda.filter((f) => f.group === grupo) })).filter(
    (g) => g.filas.length > 0,
  )
}

export type AccionDelPanel = 'llamar' | 'si-vino' | 'no-vino' | 'volver-a-llamar'

export interface PanelDeLaFila {
  pregunta: string | null
  acciones: AccionDelPanel[]
  /** "El plazo para volver a llamar terminó a las HH:MM." */
  plazo: string | null
}

/**
 * Lo que se ofrece al tocar una fila de la agenda. Con el consultorio fuera
 * de uso (`apagado`) no se llama ni se vuelve a llamar; "Sí vino" / "No vino"
 * siguen (solo corrigen el registro).
 */
export function panelDeLaFila(fila: FilaDeLaAgendaDelMedico, apagado = false): PanelDeLaFila {
  const estado = estadoDeLaFila(fila)
  const plazo = fila.recallEndedAt ? `El plazo para volver a llamar terminó a las ${horaDelPlazo(fila.recallEndedAt)}.` : null
  const rellamar: AccionDelPanel[] = fila.recoverable && !apagado ? ['volver-a-llamar'] : []
  switch (estado) {
    case 'en-espera':
      return { pregunta: null, acciones: apagado || !fila.ticket ? [] : ['llamar'], plazo: null }
    case 'sin-confirmar':
      return { pregunta: '¿El paciente entró a la consulta?', acciones: ['si-vino', 'no-vino', ...rellamar], plazo }
    // «Volver a llamar» lo decide el Backend (`recoverable`): mientras dure su
    // plazo; vencido, se dice hasta qué hora se podía (`recallEndedAt`).
    case 'ausente':
      return { pregunta: fila.recoverable ? '¿Quieres volverlo a llamar?' : null, acciones: rellamar, plazo }
    case 'atendido':
      return { pregunta: fila.recoverable ? 'Ya lo atendiste. ¿Quieres volver a llamarlo?' : null, acciones: rellamar, plazo }
    default:
      return { pregunta: null, acciones: [], plazo: null }
  }
}

/** "HH:MM" en la hora de Colombia. Acepta una fecha ISO o una hora ya escrita. */
export function horaDelPlazo(valor: string): string {
  if (/^\d{1,2}:\d{2}$/.test(valor)) return valor.padStart(5, '0')
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return valor
  return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Bogota' }).format(fecha)
}

/** El cuerpo de "Llamar siguiente" y "Llamar": SIEMPRE con `openTicketId` (null si no hay nadie). */
export function cuerpoDeLlamado(abierto: TicketDelMedico | null, confirmadoPara?: string) {
  return { openTicketId: abierto?.id ?? null, ...(confirmadoPara ? { confirmedFor: confirmadoPara } : {}) }
}

/** `message` del Backend; si es arreglo (400 de validacion), el primero. */
export function primerMensaje(cuerpo: unknown): string | null {
  if (!esObjeto(cuerpo)) return null
  const { message } = cuerpo
  if (Array.isArray(message)) return message.map(texto).find((m) => m !== null) ?? null
  return texto(message) ?? texto(cuerpo.error)
}

function confirmacionDesdeBackend(valor: unknown): ConfirmacionDeLlamado | null {
  if (!esObjeto(valor)) return null
  const ticketId = texto(valor.ticketId)
  if (!ticketId) return null
  return {
    ticketId,
    patientName: texto(valor.patientName) ?? '',
    appointmentTime: texto(valor.appointmentTime),
    beforeTime: valor.beforeTime === true,
    appointmentsBefore: numero(valor.appointmentsBefore) ?? 0,
    late: valor.late === true,
    onTimeAhead: numero(valor.onTimeAhead) ?? 0,
  }
}

/** Datos que acompañan la pregunta de `confirm_call`. */
export function detallesDeLaConfirmacion(c: ConfirmacionDeLlamado): string[] {
  const lineas: string[] = []
  if (c.appointmentTime) lineas.push(`Cita ${aLaHora(c.appointmentTime)}.`)
  if (c.appointmentsBefore > 0) {
    lineas.push(c.appointmentsBefore === 1 ? 'Hay 1 cita antes que todavía no llega.' : `Hay ${c.appointmentsBefore} citas antes que todavía no llegan.`)
  }
  if (c.late) lineas.push('Llegó tarde.')
  if (c.onTimeAhead > 0) {
    lineas.push(c.onTimeAhead === 1 ? 'Hay 1 paciente que llegó a tiempo esperando.' : `Hay ${c.onTimeAhead} pacientes que llegaron a tiempo esperando.`)
  }
  return lineas
}

export const MENSAJE_SIN_PACIENTES = 'No hay pacientes en espera.'
export const MENSAJE_OCUPADO = 'El sistema está ocupado. Vuelve a intentarlo.'

export type FalloDelConsultorio =
  | { tipo: 'volver-al-pin' }
  | { tipo: 'confirmar'; mensaje: string; confirmacion: ConfirmacionDeLlamado }
  | { tipo: 'desactualizada'; mensaje: string }
  | { tipo: 'sin-pacientes'; mensaje: string }
  | { tipo: 'ocupado'; mensaje: string }
  | { tipo: 'error'; mensaje: string; recargar: boolean }

/** Lo que significa una respuesta fallida del Backend en esta pantalla. */
export function interpretarFallo(status: number, cuerpo: unknown, { esSiguiente = false } = {}): FalloDelConsultorio {
  if (status === 401) return { tipo: 'volver-al-pin' }
  const mensaje = primerMensaje(cuerpo)
  const codigo = esObjeto(cuerpo) ? cuerpo.code : undefined
  if (status === 409 && codigo === 'confirm_call') {
    const confirmacion = confirmacionDesdeBackend(esObjeto(cuerpo) ? cuerpo.confirmation : null)
    if (confirmacion) return { tipo: 'confirmar', mensaje: mensaje ?? '¿Quieres llamarlo de todas formas?', confirmacion }
  }
  if (status === 409 && codigo === 'stale_screen') {
    return { tipo: 'desactualizada', mensaje: mensaje ?? 'Esta pantalla no estaba al día. Ya se actualizó.' }
  }
  if (status === 404 && esSiguiente) return { tipo: 'sin-pacientes', mensaje: MENSAJE_SIN_PACIENTES }
  if (status === 503) return { tipo: 'ocupado', mensaje: MENSAJE_OCUPADO }
  return { tipo: 'error', mensaje: mensaje ?? 'No se pudo hacer. Vuelve a intentarlo.', recargar: status === 400 || status === 404 || status === 409 }
}
