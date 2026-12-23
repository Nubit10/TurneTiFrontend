/**
 * Filtros de la pantalla Consultorios: buscar y elegir servicio, como en
 * Profesionales. Puro, para probarlo sin pantalla.
 *
 * SE BUSCA TAMBIEN POR EL MEDICO DE HOY, en cualquier jornada: al mostrador le
 * preguntan "donde esta la doctora Perez" antes que "el consultorio 3", y la
 * pestaña elegida no deberia esconder al medico de la otra.
 */
import { sinTildesNiMayusculas } from '../opciones-con-buscador'
import type { OcupanteDeConsultorio } from './ocupacion-de-consultorios'

/** Valor de la lista para los modulos sin servicio; ningun id de servicio lo usa. */
export const VENTANILLA_GENERAL = '__ventanilla-general__'

export interface FiltroDeConsultorios {
  texto: string
  /** Vacio = todos los servicios. */
  servicioId: string
}

export const FILTRO_VACIO: FiltroDeConsultorios = { texto: '', servicioId: '' }

export interface ContextoDelFiltro {
  nombreServicio: (servicioId?: string | null) => string
  ocupantes: readonly Pick<OcupanteDeConsultorio, 'moduloId' | 'nombre'>[]
}

export interface OpcionDeServicio {
  valor: string
  nombre: string
}

type ModuloFiltrable = { id: string; nombre: string; nombreEnPantalla?: string | null; servicioId?: string | null }
type ServicioDeLaLista = { id: string; nombre: string; activo: boolean }

export function hayFiltro(filtro: FiltroDeConsultorios): boolean {
  return filtro.texto.trim() !== '' || filtro.servicioId !== ''
}

/** Los que cumplen servicio y busqueda, en el orden recibido. */
export function filtrarConsultorios<M extends ModuloFiltrable>(
  modulos: readonly M[],
  filtro: FiltroDeConsultorios,
  contexto: ContextoDelFiltro,
): M[] {
  const buscado = sinTildesNiMayusculas(filtro.texto.trim())
  const textoDe = textoBuscable(contexto)
  return modulos.filter((m) => esDelServicio(m, filtro.servicioId) && textoDe(m).includes(buscado))
}

/** El consultorio sin servicio: llama de cualquier fila por orden de llegada. */
export const NOMBRE_SIN_SERVICIO = 'Cualquier fila por orden de llegada'

/** Servicios activos que tienen consultorios, y la opcion de los que no tienen servicio, si hay. */
export function opcionesDeServicio(
  modulos: readonly ModuloFiltrable[],
  servicios: readonly ServicioDeLaLista[],
): OpcionDeServicio[] {
  const usados = new Set(modulos.map((m) => m.servicioId ?? VENTANILLA_GENERAL))
  const conConsultorios = servicios.filter((s) => s.activo && usados.has(s.id))
  const ventanilla = usados.has(VENTANILLA_GENERAL) ? [{ valor: VENTANILLA_GENERAL, nombre: NOMBRE_SIN_SERVICIO }] : []
  return [...conConsultorios.map((s) => ({ valor: s.id, nombre: s.nombre })), ...ventanilla]
}

function esDelServicio(modulo: ModuloFiltrable, servicioId: string): boolean {
  if (!servicioId) return true
  return (modulo.servicioId ?? VENTANILLA_GENERAL) === servicioId
}

function textoBuscable({ nombreServicio, ocupantes }: ContextoDelFiltro): (modulo: ModuloFiltrable) => string {
  const medicosDe = new Map<string, string[]>()
  for (const { moduloId, nombre } of ocupantes) medicosDe.set(moduloId, [...(medicosDe.get(moduloId) ?? []), nombre])
  return (modulo) =>
    sinTildesNiMayusculas([modulo.nombre, modulo.nombreEnPantalla ?? '', nombreServicio(modulo.servicioId), ...(medicosDe.get(modulo.id) ?? [])].join(' '))
}
