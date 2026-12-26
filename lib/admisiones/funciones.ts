/**
 * Lo que hace cada ventanilla (SPEC-75): reclamar resultados, admisionar, agendar
 * citas... Las crea el administrador y las marca en sus ventanillas; el portero
 * las ve para saber a cual mandar a cada persona. TypeScript puro.
 *
 * Es opcional: una ventanilla puede no tener ninguna, y todo sigue andando.
 */

export interface FuncionDeVentanilla {
  id: string
  nombre: string
}

export interface FuncionDelNegocio extends FuncionDeVentanilla {
  /** Cuantas ventanillas la tienen. */
  ventanillas: number
}

export const MAXIMO_DEL_NOMBRE_DE_FUNCION = 40

/** Las de siempre, para crearlas de un toque. */
export const FUNCIONES_SUGERIDAS: readonly string[] = ['Reclamar resultados', 'Admisionar', 'Agendar citas']

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const limpio = (t: string) => t.trim().replace(/\s+/g, ' ')
const iguales = (a: string, b: string) => limpio(a).toLocaleLowerCase('es-CO') === limpio(b).toLocaleLowerCase('es-CO')

function funcionDesdeBackend(v: unknown): FuncionDeVentanilla | null {
  return esObjeto(v) && typeof v.id === 'string' && v.id && typeof v.name === 'string' && v.name ? { id: v.id, nombre: v.name } : null
}

/** `functions` de una ventanilla; una API anterior no las manda. */
export function funcionesDesdeBackend(v: unknown): FuncionDeVentanilla[] {
  return Array.isArray(v) ? v.map(funcionDesdeBackend).filter((f): f is FuncionDeVentanilla => f !== null) : []
}

/** `GET /desk-functions`, por nombre. */
export function funcionesDelNegocioDesdeBackend(v: unknown): FuncionDelNegocio[] {
  if (!Array.isArray(v)) return []
  return v
    .flatMap((x) => {
      const funcion = funcionDesdeBackend(x)
      const cuantas = esObjeto(x) ? Number(x.desks) : 0
      return funcion ? [{ ...funcion, ventanillas: Number.isInteger(cuantas) && cuantas > 0 ? cuantas : 0 }] : []
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Las sugeridas que el negocio todavia no tiene. */
export const sugeridasQueFaltan = (funciones: readonly FuncionDeVentanilla[]): string[] =>
  FUNCIONES_SUGERIDAS.filter((nombre) => !funciones.some((f) => iguales(f.nombre, nombre)))

/** La que ya se llama asi, para marcarla en vez de crear otra. */
export const funcionLlamada = <F extends FuncionDeVentanilla>(nombre: string, funciones: readonly F[]): F | null => funciones.find((f) => iguales(f.nombre, nombre)) ?? null

/** Lo que impide guardar el nombre; `null` = se puede. `propia` = la que se renombra. */
export function problemaDeLaFuncion(nombre: string, funciones: readonly FuncionDeVentanilla[], propia: string | null = null): string | null {
  const texto = limpio(nombre)
  if (!texto) return 'Escribe el nombre de la función.'
  if (texto.length > MAXIMO_DEL_NOMBRE_DE_FUNCION) return `El nombre puede tener hasta ${MAXIMO_DEL_NOMBRE_DE_FUNCION} letras.`
  return funciones.some((f) => f.id !== propia && iguales(f.nombre, texto)) ? `Ya existe «${texto}».` : null
}

/** "Reclamar resultados, Agendar citas". */
export const funcionesEnPalabras = (funciones: readonly FuncionDeVentanilla[]): string => funciones.map((f) => f.nombre).join(', ')

/** Si las dos listas marcan lo mismo, sin importar el orden. */
export const mismasFunciones = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id))
