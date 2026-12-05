/**
 * SI UN PIN EQUIVOCADO SE PARECE AL DE UN MEDICO, para que el administrador
 * sepa a quien llamar cuando un navegador se bloquea (pedido del hospital,
 * oct. 2026).
 *
 * "Parecido" son los dos errores de dedo mas comunes: UNA cifra distinta, o
 * las mismas cifras con DOS VECINAS cambiadas de sitio. Nada mas: con dos
 * cifras distintas ya casi cualquier PIN se parece a alguno.
 *
 * ES UNA PISTA, NO UNA PRUEBA: alguien que adivina tambien puede caer cerca
 * de un PIN. Por eso solo se nombra al medico si el parecido es con UNO solo,
 * y fuera de esta regla nunca sale el PIN intentado, ni el del medico, ni
 * cuantas cifras acerto: solo el nombre.
 */
import { esPinDeDemostracion, esPinValido } from './forma-pin'

/** Un medico con su PIN, tal como lo compara el repositorio (nunca sale de el). */
export interface PinParaComparar {
  id: string
  nombre: string
  pin: string
}

function cifrasDistintas(intento: string, real: string): number[] {
  return [...intento].flatMap((cifra, i) => (cifra === real[i] ? [] : [i]))
}

function sonVecinasCambiadas(intento: string, real: string, [primera, segunda]: number[]): boolean {
  return segunda === primera + 1 && intento[primera] === real[segunda] && intento[segunda] === real[primera]
}

export function esPinParecido(intento: string, real: string): boolean {
  if (intento.length !== real.length) return false
  const distintas = cifrasDistintas(intento, real)
  if (distintas.length === 1) return true
  return distintas.length === 2 && sonVecinasCambiadas(intento, real, distintas)
}

/** El UNICO medico con un PIN parecido al intento; con ninguno o con varios, null. */
export function unicoConPinParecido<T extends PinParaComparar>(intento: string, candidatos: readonly T[]): T | null {
  const parecidos = candidatos.filter((candidato) => esPinParecido(intento, candidato.pin))
  return parecidos.length === 1 ? parecidos[0] : null
}

/** Lo unico que sale del repositorio: quien, nunca su PIN. */
export type MedicoParecido = Pick<PinParaComparar, 'id' | 'nombre'>

/**
 * Lo que responden los repositorios: solo con un intento que tenga la forma
 * de un PIN real. Uno de demostracion no se compara con los reales (ver
 * `esPinDeDemostracion`): cualquiera los conoce y no dicen nada de nadie.
 */
export function medicoParecidoEntre(intento: string, candidatos: readonly PinParaComparar[]): MedicoParecido | null {
  if (!esPinValido(intento) || esPinDeDemostracion(intento)) return null
  const hallado = unicoConPinParecido(intento, candidatos.filter((candidato) => !esPinDeDemostracion(candidato.pin)))
  return hallado ? { id: hallado.id, nombre: hallado.nombre } : null
}
