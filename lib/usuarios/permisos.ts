/**
 * Los permisos de una admisionista, como se eligen en Usuarios (SPEC-65).
 * TypeScript puro; la pantalla es `app/admin/usuarios`.
 *
 * Todo se guarda en la misma lista de siempre (`Usuario.secciones`). Aqui se
 * decide como se reparte entre los pasos de la ficha:
 *
 *  - «Atención» no es un permiso mas de la lista: es la respuesta a «¿atiende en
 *    una ventanilla?». Sin ella no hace falta ventanilla ni consultorios a los
 *    que enviar.
 *  - Una llave de accion («Cambiar paciente de profesional») va debajo de la
 *    pantalla donde se usa, y no se queda encendida sin ella.
 */
import {
  ACCION_ADMISIONES_EN_CUALQUIER_ORDEN,
  ACCION_CAMBIAR_PROFESIONAL,
  ACCION_GESTIONAR_PINES,
  SECCION_ADMISIONES,
  seccionesRepartibles,
  type SeccionSistema,
} from '@/lib/permissions/rutas'

/** «Registro de llegada»: pasa a la fila de su medico a quien ya tiene cita. No usa ventanilla. */
export const SECCION_REGISTRO_DE_LLEGADA = '/operador/admisiones'

/** En que pantallas sirve cada llave de accion; sin ninguna de ellas no hace nada. */
const PANTALLAS_DE_LA_ACCION: Readonly<Record<string, readonly string[]>> = {
  [ACCION_ADMISIONES_EN_CUALQUIER_ORDEN]: [SECCION_ADMISIONES],
  [ACCION_CAMBIAR_PROFESIONAL]: ['/operador/agenda', '/admin/citas'],
  [ACCION_GESTIONAR_PINES]: ['/admin/pines'],
}

export const atiendeEnVentanilla = (secciones: readonly string[]): boolean => secciones.includes(SECCION_ADMISIONES)

/** En el orden del catalogo, sin repetidas. */
function ordenadas(elegidas: ReadonlySet<string>): string[] {
  return seccionesRepartibles.map((s) => s.href).filter((href) => elegidas.has(href))
}

/**
 * Enciende o apaga un permiso. Encender una accion enciende tambien la pantalla
 * donde se usa, y apagar la ultima de esas pantallas apaga la accion.
 */
export function conPermiso(secciones: readonly string[], href: string, activo: boolean): string[] {
  const elegidas = new Set(secciones)
  if (activo) {
    elegidas.add(href)
    const pantallas = PANTALLAS_DE_LA_ACCION[href]
    if (pantallas && !pantallas.some((p) => elegidas.has(p))) elegidas.add(pantallas[0])
  } else {
    elegidas.delete(href)
    for (const [accion, pantallas] of Object.entries(PANTALLAS_DE_LA_ACCION)) {
      if (!pantallas.some((p) => elegidas.has(p))) elegidas.delete(accion)
    }
  }
  return ordenadas(elegidas)
}

/**
 * «¿Atiende en una ventanilla?». Con «no» se queda con los consultorios: si no
 * tenia «Registro de llegada», se le enciende, que es como pasa a un paciente a
 * su medico sin ventanilla.
 */
export function conVentanilla(secciones: readonly string[], atiende: boolean): string[] {
  const siguientes = conPermiso(secciones, SECCION_ADMISIONES, atiende)
  return atiende || siguientes.includes(SECCION_REGISTRO_DE_LLEGADA) ? siguientes : conPermiso(siguientes, SECCION_REGISTRO_DE_LLEGADA, true)
}

export interface Permiso {
  /** Su numero en la ficha, corrido entre los dos bloques. */
  numero: number
  seccion: SeccionSistema
  /** Lo que se le puede sumar (llaves de accion), solo con el permiso encendido. */
  extras: SeccionSistema[]
}

export interface PermisosDeLaFicha {
  /** Lo que hace una admisionista a diario. */
  diarios: Permiso[]
  /** De administracion: solo a quien de verdad los necesite. */
  adicionales: Permiso[]
}

/**
 * Los permisos que se pueden dar, numerados: el numero no cambia al encender otros.
 * «Atención» y su orden de llamado van en «Dónde atiende».
 */
export function permisosDeLaFicha(disponibles: readonly SeccionSistema[], marcadas: readonly string[]): PermisosDeLaFicha {
  const pantallas = disponibles.filter((s) => !s.esAccion && s.href !== SECCION_ADMISIONES)
  const extrasDe = (href: string) =>
    disponibles.filter((s) => {
      // Una sola vez: bajo la primera de sus pantallas que este encendida.
      return s.esAccion && PANTALLAS_DE_LA_ACCION[s.href]?.find((p) => marcadas.includes(p)) === href
    })
  const enOrden = [...pantallas.filter((s) => s.grupo === 'Atención'), ...pantallas.filter((s) => s.grupo !== 'Atención')]
  const permisos = enOrden.map((seccion, i) => ({ numero: i + 1, seccion, extras: extrasDe(seccion.href) }))
  return {
    diarios: permisos.filter((p) => p.seccion.grupo === 'Atención'),
    adicionales: permisos.filter((p) => p.seccion.grupo !== 'Atención'),
  }
}

/** Cuantas pantallas tiene encendidas; una llave de accion no abre ninguna. */
export function pantallasEncendidas(secciones: readonly string[]): number {
  return seccionesRepartibles.filter((s) => !s.esAccion && secciones.includes(s.href)).length
}
