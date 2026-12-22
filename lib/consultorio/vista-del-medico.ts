/**
 * Lo que la vista del medico (SPEC-45) calcula sobre `GET /doctor/desk`:
 * textos legibles, pestañas de "Pacientes de hoy", busqueda y quien sigue.
 *
 * TypeScript puro: sin red, sin React. Lo usa `app/consultorio`.
 */
import type { EscritorioDelBackend, FilaDeLaAgendaDelMedico, TicketDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { estadoDeLaFila } from './escritorio'

const ZONA = 'America/Bogota'

/** "10:00 a. m." desde "10:00" / "7:05" o una fecha ISO (hora de Colombia). `null` si no hay. */
export function horaLegible(valor: string | null | undefined): string | null {
  if (!valor) return null
  const corta = /^(\d{1,2}):(\d{2})/.exec(valor)
  if (corta && !valor.includes('T')) {
    const h = Number(corta[1])
    const m = corta[2]
    if (h > 23) return null
    const h12 = h % 12 === 0 ? 12 : h % 12
    return `${h12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}`
  }
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return null
  const partes = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: ZONA }).formatToParts(fecha)
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''
  return `${parte('hour')}:${parte('minute')} ${parte('dayPeriod').toUpperCase() === 'AM' ? 'a. m.' : 'p. m.'}`
}

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e'])

/** "JUAN DE LA PÉREZ" → "Juan de la Pérez". Un nombre ya escrito con mayusculas y minusculas no se toca. */
export function nombreLegible(nombre: string): string {
  const limpio = nombre.trim().replace(/\s+/g, ' ')
  if (!limpio || limpio !== limpio.toLocaleUpperCase('es')) return limpio
  return limpio
    .toLocaleLowerCase('es')
    .split(' ')
    .map((palabra, i) => (i > 0 && MINUSCULAS.has(palabra) ? palabra : palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1)))
    .join(' ')
}

/** "1067839204" → "1.067.839.204"; "CC 1067839204" → "CC 1.067.839.204". Otro formato, tal cual. */
export function documentoLegible(documento: string): string {
  const limpio = documento.trim()
  const partes = /^([A-Za-z]{1,3})?\s*(\d{4,})$/.exec(limpio)
  if (!partes) return limpio
  const conPuntos = partes[2].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return partes[1] ? `${partes[1].toUpperCase()} ${conPuntos}` : conPuntos
}

const TITULOS = /^(dr|dra|doctor|doctora|md)\.?$/i

/** "Dr. Carlos Ramón de León" → "CR". */
export function iniciales(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => p && !TITULOS.test(p) && !MINUSCULAS.has(p.toLowerCase()))
  const letras = palabras.slice(0, 2).map((p) => p.charAt(0).toLocaleUpperCase('es'))
  return letras.join('') || '?'
}

/** Sin tildes ni mayusculas, para buscar. */
export const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Busca por nombre o documento (con o sin puntos). */
export function filtrarPorTexto(filas: readonly FilaDeLaAgendaDelMedico[], consulta: string): FilaDeLaAgendaDelMedico[] {
  const q = normalizar(consulta)
  if (!q) return [...filas]
  const qDigitos = q.replace(/[^\d]/g, '')
  return filas.filter((fila) => {
    if (normalizar(fila.patientName).includes(q)) return true
    return qDigitos.length > 0 && qDigitos === q.replace(/[\s.]/g, '') && fila.document.replace(/[^\d]/g, '').includes(qDigitos)
  })
}

export type PestanaDelMedico = 'espera' | 'atendidos' | 'sin-llegar'

export interface PestanasDelMedico {
  espera: FilaDeLaAgendaDelMedico[]
  atendidos: FilaDeLaAgendaDelMedico[]
  sinLlegar: FilaDeLaAgendaDelMedico[]
  /** Cuantos de "Atendidos" faltan por confirmar (cerrados al llamar a otro). */
  porConfirmar: number
}

/** La agenda en las tres pestañas, en el orden del Backend. El que esta en consulta va arriba, no en una pestaña. */
export function pestanasDelMedico(agenda: readonly FilaDeLaAgendaDelMedico[]): PestanasDelMedico {
  const espera = agenda.filter((f) => f.group === 'WAITING')
  const atendidos = agenda.filter((f) => f.group === 'ATTENDED' || f.group === 'NO_ANSWER')
  const sinLlegar = agenda.filter((f) => f.group === 'NOT_ARRIVED')
  return { espera, atendidos, sinLlegar, porConfirmar: atendidos.filter((f) => estadoDeLaFila(f) === 'sin-confirmar').length }
}

/**
 * Las enviadas por admisiones (`referred`, SPEC-47) como filas de la tabla:
 * sin cita ni documento. La que esta en consulta va arriba, no en la lista.
 */
export function filasEnviadas(escritorio: Pick<EscritorioDelBackend, 'referred'>): FilaDeLaAgendaDelMedico[] {
  return (escritorio.referred ?? [])
    .filter((e) => e.group !== 'IN_SERVICE')
    .map((e) => ({ ...e, appointmentId: e.ticket.id, patientName: e.ticket.patientName, document: '', appointmentTime: '' }))
}

/** Si es a quien llama «Llamar siguiente»: el primero de la fila, tenga cita o la envie admisiones. */
export const esQuienSigue = (escritorio: Pick<EscritorioDelBackend, 'queue'>, fila: FilaDeLaAgendaDelMedico): boolean =>
  fila.group === 'WAITING' && fila.ticket !== null && fila.ticket.id === escritorio.queue[0]?.id

/** Quien sigue: el primero de la fila del Backend (`queue`) con su fila de la agenda, si la hay. */
export function quienSigue(escritorio: Pick<EscritorioDelBackend, 'queue' | 'agenda'>): { ticket: TicketDelMedico; fila: FilaDeLaAgendaDelMedico | null } | null {
  const ticket = escritorio.queue[0]
  if (!ticket) return null
  return { ticket, fila: filaDelTicket(escritorio.agenda, ticket) }
}

/** La fila de la agenda de un turno (para el documento). */
export function filaDelTicket(agenda: readonly FilaDeLaAgendaDelMedico[], ticket: TicketDelMedico): FilaDeLaAgendaDelMedico | null {
  return agenda.find((f) => f.ticket?.id === ticket.id || (ticket.appointmentId !== null && f.appointmentId === ticket.appointmentId)) ?? null
}

/**
 * "Esperando hace 12 min" / "Esperando hace 1 h 5 min"; con `corto`, "12 min"
 * (para la tabla, bajo la hora de llegada). `null` sin llegada o con hora futura.
 */
export function tiempoEsperando(llegada: string | null, ahora: number, { corto = false } = {}): string | null {
  if (!llegada) return null
  const desde = new Date(llegada).getTime()
  if (Number.isNaN(desde) || desde > ahora) return null
  const minutos = Math.floor((ahora - desde) / 60_000)
  if (minutos < 1) return corto ? 'Recién llegó' : 'Acaba de llegar'
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  const lapso = minutos < 60 ? `${minutos} min` : `${horas} h${resto ? ` ${resto} min` : ''}`
  return corto ? `Espera ${lapso}` : `Esperando hace ${lapso}`
}

/** "Llamado 1 vez" / "Llamado 3 veces"; sin llamar, `null`. */
export function vecesLlamado(n: number): string | null {
  if (n <= 0) return null
  return n === 1 ? 'Llamado 1 vez' : `Llamado ${n} veces`
}
