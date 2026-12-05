/**
 * El PORTAVOZ: de todas las pantallas abiertas en ESTE navegador, solo una
 * habla. La Simulacion incrusta la pantalla y ademas puede abrirla aparte; si
 * las dos hablan, la sala oye cada llamado dos veces.
 *
 *   1. Con cerrojos del navegador (`navigator.locks`): habla la que tiene el
 *      cerrojo; las demas esperan en fila y, si la que habla se cierra, la
 *      siguiente lo recibe sola.
 *   2. Sin cerrojos, con canal de difusion (`BroadcastChannel`): la que habla
 *      late cada `MS_LATIDO`; si nadie late en `MS_SIN_PORTAVOZ`, otra toma la
 *      voz. Si dos la toman a la vez, cede la de identificador mayor.
 *
 * Con cerrojos, una pantalla principal recien abierta se queda la voz (la
 * que se acaba de abrir es la que se esta mirando); la anterior calla y
 * vuelve a la fila.
 *   3. Sin ninguno de los dos (navegador muy viejo): habla, como antes.
 *
 * LA PRINCIPAL GANA A LA INCRUSTADA. La pantalla dentro de la Simulacion
 * (iframe) calla mientras la pantalla esta abierta aparte, y recupera la voz
 * al cerrarse esa. Con cerrojos, la principal se lo quita (`steal`) y la
 * incrustada vuelve a la fila; con canal, el identificador de la principal
 * ordena antes.
 *
 * Pura: el cerrojo, el canal y el reloj se inyectan.
 */
import type { Programador } from '@/lib/programador'

export const NOMBRE_DEL_CERROJO = 'turnos-voz'
export const MS_LATIDO = 1000
export const MS_SIN_PORTAVOZ = 2500

export interface Portavoz {
  esQuienHabla: () => boolean
  /** Al cerrar la pantalla: deja la voz para otra. */
  soltar: () => void
}

/** `steal` y `signal` no van juntos (asi lo exige `navigator.locks`). */
export type OpcionesDelCerrojo = { signal: AbortSignal } | { steal: true }

export interface CerrojosDelNavegador {
  request: (nombre: string, opciones: OpcionesDelCerrojo, retener: () => Promise<void>) => Promise<unknown>
}

export type AvisoDelPortavoz = { tipo: 'latido' | 'adios'; id: string }

export interface CanalDelPortavoz {
  publicar: (aviso: AvisoDelPortavoz) => void
  alRecibir: (oyente: (aviso: AvisoDelPortavoz) => void) => void
  cerrar: () => void
}

export interface EntornoDelPortavoz {
  id: string
  ahora: () => number
  programar: Programador
  cerrojos?: CerrojosDelNavegador
  canal?: CanalDelPortavoz
  /** Dentro de un iframe (la Simulacion): cede la voz a una pantalla principal. */
  esIncrustada?: boolean
  /** Esta pantalla acaba de tomar la voz: dice lo que quedo sin decir. */
  alTomarLaVoz?: () => void
}

const SIEMPRE_HABLA: Portavoz = { esQuienHabla: () => true, soltar: () => {} }

type EstadoDelCerrojo = { hablo: boolean; soltado: boolean; liberar: () => void; control: AbortController; alTomarLaVoz: () => void }

function portavozPorCerrojo(cerrojos: CerrojosDelNavegador, robar: boolean, alTomarLaVoz: () => void): Portavoz {
  const estado: EstadoDelCerrojo = { hablo: false, soltado: false, liberar: () => {}, control: new AbortController(), alTomarLaVoz }
  pedirCerrojo(cerrojos, estado, robar)
  const soltar = () => {
    Object.assign(estado, { hablo: false, soltado: true })
    estado.control.abort()
    estado.liberar()
  }
  return { esQuienHabla: () => estado.hablo, soltar }
}

/**
 * Retiene el cerrojo hasta soltar. Si otra pantalla se lo quita, o se
 * suelta mientras espera, el pedido rechaza: la que sigue abierta vuelve a
 * la fila para recibirlo cuando la otra se cierre.
 */
function pedirCerrojo(cerrojos: CerrojosDelNavegador, estado: EstadoDelCerrojo, robar: boolean) {
  const retener = () => {
    if (estado.soltado) return Promise.resolve()
    estado.hablo = true
    const retenido = new Promise<void>((resolver) => (estado.liberar = resolver))
    estado.alTomarLaVoz()
    return retenido
  }
  const opciones: OpcionesDelCerrojo = robar ? { steal: true } : { signal: estado.control.signal }
  cerrojos.request(NOMBRE_DEL_CERROJO, opciones, retener).catch(() => {
    estado.hablo = false
    if (!estado.soltado) pedirCerrojo(cerrojos, estado, false)
  })
}

/** Con canal manda el identificador menor: el de la principal empieza por 0. */
const idConRango = (entorno: EntornoDelPortavoz) => `${entorno.esIncrustada ? 1 : 0}-${entorno.id}`

function portavozPorCanal(canal: CanalDelPortavoz, entornoBase: EntornoDelPortavoz): Portavoz {
  const entorno = { ...entornoBase, id: idConRango(entornoBase) }
  const estado = { hablo: false, ultimoLatidoAjeno: entorno.ahora(), cancelar: () => {} }
  canal.alRecibir((aviso) => oirAviso(estado, aviso, entorno))
  const latir = () => {
    decidirSiHablo(estado, entorno)
    if (estado.hablo) canal.publicar({ tipo: 'latido', id: entorno.id })
    estado.cancelar = entorno.programar(latir, MS_LATIDO)
  }
  estado.cancelar = entorno.programar(latir, MS_LATIDO)
  return { esQuienHabla: () => estado.hablo, soltar: () => despedirse(estado, canal, entorno.id) }
}

type EstadoDelCanal = { hablo: boolean; ultimoLatidoAjeno: number; cancelar: () => void }

function oirAviso(estado: EstadoDelCanal, aviso: AvisoDelPortavoz, entorno: EntornoDelPortavoz) {
  if (aviso.id === entorno.id) return
  if (aviso.tipo === 'adios') return void (estado.ultimoLatidoAjeno = Number.NEGATIVE_INFINITY)
  // Quien late con identificador mayor no manda aqui: se ignora, y al
  // vencer la espera esta pantalla toma la voz y la otra cede al oirla.
  if (aviso.id > entorno.id) return
  estado.hablo = false
  estado.ultimoLatidoAjeno = entorno.ahora()
}

function decidirSiHablo(estado: EstadoDelCanal, entorno: EntornoDelPortavoz) {
  if (estado.hablo || entorno.ahora() - estado.ultimoLatidoAjeno < MS_SIN_PORTAVOZ) return
  estado.hablo = true
  entorno.alTomarLaVoz?.()
}

function despedirse(estado: EstadoDelCanal, canal: CanalDelPortavoz, id: string) {
  estado.cancelar()
  if (estado.hablo) canal.publicar({ tipo: 'adios', id })
  estado.hablo = false
  canal.cerrar()
}

export interface PortavozSegunElSonido extends Portavoz {
  /** Si esta pantalla puede sonar ahora (audio permitido, sin mudo, audio del hospital encendido). */
  permitir: (puedeSonar: boolean) => void
}

/**
 * Solo pide la voz la pantalla que PUEDE sonar. Una pantalla abierta aparte
 * sin el gesto que desbloquea el audio, o en mudo, le quitaba la voz a la que
 * si sonaba y la sala quedaba muda. Al no poder sonar, la suelta para otra.
 */
export function portavozSegunElSonido(crear: () => Portavoz): PortavozSegunElSonido {
  let actual: Portavoz | null = null
  const permitir = (puedeSonar: boolean) => {
    if (puedeSonar && !actual) actual = crear()
    if (puedeSonar || !actual) return
    actual.soltar()
    actual = null
  }
  return { permitir, esQuienHabla: () => actual?.esQuienHabla() ?? false, soltar: () => permitir(false) }
}

export function elegirPortavoz(entorno: EntornoDelPortavoz): Portavoz {
  if (entorno.cerrojos) return portavozPorCerrojo(entorno.cerrojos, !entorno.esIncrustada, entorno.alTomarLaVoz ?? (() => {}))
  if (entorno.canal) return portavozPorCanal(entorno.canal, entorno)
  return SIEMPRE_HABLA
}
