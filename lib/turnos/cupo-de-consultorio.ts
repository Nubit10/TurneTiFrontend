/**
 * Cuantos medicos caben en un consultorio en la misma jornada.
 *
 * DECISION (del hospital): hasta DOS. Y solo ocupa la puerta quien tiene
 * pacientes en el plazo: un medico que ese dia no trabaja no estorba, asi que
 * moverse a su consultorio no pregunta nada. Con uno que si atiende, se
 * pregunta (intercambiar, moverlo igual o cancelar); con dos, no cabe un tercero.
 *
 * Puro: lo usan el cambio temporal y el definitivo, cada uno con su forma de
 * saber quien esta en el destino.
 */
import type { Jornada } from './types'

export const MEDICOS_POR_CONSULTORIO = 2

/** Citas activas por medico en el plazo del cambio: medicoId -> cuantas. */
export type PacientesPorMedico = Readonly<Record<string, number>>

export interface OcupanteDelDestino {
  id: string
  nombre: string
  jornada: Jornada
}

/** Lo que se le cuenta al operador antes de mover: quien esta y con cuantos pacientes. */
export interface ChoqueDeConsultorio extends OcupanteDelDestino {
  pacientes: number
}

export type AlChocar = 'intercambiar' | 'continuar'

export type DecisionDelCupo =
  | { tipo: 'mover'; intercambiarCon: OcupanteDelDestino[] }
  | { tipo: 'preguntar'; choques: ChoqueDeConsultorio[] }
  | { tipo: 'lleno'; motivo: string }

export interface PreguntaDelCupo {
  /** Los medicos que estan en el destino en una jornada que se cruza. */
  ocupantes: readonly OcupanteDelDestino[]
  pacientes: PacientesPorMedico
  alChocar?: AlChocar
}

export function decidirCupo({ ocupantes, pacientes, alChocar }: PreguntaDelCupo): DecisionDelCupo {
  const conPacientes = ocupantes.filter((o) => (pacientes[o.id] ?? 0) > 0)
  if (conPacientes.length >= MEDICOS_POR_CONSULTORIO) return { tipo: 'lleno', motivo: motivoDeLleno(conPacientes) }
  if (conPacientes.length === 0 || alChocar === 'continuar') return { tipo: 'mover', intercambiarCon: [] }
  if (alChocar === 'intercambiar') return { tipo: 'mover', intercambiarCon: conPacientes }
  return { tipo: 'preguntar', choques: conPacientes.map((o) => choqueDe(o, pacientes)) }
}

function choqueDe({ id, nombre, jornada }: OcupanteDelDestino, pacientes: PacientesPorMedico): ChoqueDeConsultorio {
  return { id, nombre, jornada, pacientes: pacientes[id] ?? 0 }
}

function motivoDeLleno(conPacientes: readonly OcupanteDelDestino[]): string {
  const nombres = conPacientes.map((o) => o.nombre)
  const lista = `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
  return `En ese consultorio ya atienden ${lista} con pacientes en esa jornada. No cabe un tercer medico: elige otro consultorio.`
}
