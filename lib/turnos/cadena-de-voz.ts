/**
 * La CADENA DE MOTORES de la voz en el televisor, en orden de preferencia:
 *
 *   1. El audio del servidor (Piper): la misma voz en todas las salas.
 *   2. La voz de Android (`window.TurnosTTS`, la app del televisor).
 *   3. La voz del navegador (`speechSynthesis`), SOLO con una voz en español
 *      (ver `voz-del-navegador.ts`): nunca se lee un nombre con voz inglesa.
 *   4. La campana, SOLO con el sonido de aviso encendido y si no sono ya antes.
 *
 * NUNCA DOS VOCES. Cada motor primero PREPARA (descarga, busca voz) y luego
 * reproduce. La preparacion del servidor tiene corte: si no llega a tiempo se
 * aborta y se pasa al siguiente, y si su audio llega despues ya nadie lo
 * reproduce, porque la cadena solo reproduce lo que preparo a tiempo.
 *
 * LO QUE YA SONO, SE DIO POR DICHO. Si la reproduccion falla DESPUES de
 * empezar a sonar (el audio se corta a la mitad), no se pasa al respaldo: la
 * sala ya oyo el llamado y repetirlo con otra voz confunde mas que un corte.
 * Solo un fallo antes de sonar (autoplay bloqueado, audio roto) pasa al
 * siguiente motor.
 *
 * Pura: los motores y la espera se inyectan.
 */
import type { Programador } from '@/lib/programador'

/**
 * Lo que se espera el audio del servidor antes de pasar al respaldo. Piper
 * hace 3 s de audio en ~1 s y corre de a 2 procesos (`lib/voz/piper.ts`):
 * con varios consultorios llamando a la vez, el ultimo de la fila tarda
 * varios segundos. Esperar un poco mas sale mejor que oir otra voz.
 *
 * Subio de 4 s a 9 s: con el modelo "high" una frase en frio pasaba de 4 s,
 * el televisor abandonaba y, sin voz en español propia, no sonaba nada. Queda
 * por debajo del plazo de Piper vivo (10 s, `lib/voz/piper.ts`): si aun asi
 * no llega, el reintento (`reintento-de-voz.ts`) lo encuentra en la cache.
 */
export const MS_CORTE_SERVIDOR = 9000

export type NombreMotor = 'servidor' | 'android' | 'navegador' | 'campana'

/**
 * Reproduce lo preparado; se cumple al terminar de sonar. Llama
 * `avisarQueSono` en cuanto empieza a oirse: desde ahi, un fallo ya no pasa
 * al respaldo.
 */
export type Reproduccion = (avisarQueSono: () => void) => Promise<void>

export interface MotorDeVozDelTelevisor<P> {
  nombre: NombreMotor
  /** Sin corte, la preparacion se espera lo que tarde (los motores locales son inmediatos). */
  corteMs?: number
  /** `null` si este motor no puede hablar ahora (503, sin voz, sin app). */
  preparar: (pedido: P, senal: AbortSignal) => Promise<Reproduccion | null>
}

/**
 * Cuanto dura, mas o menos, decir un texto. Para los motores que no avisan al
 * terminar (la voz de Android): la cola no puede soltar la siguiente encima.
 * Unos 75 ms por letra a velocidad 1, mas un margen de arranque.
 */
export function msEstimadosDeLocucion(texto: string, velocidad: number): number {
  return Math.round(600 + (texto.length * 75) / Math.max(velocidad, 0.1))
}

/** La campana de respaldo solo si el sonido de aviso esta encendido y aun no sono. */
export function motoresEnOrden(estado: { campanaYaSono: boolean; sonidoDeAviso: boolean }): NombreMotor[] {
  const voces: NombreMotor[] = ['servidor', 'android', 'navegador']
  return estado.sonidoDeAviso && !estado.campanaYaSono ? [...voces, 'campana'] : voces
}

const AGOTADO = Symbol('agotado')

function conCorte<T>(promesa: Promise<T>, corteMs: number | undefined, programar: Programador) {
  if (corteMs === undefined) return { resultado: promesa, cancelar: () => {} }
  let cancelar = () => {}
  const corte = new Promise<typeof AGOTADO>((resolver) => {
    cancelar = programar(() => resolver(AGOTADO), corteMs)
  })
  return { resultado: Promise.race([promesa, corte]), cancelar }
}

async function prepararATiempo<P>(motor: MotorDeVozDelTelevisor<P>, pedido: P, programar: Programador) {
  const control = new AbortController()
  const { resultado, cancelar } = conCorte(motor.preparar(pedido, control.signal), motor.corteMs, programar)
  try {
    const preparado = await resultado
    if (preparado !== AGOTADO) return preparado
    control.abort()
    return null
  } catch {
    return null
  } finally {
    cancelar()
  }
}

/** `true` si el llamado se oyo, aunque se haya cortado despues de empezar. */
async function reproducirSinRomper(reproduccion: Reproduccion): Promise<boolean> {
  let sono = false
  try {
    await reproduccion(() => (sono = true))
    return true
  } catch {
    return sono
  }
}

/** Habla con el primer motor que pueda; devuelve cual, o `null` si ninguno. */
export async function hablarConLaCadena<P>(
  motores: MotorDeVozDelTelevisor<P>[],
  pedido: P,
  programar: Programador,
): Promise<NombreMotor | null> {
  for (const motor of motores) {
    const reproduccion = await prepararATiempo(motor, pedido, programar)
    if (reproduccion && (await reproducirSinRomper(reproduccion))) return motor.nombre
  }
  return null
}
