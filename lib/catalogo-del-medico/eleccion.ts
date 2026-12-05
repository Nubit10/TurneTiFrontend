/**
 * La eleccion de programas o especialidades en la ficha del medico
 * (Profesionales), pura para poder probarla sin navegador.
 */
import type { ElementoDelCatalogo } from './elemento'

interface DelMedico {
  servicioId: string
  /** Los que ya tiene guardados: un inactivo suyo se sigue mostrando. */
  actuales: string[]
}

/** Los que se ofrecen: activos de su servicio, mas los inactivos que ya tenga. */
export function elegibles<T extends ElementoDelCatalogo>(catalogo: T[], medico: DelMedico): T[] {
  return catalogo.filter((e) => e.servicioId === medico.servicioId && (e.activo || medico.actuales.includes(e.id)))
}

/**
 * Lo que se sabe de lo guardado del medico abierto. Guardar REEMPLAZA el
 * conjunto entero: sin una lectura buena del MISMO medico, elegir y guardar
 * borraria en silencio lo que ya tenia.
 */
export interface LecturaDeLaFicha {
  profesionalId: string
  estado: 'lista' | 'fallida'
  antes: string[]
  elegidos: string[]
}

export type EstadoDeLaLectura = 'leyendo' | LecturaDeLaFicha['estado']

export function estadoDeLaLectura(lectura: LecturaDeLaFicha | null, profesionalId: string): EstadoDeLaLectura {
  return lectura?.profesionalId === profesionalId ? lectura.estado : 'leyendo'
}

/** Se pide la lectura una sola vez por medico abierto, y solo si hay algo que ofrecer. */
export function hayQueLeer(pedido: { hayCatalogo: boolean; profesionalId: string | null; lectura: LecturaDeLaFicha | null }): boolean {
  if (!pedido.hayCatalogo || !pedido.profesionalId) return false
  return estadoDeLaLectura(pedido.lectura, pedido.profesionalId) === 'leyendo'
}

/** Los ids a mandar; `null` sin una lectura buena del medico o si nada cambio. */
export function idsAGuardar(ofrecidos: ElementoDelCatalogo[], lectura: LecturaDeLaFicha | null, profesionalId: string): string[] | null {
  if (!lectura || estadoDeLaLectura(lectura, profesionalId) !== 'lista') return null
  return idsParaGuardar(ofrecidos, lectura)
}

/**
 * Los ids a mandar, o `null` si dentro de lo ofrecido nada cambio. Asi, con el
 * catalogo del servicio vacio nunca se guarda nada, y cambiarle el servicio al
 * medico sin tocar las casillas no le borra los viejos.
 */
export function idsParaGuardar(ofrecidos: ElementoDelCatalogo[], eleccion: { antes: string[]; elegidos: string[] }): string[] | null {
  const ids = ofrecidos.map((e) => e.id)
  const antes = ids.filter((id) => eleccion.antes.includes(id))
  const ahora = ids.filter((id) => eleccion.elegidos.includes(id))
  return antes.join() === ahora.join() ? null : ahora
}
