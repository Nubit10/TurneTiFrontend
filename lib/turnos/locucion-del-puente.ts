/**
 * Una locucion con la voz de Android (el puente `window.TurnosTTS` del APK).
 *
 * `hablar` devuelve el id de la locucion aceptada, o '' si el motor no esta
 * listo o `speak` dio ERROR: entonces la locucion falla y la cadena
 * (`cadena-de-voz.ts`) pasa al siguiente motor en vez de quedarse muda.
 * Un APK viejo no devuelve nada (`undefined`): se toma como que hablo, pero
 * sin id no hay forma de saber de quien es un aviso de fin, asi que se espera
 * el tope completo. La cola va algo mas lenta; a cambio nunca suenan dos voces.
 *
 * La app avisa el final con `window.__turnosTtsFin(id)`, y un fallo posterior
 * con `id + MARCA_DE_ERROR`. Solo cuenta el aviso de la locucion actual: un
 * `onDone` atrasado de una anterior no la corta.
 *
 * Pura: la espera se inyecta (`Programador`).
 */
import type { Programador } from '@/lib/programador'

export class LocucionRechazada extends Error {
  constructor() {
    super('La voz del televisor no pudo decir la locucion.')
    this.name = 'LocucionRechazada'
  }
}

/** Debe coincidir con `SUFIJO_ERROR` de `VozDelTelevisor.kt`. */
export const MARCA_DE_ERROR = '#error'

/** id (APK actual), '' o false (no hablo), true o void (APK anterior, sin id). */
export type RespuestaDelPuente = string | boolean | void
export type HablarDelPuente = (texto: string, velocidad: number, volumen: number) => RespuestaDelPuente

type Desenlace = 'terminada' | 'fallida'

interface EnCurso {
  id: string | null
  soltar: (desenlace: Desenlace) => void
}

/** Solo hay una locucion de Android a la vez (`QUEUE_FLUSH`). */
export class FinDeLocucion {
  private actual: EnCurso | null = null
  private programar: Programador

  constructor(programar: Programador) {
    this.programar = programar
  }

  /** Se cumple con el aviso de la app para `id`, o al llegar el tope. Sin id, solo el tope. */
  esperar(id: string | null, msTope: number): Promise<Desenlace> {
    this.cortar()
    return new Promise((resolver) => {
      const cancelarTope = this.programar(() => this.soltar('terminada'), msTope)
      this.actual = { id, soltar: (desenlace) => (cancelarTope(), resolver(desenlace)) }
    })
  }

  avisar(idAvisado: string) {
    const id = this.actual?.id
    if (!id) return
    if (idAvisado === id) this.soltar('terminada')
    else if (idAvisado === `${id}${MARCA_DE_ERROR}`) this.soltar('fallida')
  }

  /** Se callo todo: la locucion en curso ya no suena. */
  cortar() {
    this.soltar('terminada')
  }

  private soltar(desenlace: Desenlace) {
    const actual = this.actual
    this.actual = null
    actual?.soltar(desenlace)
  }
}

export interface LocucionDelPuente {
  hablar: HablarDelPuente
  pedido: { texto: string; velocidad: number; volumen: number }
  fin: FinDeLocucion
  msTope: number
}

function intentarHablar(hablar: HablarDelPuente, pedido: LocucionDelPuente['pedido']): RespuestaDelPuente {
  try {
    return hablar(pedido.texto, pedido.velocidad, pedido.volumen)
  } catch {
    return false
  }
}

const noHablo = (respuesta: RespuestaDelPuente) => respuesta === '' || respuesta === false

/**
 * El aviso de fin llega por `evaluateJavascript`, en una vuelta posterior del
 * hilo de la pagina: no puede adelantarse a que `hablar` devuelva.
 */
export async function hablarConElPuente({ hablar, pedido, fin, msTope }: LocucionDelPuente): Promise<void> {
  const respuesta = intentarHablar(hablar, pedido)
  if (noHablo(respuesta)) throw new LocucionRechazada()
  const id = typeof respuesta === 'string' ? respuesta : null
  if ((await fin.esperar(id, msTope)) === 'fallida') throw new LocucionRechazada()
}
