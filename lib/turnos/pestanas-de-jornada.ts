/**
 * Las listas del administrador partidas en dos pestañas, mañana y tarde, como
 * la agenda de Citas. La pinta `components/ui/PestanasDeJornada`.
 *
 * QUIEN HACE EL DIA COMPLETO SALE EN LAS DOS y cuenta en las dos (decision del
 * hospital): en la tarde tambien esta en el hospital, y buscarlo solo en la
 * mañana obligaria a saber su jornada antes de encontrarlo.
 *
 * LOS INACTIVOS NO SE ESCONDEN: van al final de su pestaña. Esconderlos dejaba
 * sin camino para volver a activarlos; mezclados, tapaban a los que si atienden.
 */
import { coincideConJornada } from './orden-consultorios'
import type { RangosDeJornada } from './tiempo'
import type { Jornada } from './types'

export type JornadaDePestana = 'MANANA' | 'TARDE'

const ETIQUETA_DE_PESTANA: Record<JornadaDePestana, string> = {
  MANANA: 'Jornada de la mañana',
  TARDE: 'Jornada de la tarde',
}

/** Hora de Colombia desde la que la pantalla abre en la tarde: la una, el corte del servidor. */
const HORA_DE_LA_TARDE = 13

export interface RangoDePestana {
  jornada: JornadaDePestana
  etiqueta: string
  /** "HH:MM"; null si no se pudo leer la configuracion. */
  desde: string | null
  hasta: string | null
}

interface ComoRepartir<T> {
  jornadaDe: (elemento: T) => Jornada | null | undefined
  /** Sin el, todos cuentan como activos. */
  estaActivo?: (elemento: T) => boolean
}

/** Cada pestaña con los suyos, en el orden recibido y con los inactivos al final. */
export function repartirPorJornada<T>(elementos: readonly T[], como: ComoRepartir<T>): Record<JornadaDePestana, T[]> {
  const activosPrimero = conLosInactivosAlFinal(elementos, como.estaActivo)
  return porCadaJornada((jornada) => activosPrimero.filter((e) => coincideConJornada(como.jornadaDe(e), jornada)))
}

/** Lo de cada pestaña, armado con la misma receta para las dos. */
export function porCadaJornada<T>(armar: (jornada: JornadaDePestana) => T): Record<JornadaDePestana, T> {
  return { MANANA: armar('MANANA'), TARDE: armar('TARDE') }
}

/** En el orden recibido, con los inactivos al final. */
export function conLosInactivosAlFinal<T>(elementos: readonly T[], estaActivo?: (elemento: T) => boolean): T[] {
  if (!estaActivo) return [...elementos]
  return [...elementos.filter(estaActivo), ...elementos.filter((e) => !estaActivo(e))]
}

/**
 * Donde se ubica a un medico: manda lo que trabaja hoy. Sin agenda hoy (o sin
 * el dato del dia) se usa su jornada habitual, para que no desaparezca de las
 * dos pestañas a la vez.
 *
 * Con "Siempre dia completo" manda la ficha: esta en el hospital las dos
 * jornadas aunque hoy solo traiga citas de mañana, y sale en las dos pestañas.
 */
export function jornadaQueUbica(delDia: Jornada | null | undefined, habitual: Jornada, esFija = false): Jornada {
  if (esFija) return habitual
  return delDia ?? habitual
}

/** El titulo y el horario de cada pestaña, de la misma configuracion que usa la agenda. */
export function rangosDeLasJornadas(rangos: RangosDeJornada | null): RangoDePestana[] {
  return [
    { jornada: 'MANANA', etiqueta: ETIQUETA_DE_PESTANA.MANANA, desde: rangos?.jornadaMananaInicio ?? null, hasta: rangos?.jornadaMananaFin ?? null },
    { jornada: 'TARDE', etiqueta: ETIQUETA_DE_PESTANA.TARDE, desde: rangos?.jornadaTardeInicio ?? null, hasta: rangos?.jornadaTardeFin ?? null },
  ]
}

export function jornadaDeLaHora(hora: number): JornadaDePestana {
  return hora < HORA_DE_LA_TARDE ? 'MANANA' : 'TARDE'
}

/**
 * La jornada que se vive ahora en Colombia: con la que abre la pantalla. En el
 * mostrador se trabaja una jornada durante horas, y llegar con esa ya puesta
 * ahorra el primer clic del dia.
 */
export function jornadaDeAhora(ahora: Date = new Date()): JornadaDePestana {
  const hora = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Bogota' }).format(ahora)
  return jornadaDeLaHora(Number(hora))
}
