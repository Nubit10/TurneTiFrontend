/**
 * Quien ocupa hoy cada consultorio, en cada jornada (pantalla Consultorios).
 *
 * MISMAS FUENTES QUE CITAS Y EL TELEVISOR, para que no se contradigan: el
 * consultorio del medico es el del dia (`listarProfesionalesDelDia`, con la
 * asignacion temporal mandando sobre el habitual) y su jornada es la que dicen
 * sus citas de hoy (`jornadasDelDia`). Sin citas hoy no ocupa nada: el
 * consultorio esta libre aunque su ficha diga que es suyo.
 *
 * DOS MEDICOS EN EL MISMO CONSULTORIO Y JORNADA SALEN LOS DOS. No deberia
 * pasar (un medico por consultorio por jornada), y por eso mismo esconder a
 * uno taparia justo el error que el administrador tiene que ver.
 */
import { coincideConJornada } from './orden-consultorios'
import { conLosInactivosAlFinal, porCadaJornada, type JornadaDePestana } from './pestanas-de-jornada'
import type { ActividadDelDia, Jornada, JornadaDelDia, Profesional } from './types'

export interface OcupanteDeConsultorio {
  moduloId: string
  profesionalId: string
  nombre: string
  jornada: Jornada
}

export type MedicoEnConsultorio = Pick<OcupanteDeConsultorio, 'profesionalId' | 'nombre'>

export interface FilaDeConsultorio<M> {
  modulo: M
  /** Vacio = libre en esa jornada. */
  medicos: MedicoEnConsultorio[]
}

type MedicoDelDia = Pick<Profesional, 'id' | 'nombre' | 'moduloId' | 'activo'> & Partial<Pick<Profesional, 'consultorioDelDia'>>
type JornadaDeHoy = Pick<JornadaDelDia, 'profesionalId' | 'jornada'>
type ModuloDeLaLista = { id: string; activo: boolean }

/** Los medicos activos con consultorio y con pacientes hoy, cada uno con su jornada de hoy. */
export function ocupantesDeHoy(medicos: readonly MedicoDelDia[], jornadas: readonly JornadaDeHoy[]): OcupanteDeConsultorio[] {
  const jornadaDe = new Map(jornadas.map((j) => [j.profesionalId, j.jornada]))
  return medicos.flatMap((medico) => {
    const jornada = jornadaDe.get(medico.id)
    // El del dia manda: es donde atiende hoy aunque su ficha diga otro.
    const moduloId = medico.consultorioDelDia?.id || medico.moduloId
    if (!medico.activo || !moduloId || !jornada) return []
    return [{ moduloId, profesionalId: medico.id, nombre: medico.nombre, jornada }]
  })
}

/** Los medicos con pacientes hoy, contados por servicio o por consultorio (la columna "Hoy"). */
export function actividadDeHoy(quienes: readonly { donde: string; jornada: Jornada }[]): Record<string, ActividadDelDia> {
  const actividad: Record<string, ActividadDelDia> = {}
  for (const { donde, jornada } of quienes) {
    const previa = actividad[donde]
    actividad[donde] = previa
      ? { medicos: previa.medicos + 1, jornada: previa.jornada === jornada ? jornada : 'COMPLETA' }
      : { medicos: 1, jornada }
  }
  return actividad
}

/** Lo mismo que `actividadDeHoy`, por servicio: cuenta tambien al medico sin consultorio. */
export function actividadPorServicio(
  medicos: readonly Pick<Profesional, 'id' | 'servicioId' | 'activo'>[],
  jornadas: readonly JornadaDeHoy[],
): Record<string, ActividadDelDia> {
  const jornadaDe = new Map(jornadas.map((j) => [j.profesionalId, j.jornada]))
  return actividadDeHoy(
    medicos.flatMap((medico) => {
      const jornada = jornadaDe.get(medico.id)
      return medico.activo && jornada ? [{ donde: medico.servicioId, jornada }] : []
    }),
  )
}

/** Cada consultorio con quien lo ocupa en esa jornada, en el orden recibido y con los inactivos al final. */
export function consultoriosDeLaJornada<M extends ModuloDeLaLista>(
  modulos: readonly M[],
  ocupantes: readonly OcupanteDeConsultorio[],
  jornada: JornadaDePestana,
): FilaDeConsultorio<M>[] {
  const porModulo = medicosPorModulo(ocupantes.filter((o) => coincideConJornada(o.jornada, jornada)))
  return conLosInactivosAlFinal(modulos, (m) => m.activo).map((modulo) => ({ modulo, medicos: porModulo.get(modulo.id) ?? [] }))
}

/**
 * Quien ocupa un consultorio en cada jornada de hoy, con la misma regla que la
 * tabla: al tocarlo se ven los dos medicos del dia aunque la pestaña elegida
 * sea solo una.
 */
export function medicosDelDiaEnElConsultorio(
  modulo: ModuloDeLaLista,
  ocupantes: readonly OcupanteDeConsultorio[],
): Record<JornadaDePestana, MedicoEnConsultorio[]> {
  return porCadaJornada((jornada) => consultoriosDeLaJornada([modulo], ocupantes, jornada).flatMap((fila) => fila.medicos))
}

export function contarOcupados(filas: readonly FilaDeConsultorio<unknown>[]): number {
  return filas.filter((fila) => fila.medicos.length > 0).length
}

function medicosPorModulo(ocupantes: readonly OcupanteDeConsultorio[]): Map<string, MedicoEnConsultorio[]> {
  const porModulo = new Map<string, MedicoEnConsultorio[]>()
  for (const { moduloId, profesionalId, nombre } of [...ocupantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))) {
    porModulo.set(moduloId, [...(porModulo.get(moduloId) ?? []), { profesionalId, nombre }])
  }
  return porModulo
}
