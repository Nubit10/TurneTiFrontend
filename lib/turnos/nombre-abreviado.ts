import { muestraCampo, type ColumnaCartelera } from './columnas-cartelera'

/**
 * Como se nombra a un paciente en las pantallas internas cuando la cartelera
 * de la sala muestra su NOMBRE (columna "Paciente" activa).
 *
 * Si la sala lo llama por su nombre, el paciente no tiene por que conocer su
 * codigo de turno, asi que en "Turnos en curso" o en la simulacion se le
 * reconoce por su nombre. Pero esas pantallas se miran de reojo en un puesto
 * con gente alrededor, y ahi no hace falta el nombre completo: el primer nombre
 * y las iniciales del resto bastan para saber quien es ("Juan C. P. G.").
 */
export function nombreAbreviado(nombre: string | null | undefined): string {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'Paciente'
  const [primero, ...resto] = partes
  return [primero, ...resto.map((parte) => `${parte[0].toUpperCase()}.`)].join(' ')
}

/**
 * Si el CODIGO DE TURNO se maneja en el hospital: la cartelera de la sala tiene
 * activa la columna "Turno" (Ajustes > Columnas de la cartelera).
 *
 * Es la UNICA regla para mostrar el codigo en las pantallas internas
 * (consultorio, admisiones, turnos en curso, reportes y su PDF): si el
 * paciente no lo ve en el televisor, no lo conoce, y mostrarlo en otra parte
 * solo confunde.
 */
export function muestraCodigoDeTurno(configuracion: { columnasCartelera?: readonly ColumnaCartelera[] } | null | undefined): boolean {
  return muestraCampo(configuracion?.columnasCartelera, 'turno')
}

/** Si la cartelera de la sala llama al paciente por su nombre (y no solo por su codigo). */
export function seNombraAlPaciente(configuracion: { columnasCartelera?: readonly ColumnaCartelera[] } | null | undefined): boolean {
  return muestraCampo(configuracion?.columnasCartelera, 'paciente')
}
