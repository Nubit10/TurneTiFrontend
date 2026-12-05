/**
 * Consultorios repetidos: cuando son el mismo y como se unifican.
 *
 * Salud Plus escribe el mismo consultorio de varias formas ("CONS 01- CONSULTA
 * EXTERNA", "Consultorio 01", "CONSL 01 _CRONICOS") y la carga creaba uno por
 * cada forma. DECISION DEL HOSPITAL: un consultorio fisico es SERVICIO + NUMERO.
 * PYM y CRONICOS no son otra puerta, son el mismo consultorio de su numero. El
 * servicio se toma del modulo (ya viene bien), no del texto del nombre, que
 * trae typos ("ONDONTOLOGIA") y ordenes distintos ("ODONTOLOGIA PYM").
 *
 * Un nombre sin numero ("FISIOTERAPIA") no se agrupa con nada: queda aparte.
 *
 * Modulo puro: lo usan la carga diaria (para no crear otro) y la herramienta
 * del administrador (para juntar los que ya existen).
 */
import { jornadasSeCruzan } from './consultorio-temporal'
import { normalizar, numeroEfectivo } from './nombre-consultorio'
import type { Jornada } from './types'

export interface ConsultorioUnificable {
  id: string
  nombre: string
  servicioId?: string | null
  activo: boolean
  numero?: number | null
  /** Medicos + turnos + citas de hoy: desempata el principal sugerido. */
  uso: number
}

export interface GrupoDeConsultorios<T extends ConsultorioUnificable> {
  servicioId: string
  numero: number
  principal: T
  duplicados: T[]
}

/** "servicio|numero", o null si no tiene servicio o numero (no se agrupa). */
export function claveDeConsultorioFisico(modulo: { nombre: string; servicioId?: string | null; numero?: number | null }): string | null {
  const numero = numeroEfectivo(modulo)
  if (!modulo.servicioId || numero === null) return null
  return `${modulo.servicioId}|${numero}`
}

/** "CONS NN - SERVICIO": la forma que el hospital acordo como nombre del consultorio. */
export function esNombreCanonico(nombre: string): boolean {
  return /^CONS \d{2} - \S/.test(normalizar(nombre).trim())
}

/** Los grupos de consultorios activos que son el mismo, con el principal sugerido. */
export function gruposDeDuplicados<T extends ConsultorioUnificable>(modulos: readonly T[]): GrupoDeConsultorios<T>[] {
  return [...agruparPorClave(modulos.filter((m) => m.activo)).values()]
    .filter((miembros) => miembros.length > 1)
    .map(armarGrupo)
}

function agruparPorClave<T extends ConsultorioUnificable>(modulos: readonly T[]): Map<string, T[]> {
  const porClave = new Map<string, T[]>()
  for (const modulo of modulos) {
    const clave = claveDeConsultorioFisico(modulo)
    if (clave) porClave.set(clave, [...(porClave.get(clave) ?? []), modulo])
  }
  return porClave
}

function armarGrupo<T extends ConsultorioUnificable>(miembros: T[]): GrupoDeConsultorios<T> {
  const [principal, ...duplicados] = [...miembros].sort(compararParaPrincipal)
  return { servicioId: principal.servicioId ?? '', numero: numeroEfectivo(principal) ?? 0, principal, duplicados }
}

function compararParaPrincipal(a: ConsultorioUnificable, b: ConsultorioUnificable): number {
  const canonico = Number(esNombreCanonico(b.nombre)) - Number(esNombreCanonico(a.nombre))
  return canonico || b.uso - a.uso || a.nombre.localeCompare(b.nombre, 'es')
}

export interface MedicoAUnificar {
  nombre: string
  jornada: Jornada
  moduloId: string | null
}

export interface ChoqueAlUnificar {
  medicos: [string, string]
}

/**
 * Medicos que, al unificar, quedarian en la misma puerta con jornadas que se
 * cruzan. Solo los que venian de consultorios distintos: si ya compartian, la
 * unificacion no cambia nada para ellos. Se AVISA, no se bloquea.
 */
export function choquesAlUnificar(medicos: readonly MedicoAUnificar[]): ChoqueAlUnificar[] {
  return medicos.flatMap((a, i) =>
    medicos
      .slice(i + 1)
      .filter((b) => a.moduloId !== b.moduloId && jornadasSeCruzan(a.jornada, b.jornada))
      .map((b): ChoqueAlUnificar => ({ medicos: [a.nombre, b.nombre] })),
  )
}

/** Por que no se pueden unificar estos consultorios, o null si se puede. */
export function motivoQueImpideUnificar(
  principal: Omit<ConsultorioUnificable, 'uso'>,
  duplicados: readonly Omit<ConsultorioUnificable, 'uso'>[],
): string | null {
  if (duplicados.length === 0) return 'Elige al menos un consultorio repetido para unificar.'
  if (duplicados.some((d) => d.id === principal.id)) return 'El consultorio principal no puede ser tambien un repetido.'
  if (![principal, ...duplicados].every((m) => m.activo)) return 'Solo se unifican consultorios activos.'
  const clave = claveDeConsultorioFisico(principal)
  if (!clave || duplicados.some((d) => claveDeConsultorioFisico(d) !== clave)) {
    return 'Solo se unifican consultorios del mismo servicio y numero.'
  }
  return null
}

/** Un consultorio de la vista previa, con lo que tiene hoy. */
export interface ConsultorioConUso extends ConsultorioUnificable {
  claveExterna: string | null
  medicos: number
  turnosHoy: number
  citasHoy: number
}

export interface GrupoParaUnificar {
  servicioNombre: string
  numero: number
  principal: ConsultorioConUso
  duplicados: ConsultorioConUso[]
  choques: ChoqueAlUnificar[]
}

export interface VistaPreviaDeUnificacion {
  grupos: GrupoParaUnificar[]
}

export interface PeticionDeUnificacion {
  principalId: string
  duplicadoIds: string[]
  /** Dia de hoy en Colombia: lo de antes no se repunta. */
  hoy: string
}

export interface ResultadoDeUnificacion {
  principal: string
  duplicados: string[]
  movidos: { medicos: number; turnos: number; temporales: number }
}
