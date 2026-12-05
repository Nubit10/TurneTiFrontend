/**
 * El ritmo del modo automatico de la simulacion de carga.
 *
 * Puro y sin React: lo usa el panel de pruebas y se prueba sin navegador.
 */

/** Lo que tarda, mas o menos, la voz del televisor en anunciar un llamado. */
export const SEGUNDOS_POR_LOCUCION = 4

/** La pausa mas corta entre oleadas con la que la pantalla y la voz alcanzan a cada llamado. */
export function pausaMinimaEntreOleadas(tamanoOleada: number): number {
  return tamanoOleada * SEGUNDOS_POR_LOCUCION
}

/** Si con esa pausa se amontonan los llamados en la pantalla y en la voz. */
export function pausaEsCorta(pausaSegundos: number, tamanoOleada: number): boolean {
  return pausaSegundos < pausaMinimaEntreOleadas(tamanoOleada)
}

export type FinDelAutomatico = 'detenido' | 'sin_progreso'

export interface VueltasDelAutomatico {
  /** Una vuelta por todos los doctores; devuelve a cuantos hizo avanzar. */
  unaVuelta: () => Promise<number>
  /** Si se pulso "Parar". */
  detenido: () => boolean
  pausar: () => Promise<void>
}

/**
 * Vuelta tras vuelta hasta que se pare o una vuelta no avance a nadie.
 * Cortar "sin progreso" evita el bucle sin fin: un doctor que no puede llamar
 * (sin pacientes, o con un error) no hace bajar su fila nunca.
 */
export async function correrAutomatico({ unaVuelta, detenido, pausar }: VueltasDelAutomatico): Promise<FinDelAutomatico> {
  while (!detenido()) {
    if ((await unaVuelta()) === 0) return 'sin_progreso'
    if (detenido()) break
    await pausar()
  }
  return 'detenido'
}

export interface OleadasDeUnaVuelta<T> {
  doctores: readonly T[]
  tamanoOleada: number
  /** Llama al siguiente de ese doctor; devuelve si avanzo. */
  llamar: (doctor: T) => Promise<boolean>
  pausar: () => Promise<void>
  detenido: () => boolean
}

/**
 * Una vuelta en oleadas. La primera sale DE INMEDIATO y la pausa va solo
 * entre oleadas: esperar antes de la primera parecia que el sistema se
 * saltaba al paciente 1. Devuelve a cuantos doctores hizo avanzar.
 */
export async function correrVuelta<T>({ doctores, tamanoOleada, llamar, pausar, detenido }: OleadasDeUnaVuelta<T>): Promise<number> {
  let avanzaron = 0
  for (let inicio = 0; inicio < doctores.length && !detenido(); inicio += tamanoOleada) {
    if (inicio > 0) await pausar()
    if (detenido()) break
    const desenlaces = await Promise.all(doctores.slice(inicio, inicio + tamanoOleada).map(llamar))
    avanzaron += desenlaces.filter(Boolean).length
  }
  return avanzaron
}
