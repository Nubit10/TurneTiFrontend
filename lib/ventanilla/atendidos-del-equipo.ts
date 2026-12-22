/**
 * Los turnos que se cerraron HOY en esta ventanilla desde este equipo
 * (SPEC-32, T-32.7). El Backend no da esa lista en `GET /counter` (solo la
 * fila y el turno abierto), asi que la pestaña "Atendidos" de la fila se arma
 * con lo que este equipo cerro: Atendido, No se presento o "Llamar
 * siguiente" (que cierra el abierto como atendido). Se guarda en el equipo,
 * por dia y ventanilla, para no perderla al recargar. SIN EL NOMBRE del
 * paciente (SPEC-48): el equipo no es lugar para el; se tiene en memoria
 * mientras la pagina esta abierta (`nombresDeCerrados` en `VentanillaClient`).
 *
 * TypeScript puro (regla 6): sin red, sin React, sin `localStorage` (lo usa
 * el componente con las funciones de aqui).
 */

export type ResultadoDelTurno = 'atendido' | 'no-vino'

export interface TurnoCerrado {
  turnoId: string
  resultado: ResultadoDelTurno
  /** ISO de cuando se cerro. */
  hora: string
}

/** Tope: una ventanilla no cierra mas en un dia; evita llenar el equipo. */
export const MAXIMO_DE_CERRADOS = 300

/** "AAAA-MM-DD" del dia en Colombia para una hora dada. */
export function diaEnColombia(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha)
}

/** Llave en el equipo: un dia y una ventanilla de un servicio. */
export function llaveDeCerrados(dia: string, servicioId: string, ventanillaId: string): string {
  return `turnos-ventanilla-cerrados:${dia}:${servicioId}:${ventanillaId}`
}

/** Lo guardado, o `[]` si no hay o esta dañado. Lo mas reciente primero. */
export function leerCerrados(guardado: string | null): TurnoCerrado[] {
  if (!guardado) return []
  try {
    const datos: unknown = JSON.parse(guardado)
    if (!Array.isArray(datos)) return []
    return datos.filter(
      (d): d is TurnoCerrado =>
        typeof d === 'object' &&
        d !== null &&
        typeof (d as TurnoCerrado).turnoId === 'string' &&
        typeof (d as TurnoCerrado).hora === 'string' &&
        ((d as TurnoCerrado).resultado === 'atendido' || (d as TurnoCerrado).resultado === 'no-vino'),
    )
  } catch {
    return []
  }
}

/**
 * Agrega un cierre arriba. Si el turno ya estaba (se marco dos veces, o
 * "Llamar siguiente" tras "Atendido"), queda una sola vez con lo ultimo.
 */
export function agregarCerrado(lista: readonly TurnoCerrado[], nuevo: TurnoCerrado): TurnoCerrado[] {
  return [nuevo, ...lista.filter((t) => t.turnoId !== nuevo.turnoId)].slice(0, MAXIMO_DE_CERRADOS)
}

/** Cuantos de cada resultado. */
export function contarCerrados(lista: readonly TurnoCerrado[]): { atendidos: number; noVinieron: number } {
  let atendidos = 0
  for (const t of lista) if (t.resultado === 'atendido') atendidos++
  return { atendidos, noVinieron: lista.length - atendidos }
}
