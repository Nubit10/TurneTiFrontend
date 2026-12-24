/**
 * El dibujo junto al lugar en el televisor (SPEC-65): un diente en odontologia y
 * un fonendoscopio en las demas consultas. Puede haber dos «Consultorio 1», uno
 * de cada servicio, y el paciente los distingue de lejos sin leer.
 *
 * Lo decide el Backend (`icon` de la casilla, su SPEC-54), que tambien mira el
 * programa del medico. Aqui se deduce solo cuando no viene: los turnos de
 * ejemplo, la Simulacion y un Backend anterior.
 */
export type IconoDelLugar = 'diente' | 'fonendoscopio'

const DE_ODONTOLOGIA = /odont|dental|dentista|diente|salud oral|higiene oral|endodon/

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

interface LugarDeLaCasilla {
  icono?: IconoDelLugar | null
  servicioNombre: string
  moduloNombre: string
  programa?: string | null
  especialidad?: string | null
  esAdmision?: boolean
  esVentanilla?: boolean
}

/** `null` en una ventanilla: alli no hay consulta. */
export function iconoDelLugar(casilla: LugarDeLaCasilla): IconoDelLugar | null {
  if (casilla.icono !== undefined) return casilla.icono
  if (casilla.esAdmision || casilla.esVentanilla || /^\s*ventanilla/i.test(casilla.moduloNombre)) return null
  const nombres = [casilla.servicioNombre, casilla.moduloNombre, casilla.programa, casilla.especialidad]
  return nombres.some((nombre) => nombre && DE_ODONTOLOGIA.test(sinTildes(nombre))) ? 'diente' : 'fonendoscopio'
}

/** El `icon` del Backend; `undefined` si no lo manda. */
export function iconoDesdeElBackend(valor: unknown): IconoDelLugar | null | undefined {
  if (valor === undefined) return undefined
  return valor === 'tooth' ? 'diente' : valor === 'stethoscope' ? 'fonendoscopio' : null
}
