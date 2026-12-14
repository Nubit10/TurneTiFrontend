/**
 * Nombres de programas y especialidades al crearlos o renombrarlos: se
 * comparan sin tildes ni mayusculas ("Pediatria" = "Pediatría") para avisar
 * antes de mandar un repetido, y las sugerencias salen sin los que ya hay.
 *
 * TypeScript puro (regla 6): sin red ni React.
 */

/** Sugerencias de un clic para el administrador (no son datos del Backend). */
export const SUGERENCIAS_DE_PROGRAMAS = [
  'PYM',
  'Crónicos',
  'Ruta materna',
  'Control prenatal',
  'Crecimiento y desarrollo',
  'Planificación familiar',
  'Vacunación',
] as const

export const SUGERENCIAS_DE_ESPECIALIDADES = [
  'Medicina general',
  'Pediatría',
  'Ginecología',
  'Medicina interna',
  'Odontología',
  'Psicología',
  'Nutrición',
  'Optometría',
] as const

export const LARGO_MINIMO = 2
export const LARGO_MAXIMO = 60

/** "  Pediatría " → "pediatria". */
export function nombreComparable(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/**
 * Por que no se puede usar el nombre, o `null` si se puede. `exceptoId`: el
 * elemento que se esta renombrando (su propio nombre no cuenta como repetido).
 */
export function problemaDelNombre(
  nombre: string,
  existentes: readonly { id: string; nombre: string }[],
  exceptoId?: string,
): string | null {
  const limpio = nombre.replace(/\s+/g, ' ').trim()
  if (limpio.length < LARGO_MINIMO) return `Escribe al menos ${LARGO_MINIMO} letras.`
  if (limpio.length > LARGO_MAXIMO) return `Máximo ${LARGO_MAXIMO} letras.`
  const buscado = nombreComparable(limpio)
  const repetido = existentes.find((e) => e.id !== exceptoId && nombreComparable(e.nombre) === buscado)
  return repetido ? `Ya existe «${repetido.nombre}» en este servicio.` : null
}

/** Las sugerencias que aun no estan en el servicio, en su orden. */
export function sugerenciasDisponibles(sugerencias: readonly string[], existentes: readonly { nombre: string }[]): string[] {
  const hay = new Set(existentes.map((e) => nombreComparable(e.nombre)))
  return sugerencias.filter((s) => !hay.has(nombreComparable(s)))
}
