/**
 * Que casillas salen en un televisor de grupo. Pura y barata: se evaluara por
 * cada evento de cada conexion, asi que la cobertura se prepara UNA vez en
 * estructuras de consulta directa (Map/Set) y cada pregunta es O(programas y
 * especialidades del medico), que en la practica son uno o dos.
 *
 * Un televisor SIN grupo no pasa por aqui: muestra todo, como siempre.
 */
import { profesionalDelPuesto } from '@/lib/turnos/casillas'
import type { CasillaPantalla } from '@/lib/turnos/types'
import type { CoberturaDeServicio } from './repository'

interface ServicioCubierto {
  todo: boolean
  /** "Consulta general": los medicos sin programa NI especialidad vigentes. */
  sinPrograma: boolean
  programas: ReadonlySet<string>
  especialidades: ReadonlySet<string>
}

/** La cobertura de un grupo lista para consultar: servicioId -> que cubre. */
export type CoberturaPreparada = ReadonlyMap<string, ServicioCubierto>

/** Los ids de los programas y especialidades VIGENTES de un medico (ver `vigentesPorProfesional`). */
export interface CatalogoVigente {
  programas: readonly string[]
  especialidades: readonly string[]
}

/** profesionalId -> lo vigente del medico. Sin entrada = consulta general (sin programa ni especialidad). */
export type VigentesPorMedico = ReadonlyMap<string, CatalogoVigente>

type VigentesCompletos = Record<string, { id: string }[]>

export function prepararCobertura(cobertura: CoberturaDeServicio[]): CoberturaPreparada {
  return new Map(cobertura.map((c) => [c.servicioId, servicioPreparado(c)]))
}

function servicioPreparado(c: CoberturaDeServicio): ServicioCubierto {
  return { todo: c.todo, sinPrograma: c.sinPrograma, programas: new Set(c.programaIds), especialidades: new Set(c.especialidadIds) }
}

/** Junta la salida de `vigentesPorProfesional` de programas y de especialidades, solo con ids. */
export function idsVigentes(vigentes: { programas: VigentesCompletos; especialidades?: VigentesCompletos }): VigentesPorMedico {
  const especialidades = vigentes.especialidades ?? {}
  const medicos = new Set([...Object.keys(vigentes.programas), ...Object.keys(especialidades)])
  return new Map([...medicos].map((id) => [id, { programas: ids(vigentes.programas[id]), especialidades: ids(especialidades[id]) }]))
}

const ids = (elementos: { id: string }[] | undefined): string[] => (elementos ?? []).map((e) => e.id)

/**
 * Si la casilla sale en el televisor del grupo:
 * - el grupo no cubre su servicio: no;
 * - cubre el servicio entero: si;
 * - el medico tiene algun programa o especialidad vigente cubierto: si (con
 *   varios, sale en todo grupo que cubra cualquiera);
 * - el medico no tiene programa NI especialidad vigentes (consulta general), o
 *   la casilla no tiene medico: segun `sinPrograma`.
 */
export function casillaVisibleEnGrupo(
  cobertura: CoberturaPreparada,
  casilla: Pick<CasillaPantalla, 'servicioId' | 'puesto'>,
  vigentes: VigentesPorMedico,
): boolean {
  return medicoVisibleEnGrupo(cobertura, { servicioId: casilla.servicioId, profesionalId: profesionalDelPuesto(casilla.puesto) }, vigentes)
}

/** La misma regla, preguntada por un medico (o por nadie: `profesionalId` null). */
export function medicoVisibleEnGrupo(
  cobertura: CoberturaPreparada,
  medico: { servicioId: string; profesionalId: string | null },
  vigentes: VigentesPorMedico,
): boolean {
  const servicio = cobertura.get(medico.servicioId)
  if (!servicio) return false
  if (servicio.todo) return true
  const vigente = medico.profesionalId ? vigentes.get(medico.profesionalId) : undefined
  if (!vigente || esConsultaGeneral(vigente)) return servicio.sinPrograma
  return vigente.programas.some((id) => servicio.programas.has(id)) || vigente.especialidades.some((id) => servicio.especialidades.has(id))
}

function esConsultaGeneral(vigente: CatalogoVigente): boolean {
  return vigente.programas.length === 0 && vigente.especialidades.length === 0
}
