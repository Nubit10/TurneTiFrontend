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
import type { CoberturaDeServicio, GrupoTv } from './repository'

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

export interface OpcionDeGrupo {
  /** Vacio = sin grupo: el televisor muestra todo. */
  valor: string
  etiqueta: string
}

const SIN_GRUPO: OpcionDeGrupo = { valor: '', etiqueta: 'Sin grupo: muestra todo' }

/** "Sin grupo" y los grupos activos; el grupo actual del televisor siempre esta, para no esconderlo. */
export function opcionesDeGrupo(grupos: GrupoTv[], grupoActualId: string | null): OpcionDeGrupo[] {
  const elegibles = grupos.filter((g) => g.activo || g.id === grupoActualId)
  return [SIN_GRUPO, ...elegibles.map((g) => ({ valor: g.id, etiqueta: g.activo ? g.nombre : `${g.nombre} (desactivado)` }))]
}

/**
 * Sin grupos que elegir, la lista de televisores se ve como antes de los
 * grupos: sin la columna del selector.
 */
export function hayGruposParaElegir(grupos: GrupoTv[], grupoDeTelevisor: Record<string, string>): boolean {
  return grupos.some((g) => g.activo) || Object.keys(grupoDeTelevisor).length > 0
}

export function cuantosTelevisores(cantidad: number): string {
  if (cantidad === 0) return 'Sin televisores'
  return cantidad === 1 ? '1 televisor' : `${cantidad} televisores`
}

/** Lo que se confirma antes de mover un televisor de grupo: el cambio sale en vivo en su sala. */
export function confirmacionDeCambioDeGrupo(televisor: string, destino: OpcionDeGrupo): { titulo: string; descripcion: string } {
  const que = destino.valor === SIN_GRUPO.valor ? 'queda sin grupo y volvera a mostrar todo' : `pasa al grupo ${destino.etiqueta}`
  return { titulo: `Cambiar el grupo de ${televisor}`, descripcion: `${televisor} ${que}. El cambio se ve de inmediato en esa sala.` }
}

/** El aviso del editor de un grupo que ya tiene televisores; null si no tiene ninguno. */
export function avisoDeGrupoConTelevisores(cantidad: number): string | null {
  if (cantidad === 0) return null
  const salas = cantidad === 1 ? 'esa sala' : 'esas salas'
  return `Este grupo tiene ${cuantosTelevisores(cantidad)}: el cambio se ve de inmediato en ${salas}.`
}

/** Lo que el panel sabe del PIN general: el numero y, si ya paso a un grupo, a cual. */
export interface PinGeneralDelPanel {
  pin: string | null
  cedidoAGrupo?: string | null
  /** Si el grupo que lo recibio todavia lo tiene. */
  cedidoEnUso?: boolean
}

interface GrupoConPin {
  nombre: string
  pin: string | null
}

type Confirmacion = { titulo: string; descripcion: string }

/** El numero del PIN general que se puede pasar a un grupo, o null si no hay o ya paso a uno. */
export function pinGeneralParaCeder(general: PinGeneralDelPanel | null): string | null {
  if (!general || general.cedidoAGrupo) return null
  return general.pin
}

/** Lo que se confirma antes de pasar el PIN general al grupo. */
export function confirmacionDeCederPin(pin: string, grupo: GrupoConPin): Confirmacion {
  const actual = grupo.pin ? `El PIN actual del grupo (${grupo.pin})` : 'El PIN actual del grupo'
  return {
    titulo: `Usar el PIN ${pin} en ${grupo.nombre}`,
    descripcion: `Los televisores nuevos que usen el PIN ${pin} entraran a este grupo. ${actual} deja de servir para televisores nuevos. Los ya vinculados no cambian; muevelos con el selector. Despues puedes crear un PIN general nuevo para los televisores que deban mostrar todo.`,
  }
}

/** Lo que se confirma antes de sortear un PIN nuevo para el grupo; avisa si con eso se pierde el PIN general cedido. */
export function confirmacionDeCambiarPinDeGrupo(grupo: GrupoConPin, general: PinGeneralDelPanel | null): Confirmacion {
  const titulo = `Cambiar el PIN de ${grupo.nombre}`
  if (!tieneElPinCedido(grupo, general)) {
    return { titulo, descripcion: 'Se sortea un PIN nuevo y el actual deja de servir para vincular televisores nuevos a este grupo. Los que ya estan vinculados siguen funcionando.' }
  }
  return { titulo, descripcion: `Se sortea un PIN nuevo para este grupo. El PIN ${grupo.pin} (el que usaban los televisores nuevos) dejará de servir. Los televisores ya vinculados siguen igual.` }
}

/** Un grupo solo puede tener el numero del PIN general si se lo cedieron: el sorteo nunca lo repite. */
function tieneElPinCedido(grupo: GrupoConPin, general: PinGeneralDelPanel | null): boolean {
  return Boolean(general?.cedidoAGrupo && general.pin && grupo.pin === general.pin)
}

/** El aviso del PIN general que ya paso a un grupo, o que ese grupo ya cambio y no sirve. */
export function avisoDePinCedido(general: PinGeneralDelPanel): string | null {
  if (!general.cedidoAGrupo) return null
  if (general.cedidoEnUso === false) return avisoDePinCedidoSinUso(general.pin)
  const numero = general.pin ? `El PIN ${general.pin}` : 'Este PIN'
  return `${numero} paso al grupo ${general.cedidoAGrupo}: los televisores nuevos que lo usen entran a ese grupo. Ya no hay un PIN general que muestre todo; crea uno nuevo si lo necesitas.`
}

function avisoDePinCedidoSinUso(pin: string | null): string {
  const numero = pin ? `El PIN general ${pin}` : 'El PIN general'
  return `${numero} fue cedido y ya no está en uso: el grupo que lo recibió lo cambió y ese número no sirve para vincular televisores. Crea un PIN general nuevo si lo necesitas.`
}
