/**
 * EL ORDEN DE LOS CONSULTORIOS, uno solo para todo el sistema.
 *
 * El hospital recorre sus consultorios asi: primero Consulta externa, luego
 * los demas servicios en orden alfabetico y al final Odontologia (con
 * "ODONTOLOGIA PYM" dentro, que es la misma ala). Dentro de cada grupo, por
 * el numero de la puerta. Ordenar por nombre mezclaba "CONS 02 - CONSULTA
 * EXTERNA" con "CONS 02 - ODONTOLOGIA" y ponia el 10 antes del 9.
 */
import { normalizar, numeroEfectivo } from './nombre-consultorio'
import type { Jornada } from './types'

export interface ConsultorioOrdenable {
  /** Nombre del servicio del consultorio (o del medico, si no tiene consultorio). */
  servicio: string
  /** Nombre del consultorio; null si el medico no tiene uno asignado. */
  nombre: string | null
  /** Numero puesto a mano (`Modulo.numero`); manda sobre el del nombre. */
  numero?: number | null
}

const PRIMERO = 0
const INTERMEDIO = 1
const ULTIMO = 2

function grupoDelServicio(servicio: string): number {
  if (servicio.startsWith('CONSULTA EXTERNA')) return PRIMERO
  if (servicio.startsWith('ODONTOLOGIA')) return ULTIMO
  return INTERMEDIO
}

/** Los dos servicios de odontologia comparten grupo: su orden lo decide el numero. */
function claveDelServicio(servicio: string): string {
  return grupoDelServicio(servicio) === INTERMEDIO ? servicio : ''
}

function compararTexto(a: string, b: string): number {
  return a.localeCompare(b, 'es', { numeric: true })
}

/** Mas alla de cualquier numero de puerta (1 a 999): primero el sin numero, luego el sin consultorio. */
const SIN_NUMERO = 1_000_000
const SIN_CONSULTORIO = 2_000_000

function numeroDe(consultorio: ConsultorioOrdenable): number {
  if (consultorio.nombre === null) return SIN_CONSULTORIO
  return numeroEfectivo({ nombre: consultorio.nombre, numero: consultorio.numero }) ?? SIN_NUMERO
}

function compararDentroDelGrupo(a: ConsultorioOrdenable, b: ConsultorioOrdenable): number {
  return numeroDe(a) - numeroDe(b) || compararTexto(a.nombre ?? '', b.nombre ?? '')
}

/** Comparador para `sort`: grupo de servicio, luego numero, luego nombre. */
export function compararConsultorios(a: ConsultorioOrdenable, b: ConsultorioOrdenable): number {
  const servicioA = normalizar(a.servicio).trim()
  const servicioB = normalizar(b.servicio).trim()
  return (
    grupoDelServicio(servicioA) - grupoDelServicio(servicioB) ||
    compararTexto(claveDelServicio(servicioA), claveDelServicio(servicioB)) ||
    compararDentroDelGrupo(a, b)
  )
}

/** Mañana, dia completo y tarde: el orden en que el dia transcurre. */
const ORDEN_DE_JORNADA: Record<Jornada, number> = { MANANA: 0, COMPLETA: 1, TARDE: 2 }
const SIN_JORNADA = 3

export interface MedicoOrdenable {
  jornada: Jornada | null | undefined
  consultorio: ConsultorioOrdenable
}

function rangoDeJornada(jornada: Jornada | null | undefined): number {
  return jornada ? ORDEN_DE_JORNADA[jornada] : SIN_JORNADA
}

/** Por jornada del dia y, dentro de ella, por consultorio. Sin jornada al final. */
export function compararPorJornadaYConsultorio(a: MedicoOrdenable, b: MedicoOrdenable): number {
  return rangoDeJornada(a.jornada) - rangoDeJornada(b.jornada) || compararConsultorios(a.consultorio, b.consultorio)
}

/** Que jornadas entran con cada filtro: quien trabaja el dia completo esta en la mañana y en la tarde. */
const JORNADAS_DEL_FILTRO: Record<Jornada, readonly Jornada[]> = {
  MANANA: ['MANANA', 'COMPLETA'],
  TARDE: ['TARDE', 'COMPLETA'],
  COMPLETA: ['COMPLETA'],
}

/** Si la jornada del dia pasa el filtro elegido. Filtro vacio: pasan todos. */
export function coincideConJornada(jornada: Jornada | null | undefined, filtro: Jornada | ''): boolean {
  if (!filtro) return true
  return jornada ? JORNADAS_DEL_FILTRO[filtro].includes(jornada) : false
}

interface MedicoConConsultorio {
  nombre: string
  servicioId: string
  moduloId?: string | null
}

interface CatalogoParaOrdenar {
  servicios: readonly { id: string; nombre: string }[]
  modulos: readonly { id: string; nombre: string; numero?: number | null }[]
}

/**
 * Lo que se compara de un medico: su consultorio dentro de su servicio. Sin
 * consultorio queda al final de su servicio.
 */
export function consultorioDelMedico(catalogo: CatalogoParaOrdenar): (medico: MedicoConConsultorio) => ConsultorioOrdenable {
  const servicioDe = new Map(catalogo.servicios.map((s) => [s.id, s.nombre]))
  const moduloDe = new Map(catalogo.modulos.map((m) => [m.id, m]))
  return (medico) => {
    const modulo = medico.moduloId ? moduloDe.get(medico.moduloId) : undefined
    return { servicio: servicioDe.get(medico.servicioId) ?? '', nombre: modulo?.nombre ?? null, numero: modulo?.numero }
  }
}

/** Comparador de medicos por su consultorio; a igual consultorio, por nombre del medico. */
export function compararMedicosPorConsultorio(
  catalogo: CatalogoParaOrdenar,
): (a: MedicoConConsultorio, b: MedicoConConsultorio) => number {
  const consultorio = consultorioDelMedico(catalogo)
  return (a, b) => compararConsultorios(consultorio(a), consultorio(b)) || compararTexto(a.nombre, b.nombre)
}

/** Los consultorios (modulos) en el orden del hospital; el de un servicio ya borrado va con los sin servicio. */
export function ordenarModulos<T extends { nombre: string; servicioId?: string | null; numero?: number | null }>(
  modulos: readonly T[],
  servicios: readonly { id: string; nombre: string }[],
): T[] {
  const servicioDe = new Map(servicios.map((s) => [s.id, s.nombre]))
  const comoConsultorio = (m: T): ConsultorioOrdenable => ({
    servicio: (m.servicioId && servicioDe.get(m.servicioId)) || '',
    nombre: m.nombre,
    numero: m.numero,
  })
  return [...modulos].sort((a, b) => compararConsultorios(comoConsultorio(a), comoConsultorio(b)))
}

/**
 * Los medicos por la jornada que trabajan HOY (mañana, completa, tarde, sin
 * jornada) y, dentro de cada una, por su consultorio y su nombre.
 */
export function ordenarPorJornadaYConsultorio<T extends MedicoConConsultorio & { id: string }>(
  medicos: readonly T[],
  jornadaDe: (profesionalId: string) => Jornada | null | undefined,
  catalogo: CatalogoParaOrdenar,
): T[] {
  const consultorio = consultorioDelMedico(catalogo)
  const ordenable = (m: T): MedicoOrdenable => ({ jornada: jornadaDe(m.id), consultorio: consultorio(m) })
  return [...medicos].sort(
    (a, b) => compararPorJornadaYConsultorio(ordenable(a), ordenable(b)) || compararTexto(a.nombre, b.nombre),
  )
}

/** Los servicios en el orden del hospital: Consulta externa, los demas por nombre, Odontologia. */
export function compararServicios(a: string, b: string): number {
  return compararConsultorios({ servicio: a, nombre: null }, { servicio: b, nombre: null }) || compararTexto(a, b)
}

/**
 * Arriba los medicos con agenda hoy, por su consultorio; abajo los demas, por
 * nombre: al que no trabaja hoy se le busca por apellido, no por puerta.
 */
export function ordenarConAgendaPrimero<T extends MedicoConConsultorio & { id: string }>(
  medicos: readonly T[],
  tieneAgenda: (profesionalId: string) => boolean,
  catalogo: CatalogoParaOrdenar,
): T[] {
  const porConsultorio = compararMedicosPorConsultorio(catalogo)
  const conAgenda = medicos.filter((m) => tieneAgenda(m.id)).sort(porConsultorio)
  const sinAgenda = medicos.filter((m) => !tieneAgenda(m.id)).sort((a, b) => compararTexto(a.nombre, b.nombre))
  return [...conAgenda, ...sinAgenda]
}
