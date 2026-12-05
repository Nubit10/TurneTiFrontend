/**
 * Contrato SOLO de la simulacion de carga, aparte de `TurnoRepository` (ISP).
 *
 * La simulacion registra la llegada de citas que ya existen. Si su hora ya
 * paso, la llegada sale tardia y el paciente se va al final de la fila; si aun
 * no llega, llamarlo pide confirmacion. Para que la fila salga en orden se
 * corre la hora de cada cita elegida a "ahora", una detras de otra.
 *
 * MOVER LA HORA DE UNA CITA NUNCA SE HACE CON PACIENTES DE VERDAD: por eso solo
 * lo implementa el hospital de demostracion en memoria y el repositorio real
 * (PostgreSQL) no lo tiene.
 */
import type { TurnoRepository } from './repository'

export interface ReubicacionDeSimulacion {
  /** Deja las citas en ese orden, una detras de otra, justo despues de `desde` (ver `horaReubicada`). */
  reubicarCitasParaSimulacion(citaIds: readonly string[], desde: string): Promise<void>
}

export type RepositorioDeSimulacion = TurnoRepository & ReubicacionDeSimulacion

/**
 * Una decima de segundo entre cita y cita. Con un segundo, quien pulsaba
 * "Siguiente" apenas termino de preparar llamaba al primero ANTES de su hora:
 * pedia confirmacion y ese consultorio no arrancaba. Las llegadas en memoria
 * tardan mucho menos que esto, asi que todas siguen siendo puntuales.
 */
const MS_ENTRE_CITAS = 100

/**
 * La hora que le toca a la cita en la posicion `indice` (desde 0) de la simulacion.
 * La primera va un segundo despues de `desde`, no en `desde`: la llegada se
 * registra milisegundos despues y con la hora exacta ya saldria tardia.
 */
export function horaReubicada(desde: string, indice: number): string {
  return new Date(Date.parse(desde) + (indice + 1) * MS_ENTRE_CITAS).toISOString()
}

/** Si `repo` puede reubicar citas: el real no puede, y entonces la simulacion no corre. */
export function puedeReubicarCitas(repo: object): repo is RepositorioDeSimulacion {
  return 'reubicarCitasParaSimulacion' in repo && typeof repo.reubicarCitasParaSimulacion === 'function'
}
