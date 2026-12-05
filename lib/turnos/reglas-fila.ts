/**
 * El puesto de un paciente en la fila de su doctor (decision del hospital).
 *
 * Se calcula UNA vez, al registrar la llegada, y se guarda (`claveFila`):
 *
 *   - Llego a tiempo (admision <= hora de la cita, SIN tolerancia): entra en el
 *     orden de su cita. El de las 7:10 que llego a las 6:40 no le gana al de
 *     las 7:00 que llego a las 6:50.
 *   - Llego tarde: perdio su cita. Va detras de TODOS los que llegaron a
 *     tiempo, tambien de los que se admitan a tiempo DESPUES de el; eso lo
 *     pone `ordenAtencion` (ver `perdioSuCita`). Entre tardios, por orden de
 *     admision: su clave es un milisegundo despues del ultimo tardio que
 *     espera (o de su propia llegada, si es mas tarde), y nunca desplaza a
 *     otro tardio ya admitido.
 *
 * El sistema NUNCA rechaza una llegada por tardia: eso lo decide admisiones.
 *
 * Puro, sin base de datos: lo aplican las dos implementaciones del repositorio,
 * cada una bajo el candado del doctor para que dos admisiones simultaneas no
 * saquen la misma clave.
 */
import { claveEfectiva, perdioSuCita } from './estadisticas'
import type { Turno } from './types'

/** Si la admision fue despues de la hora de la cita. */
export function llegoTarde(horaCita: string, horaAdmision: string): boolean {
  return Date.parse(horaAdmision) > Date.parse(horaCita)
}

interface Llegada {
  /** Hora de la cita; null en los turnos sin cita (ventanilla). */
  horaCita: string | null | undefined
  horaAdmision: string
  /** Los turnos EN_ESPERA de hoy de ese doctor. */
  enEspera: ReadonlyArray<Pick<Turno, 'fechaGeneracion' | 'claveFila' | 'horaCita'>>
}

/** La clave de fila del turno que nace con esta llegada (null sin cita). */
export function claveFilaDeLlegada({ horaCita, horaAdmision, enEspera }: Llegada): string | null {
  if (!horaCita) return null
  if (!llegoTarde(horaCita, horaAdmision)) return horaCita
  return detrasDeLosTardios(horaAdmision, enEspera)
}

function detrasDeLosTardios(horaAdmision: string, enEspera: Llegada['enEspera']): string {
  const tardios = enEspera.filter(perdioSuCita).map(claveEfectiva)
  return new Date(Math.max(Date.parse(horaAdmision), ...tardios) + 1).toISOString()
}
