/**
 * Los escenarios de un toque de la simulacion (SPEC-62) y las opciones de cada
 * control. TypeScript puro. Pruebas en `tests/simulacion.test.mjs`.
 */
import type { Ritmo } from './motor'

export interface AjustesDeLaSimulacion extends Ritmo {
  consultorios: number
  ventanillas: number
}

/** «Cada cuántos segundos», para los llamados y para las llegadas. */
export const SEGUNDOS = [2, 5, 10, 15, 30] as const
export const A_LA_VEZ = [1, 2, 3, 5] as const

export type EscenarioId = 'tranquila' | 'normal' | 'pico'

export interface Escenario {
  id: EscenarioId
  titulo: string
  detalle: string
  ajustes: Omit<AjustesDeLaSimulacion, 'repetirAlQueNoLlega'>
}

export const ESCENARIOS: readonly Escenario[] = [
  {
    id: 'tranquila',
    titulo: 'Sala tranquila',
    detalle: '3 consultorios, un llamado cada 15 s',
    ajustes: { consultorios: 3, ventanillas: 1, segundosEntreLlamados: 15, llamadosALaVez: 1, segundosEntreLlegadas: 15 },
  },
  {
    id: 'normal',
    titulo: 'Día normal',
    detalle: '6 consultorios, un llamado cada 10 s',
    ajustes: { consultorios: 6, ventanillas: 1, segundosEntreLlamados: 10, llamadosALaVez: 1, segundosEntreLlegadas: 10 },
  },
  {
    id: 'pico',
    titulo: 'Hora pico',
    detalle: '12 consultorios, dos llamados cada 5 s',
    ajustes: { consultorios: 12, ventanillas: 2, segundosEntreLlamados: 5, llamadosALaVez: 2, segundosEntreLlegadas: 2 },
  },
]

export const AJUSTES_AL_ABRIR: AjustesDeLaSimulacion = { ...ESCENARIOS[1].ajustes, repetirAlQueNoLlega: false }

/** El escenario que se esta viendo; `null` si se movio algun control. */
export function escenarioDe(ajustes: AjustesDeLaSimulacion): EscenarioId | null {
  const igual = ESCENARIOS.find(({ ajustes: suyos }) => (Object.keys(suyos) as (keyof typeof suyos)[]).every((clave) => suyos[clave] === ajustes[clave]))
  return igual?.id ?? null
}
