/**
 * HISTORIAL, PESTANA DE MEDICOS: cuantos pacientes vio cada medico cada dia.
 *
 * POR QUE SE CUENTA DESDE LOS TURNOS Y NO SOLO DESDE LAS CITAS. Antes se
 * contaban las citas a nombre del medico y su estado salia del turno ligado.
 * Un medico que atendio 6 pacientes (3 citas suyas y 3 que le pasaron de otro
 * medico, o que llegaron sin cita) salia con "3 citados", y el turno que no se
 * cruzaba con su cita dejaba a la cita en "sin cerrar". La regla ahora:
 *
 *   - Cada TURNO vivo (no cancelado) con medico es un paciente de ESE medico,
 *     el que lo atendio, tenga o no cita suya: atendido, ausente o sin cerrar.
 *   - Cada CITA sin turno vivo es un paciente de su medico: no llego (o, si la
 *     cita dice que ya paso por admisiones, sin cerrar).
 *
 * Asi cada paciente cuenta una sola vez y los numeros cuadran:
 * citados = atendidos + ausentes + no llegaron + sin cerrar.
 *
 * Modulo puro: sin React, sin red, sin base.
 */
import { diaColombia, horaColombia, jornadasSegunCitas } from './tiempo'
import type { ConfiguracionSistema, Jornada, Turno } from './types'
import type { EstadoEnHistorial, FilaHistorialCita } from './historial'

export interface ConteosDelHistorial {
  citados: number
  atendidos: number
  ausentes: number
  noLlegaron: number
  sinCerrar: number
  /** Cuantos de los citados no eran suyos de origen: movidos de otro medico o sin cita. */
  movidos: number
}

export interface MedicoEnElDia extends ConteosDelHistorial {
  fecha: string
  profesionalId: string
  jornada: Jornada | null
  desde: string | null
  hasta: string | null
}

/** Lo mismo sumado sobre todo el periodo ("Total del periodo"). */
export interface MedicoEnElPeriodo extends ConteosDelHistorial {
  profesionalId: string
  /** Cuantos dias trabajo en el periodo. */
  dias: number
}

export interface TotalesDelHistorial extends ConteosDelHistorial {
  /** Atendidos de los citados, redondeado; null sin citados (no es 0 %). */
  porcentajeAtendidos: number | null
}

type HorarioDelHospital = Pick<ConfiguracionSistema, 'jornadaMananaFin' | 'jornadaTardeInicio'>
type Contador = Exclude<keyof ConteosDelHistorial, 'citados' | 'movidos'>

export const CONTADOR_DEL_ESTADO: Record<EstadoEnHistorial, Contador> = {
  ATENDIDA: 'atendidos',
  AUSENTE: 'ausentes',
  NO_LLEGO: 'noLlegaron',
  SIN_CERRAR: 'sinCerrar',
}

export const ESTADO_SEGUN_TURNO: Partial<Record<Turno['estado'], EstadoEnHistorial>> = {
  ATENDIDO: 'ATENDIDA',
  AUSENTE: 'AUSENTE',
}

const CONTEOS_EN_CERO: ConteosDelHistorial = { citados: 0, atendidos: 0, ausentes: 0, noLlegaron: 0, sinCerrar: 0, movidos: 0 }

// --- El turno que manda en cada cita ---

/**
 * El turno vigente de cada cita: el MAS RECIENTE que no se cancelo. Una cita
 * puede tener varios (llegada deshecha y vuelta a registrar); quedarse con el
 * primero que aparecia dejaba a una cita atendida en "sin cerrar".
 */
export function turnoVigentePorCita(turnos: readonly Turno[]): Map<string, Turno> {
  const vigente = new Map<string, Turno>()
  for (const turno of turnos) {
    if (!turno.citaId || turno.estado === 'CANCELADO') continue
    const otro = vigente.get(turno.citaId)
    if (!otro || otro.fechaGeneracion < turno.fechaGeneracion) vigente.set(turno.citaId, turno)
  }
  return vigente
}

// --- Cada paciente, una vez ---

interface PacienteDelMedico {
  fecha: string
  profesionalId: string
  hora: string
  estado: EstadoEnHistorial
  movido: boolean
}

type TurnoDeMedico = Turno & { profesionalId: string }

function esTurnoContable(turno: Turno, vigentes: Map<string, Turno>): turno is TurnoDeMedico {
  if (!turno.profesionalId || turno.estado === 'CANCELADO') return false
  return !turno.citaId || vigentes.get(turno.citaId) === turno
}

function pacienteDeTurno(turno: TurnoDeMedico, cita: FilaHistorialCita | undefined): PacienteDelMedico {
  return {
    fecha: diaColombia(turno.fechaGeneracion),
    profesionalId: turno.profesionalId,
    hora: cita?.horaCita ?? turno.fechaGeneracion,
    estado: ESTADO_SEGUN_TURNO[turno.estado] ?? 'SIN_CERRAR',
    movido: !cita || cita.profesionalId !== turno.profesionalId || Boolean(cita.movidaDe),
  }
}

function pacienteDeCita(cita: FilaHistorialCita): PacienteDelMedico {
  return { fecha: cita.fecha, profesionalId: cita.profesionalId, hora: cita.horaCita, estado: cita.estado, movido: Boolean(cita.movidaDe) }
}

function pacientesDelPeriodo(filas: readonly FilaHistorialCita[], turnos: readonly Turno[]): PacienteDelMedico[] {
  const vigentes = turnoVigentePorCita(turnos)
  const filaDeCita = new Map(filas.map((f) => [f.citaId, f]))
  const contables = turnos.filter((t) => esTurnoContable(t, vigentes))
  const conTurno = new Set(contables.map((t) => t.citaId))
  const deTurnos = contables.map((t) => pacienteDeTurno(t, t.citaId ? filaDeCita.get(t.citaId) : undefined))
  return [...deTurnos, ...filas.filter((f) => !conTurno.has(f.citaId)).map(pacienteDeCita)]
}

// --- Por dia y medico ---

function agruparPorDiaYMedico(pacientes: PacienteDelMedico[]): Map<string, PacienteDelMedico[]> {
  const grupos = new Map<string, PacienteDelMedico[]>()
  for (const paciente of pacientes) {
    const clave = `${paciente.fecha}|${paciente.profesionalId}`
    const grupo = grupos.get(clave)
    if (grupo) grupo.push(paciente)
    else grupos.set(clave, [paciente])
  }
  return grupos
}

function contar(pacientes: PacienteDelMedico[]): ConteosDelHistorial {
  const conteos = { ...CONTEOS_EN_CERO, citados: pacientes.length }
  for (const paciente of pacientes) {
    conteos[CONTADOR_DEL_ESTADO[paciente.estado]] += 1
    if (paciente.movido) conteos.movidos += 1
  }
  return conteos
}

function resumenDelGrupo(pacientes: PacienteDelMedico[], horario: HorarioDelHospital): MedicoEnElDia {
  const { fecha, profesionalId } = pacientes[0]
  const [jornada] = jornadasSegunCitas(pacientes.map((p) => ({ profesionalId, hora: horaColombia(p.hora) })), horario)
  return { fecha, profesionalId, jornada: jornada.jornada, desde: jornada.desde, hasta: jornada.hasta, ...contar(pacientes) }
}

function compararTexto(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * Por cada dia y medico: la jornada que hizo ESE dia y como terminaron sus
 * pacientes. Sin turnos, todo sale de las citas (el estado de cada fila).
 * Lo mas reciente arriba.
 */
export function medicosPorDia(
  filas: readonly FilaHistorialCita[],
  horario: HorarioDelHospital,
  turnos: readonly Turno[] = [],
): MedicoEnElDia[] {
  return [...agruparPorDiaYMedico(pacientesDelPeriodo(filas, turnos)).values()]
    .map((grupo) => resumenDelGrupo(grupo, horario))
    .sort((a, b) => compararTexto(b.fecha, a.fecha) || compararTexto(a.profesionalId, b.profesionalId))
}

// --- Lo que pinta la pestana ---

function sumarConteos(a: ConteosDelHistorial, b: ConteosDelHistorial): ConteosDelHistorial {
  return {
    citados: a.citados + b.citados,
    atendidos: a.atendidos + b.atendidos,
    ausentes: a.ausentes + b.ausentes,
    noLlegaron: a.noLlegaron + b.noLlegaron,
    sinCerrar: a.sinCerrar + b.sinCerrar,
    movidos: a.movidos + b.movidos,
  }
}

function soloConteos(m: ConteosDelHistorial): ConteosDelHistorial {
  return sumarConteos(CONTEOS_EN_CERO, m)
}

export function porcentajeAtendidos(conteos: ConteosDelHistorial): number | null {
  return conteos.citados ? Math.round((conteos.atendidos / conteos.citados) * 100) : null
}

/** Las tarjetas de arriba: lo del periodo entero. */
export function totalesDeMedicos(medicos: readonly ConteosDelHistorial[]): TotalesDelHistorial {
  const total = medicos.reduce(sumarConteos, CONTEOS_EN_CERO)
  return { ...total, porcentajeAtendidos: porcentajeAtendidos(total) }
}

/** "Total del periodo": una fila por medico, ordenadas por id (la pantalla las nombra). */
export function medicosDelPeriodo(medicos: readonly MedicoEnElDia[]): MedicoEnElPeriodo[] {
  const porMedico = new Map<string, MedicoEnElPeriodo>()
  for (const dia of medicos) {
    const previo = porMedico.get(dia.profesionalId)
    const conteos = previo ? sumarConteos(previo, dia) : soloConteos(dia)
    porMedico.set(dia.profesionalId, { profesionalId: dia.profesionalId, dias: (previo?.dias ?? 0) + 1, ...conteos })
  }
  return [...porMedico.values()].sort((a, b) => compararTexto(a.profesionalId, b.profesionalId))
}

/**
 * El filtro de estado en esta pestana: los medicos con al menos un paciente en
 * ese estado. Los conteos NO se recortan (siguen siendo del dia completo).
 */
export function medicosConEstado<T extends ConteosDelHistorial>(medicos: readonly T[], estado: EstadoEnHistorial | undefined): T[] {
  if (!estado) return [...medicos]
  return medicos.filter((m) => m[CONTADOR_DEL_ESTADO[estado]] > 0)
}
