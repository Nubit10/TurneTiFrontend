/**
 * Reportes por profesional: el resumen de cada medico en el periodo y la
 * lista del filtro "Profesional". Puro, para poder probarlo sin pantalla.
 *
 * Las cifras de cada medico salen de `resumirTurnos`, la misma regla del
 * resumen general: asi la espera y los atendidos de la tabla por profesional
 * nunca contradicen las tarjetas de arriba.
 */
import type { ModoFila, Turno } from '@/lib/turnos/types'
import { nombreEnCatalogo as nombreEn, type Catalogo } from './filas'
import { resumirTurnos } from './resumen'

export interface ResumenDeProfesional {
  /** null = la fila "Turnos por servicio": turnos de fila compartida, sin medico. */
  profesionalId: string | null
  nombre: string
  servicio: string
  total: number
  atendidos: number
  ausentes: number
  cancelados: number
  /** En espera, llamados o en atencion: los que el periodo dejo sin cerrar. */
  pendientes: number
  porcentajeAtendidos: number
  esperaPromedioMin: number | null
}

const NOMBRE_VENTANILLA = 'Turnos por servicio'
const CLAVE_VENTANILLA = ''

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })

function agruparPorProfesional(turnos: Turno[]): Map<string, Turno[]> {
  const grupos = new Map<string, Turno[]>()
  for (const turno of turnos) {
    const clave = turno.profesionalId ?? CLAVE_VENTANILLA
    grupos.set(clave, [...(grupos.get(clave) ?? []), turno])
  }
  return grupos
}

/**
 * La ventanilla lista sus servicios ("Admisiones, Facturacion"): ahi no hay
 * un medico que diga de que servicio es la fila.
 */
function servicioDelGrupo(turnos: Turno[], servicios: Catalogo): string {
  const ids = [...new Set(turnos.map((t) => t.servicioId))]
  return ids.map((id) => nombreEn(servicios, id)).join(', ')
}

function resumirGrupo(clave: string, turnos: Turno[], catalogos: { servicios: Catalogo; profesionales: Catalogo }): ResumenDeProfesional {
  const resumen = resumirTurnos(turnos)
  const { porEstado } = resumen
  return {
    profesionalId: clave === CLAVE_VENTANILLA ? null : clave,
    nombre: clave === CLAVE_VENTANILLA ? NOMBRE_VENTANILLA : nombreEn(catalogos.profesionales, clave),
    servicio: servicioDelGrupo(turnos, catalogos.servicios),
    total: resumen.total,
    atendidos: resumen.atendidos,
    ausentes: resumen.ausentes,
    cancelados: porEstado.CANCELADO,
    pendientes: porEstado.EN_ESPERA + porEstado.LLAMADO + porEstado.EN_ATENCION,
    porcentajeAtendidos: Math.round((resumen.atendidos / resumen.total) * 100),
    esperaPromedioMin: resumen.esperaPromedioMin,
  }
}

/** La ventanilla siempre al final: no es un medico y no compite en el orden. */
function ordenDelResumen(a: ResumenDeProfesional, b: ResumenDeProfesional): number {
  if ((a.profesionalId === null) !== (b.profesionalId === null)) return a.profesionalId === null ? 1 : -1
  return b.total - a.total || porNombre(a, b)
}

export function resumenPorProfesional(
  turnos: Turno[],
  catalogos: { servicios: Catalogo; profesionales: Catalogo },
): ResumenDeProfesional[] {
  return [...agruparPorProfesional(turnos)]
    .map(([clave, grupo]) => resumirGrupo(clave, grupo, catalogos))
    .sort(ordenDelResumen)
}

type ProfesionalDelFiltro = { id: string; nombre: string; servicioId: string }

/**
 * Solo los medicos de servicios por cita: en la ventanilla la fila es
 * compartida y filtrar por quien la atendio no dice nada del medico.
 */
export function profesionalesDelFiltro<P extends ProfesionalDelFiltro>(
  profesionales: ReadonlyArray<P>,
  servicios: ReadonlyArray<{ id: string; modoFila: ModoFila }>,
  servicioId: string,
): P[] {
  const porCita = new Set(servicios.filter((s) => s.modoFila === 'POR_PROFESIONAL').map((s) => s.id))
  return profesionales
    .filter((p) => porCita.has(p.servicioId) && (!servicioId || p.servicioId === servicioId))
    .sort(porNombre)
}

/** Al cambiar de servicio, el medico elegido se conserva solo si sigue en la lista. */
export function profesionalSigueEnLaLista(profesionalId: string, lista: ReadonlyArray<{ id: string }>): boolean {
  return !profesionalId || lista.some((p) => p.id === profesionalId)
}
