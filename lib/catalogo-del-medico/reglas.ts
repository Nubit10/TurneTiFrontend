/**
 * Las reglas puras que programas y especialidades aplican igual. Los avisos
 * (que nombran "programa" o "especialidad") los pone cada catalogo.
 */
import type { ElementoDelCatalogo } from './elemento'

/** Como se guarda el nombre: sin espacios de sobra. */
export function sanearNombre(nombre: string): string {
  return nombre.trim().replace(/\s+/g, ' ')
}

/**
 * Con que se compara un nombre. Es la misma expresion del indice unico de la
 * base (`lower(trim(nombre))`): como el nombre se guarda saneado, no quedan
 * espacios dobles por dentro que la base viera distintos.
 */
export function claveDeNombre(nombre: string): string {
  return sanearNombre(nombre).toLowerCase()
}

export interface NombreBuscado {
  nombre: string
  servicioId: string
  exceptoId?: string
}

/** Si otro elemento del mismo servicio ya usa el nombre. */
export function nombreOcupado(elementos: ElementoDelCatalogo[], buscado: NombreBuscado): boolean {
  const clave = claveDeNombre(buscado.nombre)
  return elementos.some(
    (e) => e.servicioId === buscado.servicioId && e.id !== buscado.exceptoId && claveDeNombre(e.nombre) === clave,
  )
}

/**
 * Los que CUENTAN para un medico: activos y de su mismo servicio. Si le
 * cambian el servicio, los viejos quedan guardados pero no se muestran.
 */
export function vigentes<T extends ElementoDelCatalogo>(servicioIdDelMedico: string, elementos: T[]): T[] {
  return elementos.filter((e) => e.activo && e.servicioId === servicioIdDelMedico)
}

/** El mapa por medico dejando solo vigentes; sin ninguno, el medico no aparece. */
export function vigentesPorProfesional<T extends ElementoDelCatalogo>(
  mapa: Map<string, T[]>,
  profesionales: { id: string; servicioId: string }[],
): Record<string, T[]> {
  const entradas = profesionales.map((p) => [p.id, vigentes(p.servicioId, mapa.get(p.id) ?? [])] as const)
  return Object.fromEntries(entradas.filter(([, lista]) => lista.length > 0))
}

/** Que filas sobran y cuales faltan: las que se quedan no se reescriben (conservan su fecha). */
export function diferenciaDeAsignacion(actuales: string[], nuevos: string[]): { quitar: string[]; agregar: string[] } {
  return { quitar: actuales.filter((id) => !nuevos.includes(id)), agregar: nuevos.filter((id) => !actuales.includes(id)) }
}

export function ordenarPorNombre<T extends { nombre: string }>(elementos: T[]): T[] {
  return [...elementos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}
