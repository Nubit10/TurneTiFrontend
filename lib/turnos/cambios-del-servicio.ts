/**
 * El cuerpo del PATCH de un servicio: solo los campos que cambiaron respecto
 * al servicio cargado. Mandarlos todos anotaria en la auditoria cambios que no
 * hubo (p. ej. "activado" al solo renombrar) y pisaria lo que otro
 * administrador cambio mientras tanto.
 */
import type { Servicio } from './types'

export type DatosEditablesDelServicio = Pick<Servicio, 'nombre' | 'prefijo' | 'modoFila' | 'activo'>

const CAMPOS = ['nombre', 'prefijo', 'modoFila', 'activo'] as const satisfies readonly (keyof DatosEditablesDelServicio)[]

export function cambiosDelServicio(cargado: DatosEditablesDelServicio, editado: DatosEditablesDelServicio): Partial<DatosEditablesDelServicio> {
  const cambios: Partial<DatosEditablesDelServicio> = {}
  for (const campo of CAMPOS.filter((c) => cargado[c] !== editado[c])) Object.assign(cambios, { [campo]: editado[campo] })
  return cambios
}
