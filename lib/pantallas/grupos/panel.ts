/**
 * Lo que el panel de televisores del administrador calcula sobre los grupos,
 * puro para probarlo sin navegador: el resumen de la cobertura en lenguaje
 * claro, el borrador de cobertura que se edita por casillas, y las opciones
 * del selector de grupo de cada televisor.
 *
 * El borrador es la misma forma que se manda (`CoberturaDeServicio[]`), con
 * servicios que pueden no cubrir nada mientras se edita; `coberturaParaEnviar`
 * los quita. Las reglas de verdad las aplica el servidor (`reglas.ts`).
 */
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Programa } from '@/lib/programas/repository'
import type { Servicio } from '@/lib/turnos/types'
import type { CoberturaDeServicio } from './repository'

export interface CatalogoDelPanel {
  servicios: Servicio[]
  programas: Programa[]
  /** Falta = el panel aun no las cargo: ninguna. */
  especialidades?: ElementoDelCatalogo[]
}

export type OpcionDeCobertura =
  | { tipo: 'todo' }
  | { tipo: 'sinPrograma' }
  | { tipo: 'programa'; programaId: string }
  | { tipo: 'especialidad'; especialidadId: string }

/**
 * Como se llama en pantalla la casilla `sinPrograma`: sin programa NI
 * especialidad. Es el mismo rotulo que lleva ese medico bajo su nombre.
 */
export { ROTULO_CONSULTA_GENERAL } from '@/lib/catalogo-del-medico/lo-que-atiende'

export interface Marca {
  opcion: OpcionDeCobertura
  marcado: boolean
}

const SERVICIO_DESCONOCIDO = 'Servicio que ya no existe'

/** Una linea por servicio, para que el personal lea que muestra el grupo. */
export function resumenDeCobertura(cobertura: CoberturaDeServicio[], catalogo: CatalogoDelPanel): string[] {
  const nombreDe = new Map(catalogo.servicios.map((s) => [s.id, s.nombre]))
  return cobertura.map((c) => `${nombreDe.get(c.servicioId) ?? SERVICIO_DESCONOCIDO}: ${queCubre(c, catalogo)}`)
}

function queCubre(cobertura: CoberturaDeServicio, catalogo: CatalogoDelPanel): string {
  if (cobertura.todo) return 'todo el servicio'
  const nombres = [...nombresDe(catalogo.programas, cobertura.programaIds), ...nombresDe(catalogo.especialidades ?? [], cobertura.especialidadIds)]
  if (nombres.length === 0) return cobertura.sinPrograma ? 'solo consulta general' : 'nada'
  return enumerar(cobertura.sinPrograma ? [...nombres, 'consulta general'] : nombres)
}

function nombresDe(elementos: { id: string; nombre: string }[], ids: string[]): string[] {
  return elementos.filter((e) => ids.includes(e.id)).map((e) => e.nombre)
}

/** "A", "A y B", "A, B y C". */
function enumerar(partes: string[]): string {
  if (partes.length < 2) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

const VACIA = (servicioId: string): CoberturaDeServicio => ({ servicioId, todo: false, sinPrograma: false, programaIds: [], especialidadIds: [] })

export function estaMarcada(borrador: CoberturaDeServicio[], servicioId: string, opcion: OpcionDeCobertura): boolean {
  const del = borrador.find((c) => c.servicioId === servicioId)
  if (!del) return false
  if (opcion.tipo === 'programa') return del.programaIds.includes(opcion.programaId)
  if (opcion.tipo === 'especialidad') return del.especialidadIds.includes(opcion.especialidadId)
  return del[opcion.tipo]
}

/** Un borrador nuevo con la casilla cambiada; el anterior no se toca. */
export function marcarCobertura(borrador: CoberturaDeServicio[], servicioId: string, marca: Marca): CoberturaDeServicio[] {
  const actual = borrador.find((c) => c.servicioId === servicioId) ?? VACIA(servicioId)
  const cambiada = aplicarMarca(actual, marca)
  const existe = borrador.some((c) => c.servicioId === servicioId)
  return existe ? borrador.map((c) => (c.servicioId === servicioId ? cambiada : c)) : [...borrador, cambiada]
}

function aplicarMarca(cobertura: CoberturaDeServicio, { opcion, marcado }: Marca): CoberturaDeServicio {
  if (opcion.tipo === 'programa') return { ...cobertura, programaIds: alternar(cobertura.programaIds, opcion.programaId, marcado) }
  if (opcion.tipo === 'especialidad') return { ...cobertura, especialidadIds: alternar(cobertura.especialidadIds, opcion.especialidadId, marcado) }
  return { ...cobertura, [opcion.tipo]: marcado }
}

function alternar(ids: string[], id: string, marcado: boolean): string[] {
  const sinEse = ids.filter((otro) => otro !== id)
  return marcado ? [...sinEse, id] : sinEse
}

/** Lo que se manda: sin servicios vacios, y "todo" sin programas ni "sin programa". */
export function coberturaParaEnviar(borrador: CoberturaDeServicio[]): CoberturaDeServicio[] {
  return borrador.filter(cubreAlgo).map((c) => (c.todo ? { ...VACIA(c.servicioId), todo: true } : c))
}

function cubreAlgo(cobertura: CoberturaDeServicio): boolean {
  return cobertura.todo || cobertura.sinPrograma || cobertura.programaIds.length > 0 || cobertura.especialidadIds.length > 0
}

/** Los activos, mas los inactivos que el grupo ya cubre (para poder quitarlos). */
export function serviciosParaElegir(servicios: Servicio[], borrador: CoberturaDeServicio[]): Servicio[] {
  return servicios.filter((s) => s.activo || borrador.some((c) => c.servicioId === s.id))
}

export function programasParaElegir(programas: Programa[], de: { servicioId: string; borrador: CoberturaDeServicio[] }): Programa[] {
  const delServicio = programas.filter((p) => p.servicioId === de.servicioId)
  return delServicio.filter((p) => p.activo || estaMarcada(de.borrador, de.servicioId, { tipo: 'programa', programaId: p.id }))
}

export function especialidadesParaElegir<E extends ElementoDelCatalogo>(especialidades: E[], de: { servicioId: string; borrador: CoberturaDeServicio[] }): E[] {
  const delServicio = especialidades.filter((e) => e.servicioId === de.servicioId)
  return delServicio.filter((e) => e.activo || estaMarcada(de.borrador, de.servicioId, { tipo: 'especialidad', especialidadId: e.id }))
}

export function cuantosTelevisores(cantidad: number): string {
  if (cantidad === 0) return 'Sin televisores'
  return cantidad === 1 ? '1 televisor' : `${cantidad} televisores`
}
