/**
 * Cambiar a un medico de consultorio por unos dias, con todos sus pacientes.
 *
 * Las citas NO guardan consultorio: sale del medico. Por eso mover al medico
 * mueve a todos sus pacientes, y basta con decir donde esta ese dia. Una
 * asignacion temporal manda sobre el consultorio habitual (`Profesional.moduloId`)
 * mientras esta vigente; al terminar el plazo el medico vuelve SOLO al suyo,
 * porque su ficha nunca se toco.
 *
 * Puro: lo usan los dos repositorios, la ruta y la pantalla de Citas.
 */
import { diasEntre, sumarDias } from './tiempo'
import { errorDeNegocio } from './errores'
import { decidirCupo, type AlChocar, type ChoqueDeConsultorio, type PacientesPorMedico } from './cupo-de-consultorio'
import type { Jornada, Profesional } from './types'

export type { ChoqueDeConsultorio, PacientesPorMedico } from './cupo-de-consultorio'

export interface AsignacionTemporalConsultorio {
  id: string
  profesionalId: string
  moduloId: string
  /** Dia de inicio, AAAA-MM-DD, inclusive. */
  desde: string
  /** Dia de fin, AAAA-MM-DD, inclusive. */
  hasta: string
  motivo: string | null
  creadoPor: string
  creadoEn: string
  canceladaEn: string | null
  canceladaPor: string | null
}

export type NuevaAsignacionTemporal = Pick<AsignacionTemporalConsultorio, 'profesionalId' | 'moduloId' | 'desde' | 'hasta' | 'motivo'>

type MedicoConConsultorio = Pick<Profesional, 'id' | 'moduloId'>

/** Mas de un año ya no es temporal: es cambiar el consultorio habitual. */
const DIAS_MAXIMOS = 366

function cubreElDia(asignacion: AsignacionTemporalConsultorio, dia: string) {
  return !asignacion.canceladaEn && asignacion.desde <= dia && dia <= asignacion.hasta
}

/**
 * La asignacion que manda ese dia, o null. Si dos se solapan manda la mas
 * reciente: es la ultima decision que tomo el hospital.
 */
export function asignacionVigente(
  asignaciones: readonly AsignacionTemporalConsultorio[],
  profesionalId: string,
  dia: string,
): AsignacionTemporalConsultorio | null {
  const vigentes = asignaciones.filter((a) => a.profesionalId === profesionalId && cubreElDia(a, dia))
  return vigentes.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))[0] ?? null
}

/** El consultorio en el que atiende el medico ese dia: el temporal, o el habitual. */
export function consultorioEfectivo(
  profesional: MedicoConConsultorio,
  asignaciones: readonly AsignacionTemporalConsultorio[],
  dia: string,
): string | null {
  return asignacionVigente(asignaciones, profesional.id, dia)?.moduloId ?? profesional.moduloId ?? null
}

/** Los medicos con el consultorio de ese dia, en copias: el habitual del original no se toca. */
export function conConsultorioDelDia<P extends MedicoConConsultorio>(
  profesionales: readonly P[],
  asignaciones: readonly AsignacionTemporalConsultorio[],
  dia: string,
): P[] {
  return profesionales.map((p) => ({ ...p, moduloId: consultorioEfectivo(p, asignaciones, dia) }))
}

/** Como lo lee la tarjeta de Citas: "solo hoy", "solo este dia" o "hasta el DD/MM". */
export function plazoVisible(asignacion: Pick<AsignacionTemporalConsultorio, 'hasta'>, dia: string, hoy: string): string {
  if (asignacion.hasta !== dia) return `hasta el ${asignacion.hasta.slice(8, 10)}/${asignacion.hasta.slice(5, 7)}`
  return dia === hoy ? 'solo hoy' : 'solo este día'
}

/** Las validaciones del plazo que no dependen de nadie mas. */
export function motivoQueImpideAsignar(peticion: { desde: string; hasta: string; hoy: string }): string | null {
  if (peticion.desde < peticion.hoy) return 'No se puede cambiar el consultorio de un día que ya pasó.'
  if (peticion.hasta < peticion.desde) return 'La fecha final no puede ser antes del día elegido.'
  if (peticion.hasta > sumarDias(peticion.desde, DIAS_MAXIMOS)) {
    return 'El plazo es mayor a un año: para eso cambia el consultorio habitual en Profesionales.'
  }
  return null
}

type MedicoDelPlan = MedicoConConsultorio & Pick<Profesional, 'nombre' | 'jornada'>

export interface PeticionDeAsignacion {
  profesional: MedicoDelPlan
  moduloId: string
  desde: string
  hasta: string
  motivo: string | null
  /** Todos los medicos, para saber quien mas usa el destino. */
  profesionales: readonly MedicoDelPlan[]
  asignaciones: readonly AsignacionTemporalConsultorio[]
  /** Citas de cada medico en el plazo: solo ocupa el destino quien tiene pacientes. */
  pacientes: PacientesPorMedico
  /** Lo que eligio el operador tras el aviso de choque. Sin elegir, se avisa. */
  alChocar?: AlChocar
}

export type PlanDeAsignacion =
  | { tipo: 'listo'; asignaciones: NuevaAsignacionTemporal[] }
  | { tipo: 'choque'; choques: ChoqueDeConsultorio[] }
  | { tipo: 'error'; motivo: string }

/** `COMPLETA` se cruza con todo; mañana y tarde no se cruzan entre si. */
export function jornadasSeCruzan(a: Jornada, b: Jornada) {
  return a === 'COMPLETA' || b === 'COMPLETA' || a === b
}

/** Que hacer con la peticion: asignar, avisar del choque, o por que no se puede. */
export function planearAsignacion(peticion: PeticionDeAsignacion): PlanDeAsignacion {
  const dias = diasEntre(peticion.desde, peticion.hasta)
  if (dias.every((dia) => estaEn(peticion.profesional, peticion, dia))) {
    return { tipo: 'error', motivo: 'El médico ya está en ese consultorio todo el plazo.' }
  }
  const decision = decidirCupo({ ...peticion, ocupantes: choquesEnElDestino(peticion, dias) })
  if (decision.tipo === 'lleno') return { tipo: 'error', motivo: decision.motivo }
  if (decision.tipo === 'preguntar') return { tipo: 'choque', choques: decision.choques }
  if (decision.intercambiarCon.length === 0) return listo([asignacionPedida(peticion)])
  return intercambio(peticion, decision.intercambiarCon)
}

function estaEn(medico: MedicoConConsultorio, peticion: PeticionDeAsignacion, dia: string) {
  return consultorioEfectivo(medico, peticion.asignaciones, dia) === peticion.moduloId
}

function choquesEnElDestino(peticion: PeticionDeAsignacion, dias: readonly string[]) {
  return peticion.profesionales.filter(
    (otro) =>
      otro.id !== peticion.profesional.id &&
      jornadasSeCruzan(otro.jornada, peticion.profesional.jornada) &&
      dias.some((dia) => estaEn(otro, peticion, dia)),
  )
}

function asignacionPedida(peticion: PeticionDeAsignacion): NuevaAsignacionTemporal {
  const { moduloId, desde, hasta, motivo } = peticion
  return { profesionalId: peticion.profesional.id, moduloId, desde, hasta, motivo }
}

function listo(asignaciones: NuevaAsignacionTemporal[]): PlanDeAsignacion {
  return { tipo: 'listo', asignaciones }
}

/** Cada medico del destino pasa al consultorio que deja el pedido, por el mismo plazo. */
function intercambio(peticion: PeticionDeAsignacion, choques: readonly Pick<MedicoDelPlan, 'id'>[]): PlanDeAsignacion {
  const origen = consultorioEfectivo(peticion.profesional, peticion.asignaciones, peticion.desde)
  if (!origen) return { tipo: 'error', motivo: `${peticion.profesional.nombre} no tiene consultorio para intercambiar.` }
  const deVuelta = choques.map((otro) => ({ ...asignacionPedida(peticion), profesionalId: otro.id, moduloId: origen }))
  return listo([asignacionPedida(peticion), ...deVuelta])
}

// --- Cancelar ---

/** Que le pasa a un temporal al cancelarlo hoy. */
export type CierreDeTemporal = { tipo: 'cancelar' } | { tipo: 'recortar'; hasta: string } | { tipo: 'ninguno' }

/** Lo que devuelve el repositorio: `cambio` dice si hubo que auditar algo. */
export interface TemporalCancelada {
  asignacion: AsignacionTemporalConsultorio
  cambio: 'cancelada' | 'recortada' | 'ninguno'
}

/**
 * Cancelar NO reescribe dias pasados: los turnos de esos dias se atendieron en
 * el consultorio temporal, y la historia (rastro, estadisticas, televisor de
 * esos dias) tiene que seguir diciendo eso. Por eso uno que empezo antes de
 * hoy se recorta hasta ayer, y uno ya terminado no se toca.
 */
export function decidirCancelacionTemporal(
  asignacion: Pick<AsignacionTemporalConsultorio, 'desde' | 'hasta' | 'canceladaEn'>,
  hoy: string,
): CierreDeTemporal {
  if (asignacion.canceladaEn) return { tipo: 'ninguno' }
  if (asignacion.hasta < hoy) errorDeNegocio('Ese cambio de consultorio ya termino: no hay nada que cancelar.')
  if (asignacion.desde < hoy) return { tipo: 'recortar', hasta: sumarDias(hoy, -1) }
  return { tipo: 'cancelar' }
}

/** Como se informa cada cierre: los dos repositorios lo traducen igual. */
export const CAMBIO_DEL_CIERRE = { cancelar: 'cancelada', recortar: 'recortada', ninguno: 'ninguno' } as const satisfies Record<
  CierreDeTemporal['tipo'],
  TemporalCancelada['cambio']
>
