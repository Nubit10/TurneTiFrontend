/**
 * Registro de llegada contra el Backend (SPEC-18): el comprobante, el turno
 * que trae cada cita y la busqueda de Admisiones. TypeScript puro.
 */
import { pisoDesdeElBackend, pisoYSala } from '@/lib/pantallas/pisos'
import { diaColombia } from '@/lib/turnos/tiempo'
import type { CuerpoDeBusquedaDelBackend } from '@/lib/contratos/llegada'
import type { Cita, EstadoCita, EstadoTurno, TurnoDeLaCita } from '@/lib/turnos/types'

export type { TurnoDeLaCita }

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

function texto(objeto: Objeto, claves: readonly string[]): string | null {
  for (const clave of claves) {
    const valor = objeto[clave]
    if (typeof valor === 'string' && valor.trim()) return valor
    if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor)
  }
  return null
}

function numero(objeto: Objeto, claves: readonly string[]): number | null {
  for (const clave of claves) {
    const valor = objeto[clave]
    if (typeof valor === 'number' && Number.isFinite(valor)) return valor
    if (typeof valor === 'string' && valor.trim() && Number.isFinite(Number(valor))) return Number(valor)
  }
  return null
}

const ESTADO_DEL_TURNO: Record<string, EstadoTurno> = {
  WAITING: 'EN_ESPERA',
  CALLED: 'LLAMADO',
  IN_ATTENTION: 'EN_ATENCION',
  IN_PROGRESS: 'EN_ATENCION',
  ATTENDED: 'ATENDIDO',
  COMPLETED: 'ATENDIDO',
  ABSENT: 'AUSENTE',
  NO_SHOW: 'AUSENTE',
  CANCELLED: 'CANCELADO',
  CANCELED: 'CANCELADO',
}

/** En que va quien ya llego. */
export const ETIQUETA_DEL_TURNO: Record<EstadoTurno, string> = {
  EN_ESPERA: 'En espera',
  LLAMADO: 'Llamado',
  EN_ATENCION: 'En consulta',
  ATENDIDO: 'Atendido',
  AUSENTE: 'No respondió',
  CANCELADO: 'Cancelado',
}

/** `ticket` (o `ticketId` suelto) de una cita del Backend; `null` si no ha llegado. */
export function turnoDeLaCita(dto: unknown): TurnoDeLaCita | null {
  if (!esObjeto(dto)) return null
  const ticket = esObjeto(dto.ticket) ? dto.ticket : null
  const id = (ticket ? texto(ticket, ['id']) : null) ?? texto(dto, ['ticketId'])
  if (!ticket && !id) return null
  const estado = ticket ? texto(ticket, ['status']) : null
  return {
    id,
    estado: estado ? (ESTADO_DEL_TURNO[estado.toUpperCase()] ?? null) : null,
    tarde: ticket?.late === true,
  }
}

/** El comprobante que se le dicta al paciente. */
export interface ComprobanteDeLlegada {
  turnoId: string | null
  servicio: string | null
  profesional: string | null
  consultorio: string | null
  numeroConsultorio: number | null
  /** "Piso 2, Laboratorio": donde espera; null si no tiene sala. */
  dondeEspera: string | null
  /** "07:10" tal como lo manda el Backend. */
  horaCita: string | null
  paciente: string | null
  tarde: boolean
  /** Pacientes antes que el; `null` si no vino. */
  antes: number | null
}

export function comprobanteDesdeBackend(cuerpo: unknown): ComprobanteDeLlegada | null {
  if (!esObjeto(cuerpo)) return null
  const dto = esObjeto(cuerpo.receipt) ? cuerpo.receipt : cuerpo
  const turnoId = texto(dto, ['ticketId'])
  const paciente = texto(dto, ['patientName'])
  const servicio = texto(dto, ['service'])
  // Sin nada que decir no es un comprobante (p. ej. un `ticket` suelto).
  if (!paciente && !servicio) return null
  return {
    turnoId,
    servicio,
    profesional: texto(dto, ['professional']),
    consultorio: texto(dto, ['office']),
    numeroConsultorio: numero(dto, ['officeNumber']),
    dondeEspera: pisoYSala(pisoDesdeElBackend(dto.floor), texto(dto, ['room'])),
    horaCita: texto(dto, ['appointmentTime']),
    paciente,
    tarde: dto.late === true,
    antes: numero(dto, ['ahead']),
  }
}

export interface LlegadaRegistrada {
  comprobante: ComprobanteDeLlegada
  turnoId: string | null
  yaRegistrada: boolean
}

/** La respuesta 201 de `POST /appointments/:id/arrival`. */
export function llegadaDesdeBackend(cuerpo: unknown): LlegadaRegistrada | null {
  if (!esObjeto(cuerpo)) return null
  const ticket = esObjeto(cuerpo.ticket) ? cuerpo.ticket : null
  const comprobante = comprobanteDesdeBackend(cuerpo.receipt ?? ticket)
  if (!comprobante) return null
  return {
    comprobante,
    turnoId: (ticket ? texto(ticket, ['id']) : null) ?? comprobante.turnoId,
    yaRegistrada: cuerpo.alreadyRegistered === true,
  }
}

/** "Consultorio 3 · CONS 03- CONSULTA EXTERNA"; sin numero, solo el nombre. */
export function rotuloDelConsultorioDelComprobante(c: Pick<ComprobanteDeLlegada, 'consultorio' | 'numeroConsultorio'>): string | null {
  if (c.numeroConsultorio !== null && c.consultorio) return `Consultorio ${c.numeroConsultorio} · ${c.consultorio}`
  if (c.numeroConsultorio !== null) return `Consultorio ${c.numeroConsultorio}`
  return c.consultorio
}

/** "2 pacientes antes que usted", "1 paciente…", "Nadie antes que usted". */
export function pacientesAntes(antes: number): string {
  if (antes <= 0) return 'Nadie antes que usted'
  return `${antes} ${antes === 1 ? 'paciente' : 'pacientes'} antes que usted`
}

// ---------------------------------------------------------------------------
// Busqueda de Admisiones
// ---------------------------------------------------------------------------

/** Menos que esto trae a media institucion. */
const MINIMO_DEL_DOCUMENTO = 4
const MINIMO_DEL_NOMBRE = 3

/** Cuantas citas devuelve el Backend, como mucho, en cada lista. */
export const MAXIMO_DE_LA_BUSQUEDA = 20

/**
 * Lo escrito en el buscador de la llegada, listo para el Backend (SPEC-58): con
 * algun numero es un documento; sin numeros, un nombre. `falta` dice que mas
 * hay que escribir. Los pacientes de Kubapp no traen documento: solo salen por
 * el nombre.
 */
export type BusquedaEscrita = { cuerpo: CuerpoDeBusquedaDelBackend; falta: null } | { cuerpo: null; falta: string }

export function busquedaEscrita(texto: string): BusquedaEscrita {
  const limpio = texto.trim().replace(/\s+/g, ' ')
  if (/\d/.test(limpio)) {
    return limpio.replace(/[^\p{L}\d]/gu, '').length < MINIMO_DEL_DOCUMENTO
      ? { cuerpo: null, falta: `Del documento, escribe al menos ${MINIMO_DEL_DOCUMENTO} números.` }
      : { cuerpo: { document: limpio }, falta: null }
  }
  return limpio.replace(/[^\p{L}]/gu, '').length < MINIMO_DEL_NOMBRE
    ? { cuerpo: null, falta: `Del nombre, escribe al menos ${MINIMO_DEL_NOMBRE} letras.` }
    : { cuerpo: { name: limpio }, falta: null }
}

const ESTADO_DE_LA_CITA: Record<string, EstadoCita> = {
  SCHEDULED: 'PROGRAMADA',
  PENDING: 'PROGRAMADA',
  PRESENTED: 'PRESENTADO',
  ARRIVED: 'PRESENTADO',
  CHECKED_IN: 'PRESENTADO',
  ATTENDED: 'ATENDIDA',
  COMPLETED: 'ATENDIDA',
  CANCELLED: 'CANCELADA',
  CANCELED: 'CANCELADA',
}

/** Una cita de la busqueda, con lo que Admisiones necesita del turno. */
export interface CitaDeAdmision extends Cita {
  turno: TurnoDeLaCita | null
  profesionalNombre: string | null
  /** El consultorio de HOY; las de otro dia no lo traen (puede cambiar). */
  consultorio: string | null
  servicio: string | null
}

function horaCitaDe(dto: Objeto): string | null {
  const iso = texto(dto, ['scheduledAt', 'startsAt', 'dateTime', 'appointmentAt'])
  if (iso && !Number.isNaN(Date.parse(iso))) return iso
  const dia = texto(dto, ['date'])
  const hora = texto(dto, ['time', 'appointmentTime'])
  if (dia && hora && /^\d{4}-\d{2}-\d{2}/.test(dia) && /^\d{2}:\d{2}$/.test(hora)) return `${dia.slice(0, 10)}T${hora}:00-05:00`
  return null
}

export function citaDeAdmisionDesdeBackend(dto: unknown): CitaDeAdmision | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, ['id'])
  const horaCita = horaCitaDe(dto)
  const estado = ESTADO_DE_LA_CITA[(texto(dto, ['status']) ?? 'SCHEDULED').toUpperCase()]
  if (!id || !horaCita || !estado) return null
  const turno = turnoDeLaCita(dto)
  const profesional = esObjeto(dto.professional) ? dto.professional : null
  return {
    id,
    documentoPaciente: texto(dto, ['patientDocument', 'document']) ?? '',
    nombrePaciente: texto(dto, ['patientName']) ?? 'Paciente sin nombre',
    profesionalId: texto(dto, ['professionalId']) ?? (profesional ? texto(profesional, ['id']) : null) ?? '',
    servicioId: texto(dto, ['serviceId']) ?? '',
    horaCita,
    estado,
    noSeAdmisionaPorque: texto(dto, ['cannotAdmitReason']),
    turno,
    profesionalNombre: texto(dto, ['professionalName']) ?? (profesional ? texto(profesional, ['name']) : null),
    consultorio: texto(dto, ['office']),
    servicio: texto(dto, ['serviceName']),
  }
}

/** "Dr. Mario Paz · CONS 101 · Medicina general": lo que distingue dos citas del mismo paciente. */
export function conQuienEsLaCita(cita: Pick<CitaDeAdmision, 'profesionalNombre' | 'consultorio' | 'servicio'>): string | null {
  return [cita.profesionalNombre, cita.consultorio, cita.servicio].filter(Boolean).join(' · ') || null
}

function listaDe(valor: unknown): CitaDeAdmision[] {
  return (Array.isArray(valor) ? valor : [])
    .map(citaDeAdmisionDesdeBackend)
    .filter((cita): cita is CitaDeAdmision => cita !== null)
    .sort((a, b) => a.horaCita.localeCompare(b.horaCita))
}

/**
 * La respuesta de `POST /appointments/search`: una lista, o un objeto con la
 * lista (`appointments`, `items`, `today`) y quiza las de otros dias
 * (`others`, `otherDays`). Lo que no es de hoy va aparte: no se admisiona.
 */
export function busquedaDesdeBackend(cuerpo: unknown, hoy: string): { citas: CitaDeAdmision[]; otras: CitaDeAdmision[] } {
  const objeto = esObjeto(cuerpo) ? cuerpo : null
  const principal = Array.isArray(cuerpo)
    ? cuerpo
    : objeto
      ? (objeto.appointments ?? objeto.items ?? objeto.today ?? objeto.data ?? [])
      : []
  const aparte = objeto ? (objeto.others ?? objeto.otherDays ?? objeto.upcoming ?? []) : []
  const todas = [...listaDe(principal), ...listaDe(aparte)]
  const vistas = new Set<string>()
  const citas: CitaDeAdmision[] = []
  const otras: CitaDeAdmision[] = []
  for (const cita of todas) {
    if (vistas.has(cita.id)) continue
    vistas.add(cita.id)
    if (diaColombia(cita.horaCita) === hoy) citas.push(cita)
    else otras.push(cita)
  }
  return { citas, otras }
}
