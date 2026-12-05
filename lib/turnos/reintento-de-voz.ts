/**
 * CADA LLAMADO TIENE QUE SONAR. Si la cadena de motores (`cadena-de-voz.ts`)
 * no logra que suene, se reintenta unas pocas veces, con esperas cortas,
 * mientras el llamado siga en pantalla. El reintento casi siempre lo gana el
 * audio del servidor: Piper termino el audio aunque llegara tarde y lo guardo
 * en su cache, asi que el segundo pedido es inmediato.
 *
 * El llamado queda DICHO solo cuando un motor confirma que sono; si nunca
 * sono, se suelta (ver `LlamadosAnunciados`). Nunca se dice dos veces: antes de
 * cada intento se mira que nadie lo haya dicho entretanto.
 *
 * Pura: los motores, la espera y la vigencia se inyectan.
 */
import type { Programador } from '@/lib/programador'
import { MS_CORTE_SERVIDOR, motoresEnOrden, type NombreMotor } from './cadena-de-voz'
import type { LlamadosAnunciados } from './llamados-anunciados'

/** Espera antes de cada reintento: tres intentos en unos 15 s contando la descarga. */
const MS_ESPERAS_ENTRE_INTENTOS = [1500, 3000] as const
export const MAX_INTENTOS_DE_VOZ = MS_ESPERAS_ENTRE_INTENTOS.length + 1

/**
 * Lo que tarda, como mucho, `audio.play()` en arrancar (ver `motores-de-voz.ts`).
 * Era 5 s: el audio ya esta descargado (es un Blob local), asi que si `play()`
 * no arranca a tiempo es el WebView que se trabo, y esperar mas solo retrasa
 * la voz de Android que lo rescata. 3 s es el punto medio entre 5 y 2 hasta
 * medir en los TV cuanto tarda de verdad: con 2 un TV lento podia caer al
 * respaldo con un audio sano.
 */
export const MS_TOPE_ARRANQUE_AUDIO = 3000
/** Holgura del vigilante de la cola sobre la suma de topes de los motores. */
const MS_MARGEN_VIGILANTE = 5000

/**
 * La campana de respaldo solo en el ULTIMO intento: si sonara en el primero,
 * el llamado quedaria "dicho" sin que nadie dijera el nombre.
 */
export function motoresDelIntento(intento: number, estado: { campanaYaSono: boolean; sonidoDeAviso: boolean }): NombreMotor[] {
  const esElUltimo = intento >= MAX_INTENTOS_DE_VOZ - 1
  return motoresEnOrden(esElUltimo ? estado : { ...estado, sonidoDeAviso: false })
}

/**
 * Lo maximo que puede tardar una locucion con todos sus intentos: el tope del
 * vigilante de la cola (`ColaDeVoz`). `msLimiteDeReproduccion` es el tope que
 * cada motor ya se pone al reproducir.
 */
export function msTopeDeLaLocucion(msLimiteDeReproduccion: number): number {
  const porIntento = MS_CORTE_SERVIDOR + MS_TOPE_ARRANQUE_AUDIO + msLimiteDeReproduccion
  const esperas = MS_ESPERAS_ENTRE_INTENTOS.reduce((total, ms) => total + ms, 0)
  return MAX_INTENTOS_DE_VOZ * porIntento + esperas + MS_MARGEN_VIGILANTE
}

export interface LlamadoPorDecir {
  identidad: string
  anunciados: Pick<LlamadosAnunciados, 'yaSeDijo' | 'confirmarDicho' | 'soltar'>
  /** Un intento con la cadena de motores; el numero empieza en 0. */
  intentar: (intento: number) => Promise<NombreMotor | null>
  /** Sigue en pantalla y la cola no lo abandono. */
  sigueVigente: () => boolean
  programar: Programador
}

const esperar = (programar: Programador, ms: number) => new Promise<void>((resolver) => programar(resolver, ms))

const puedeIntentar = (llamado: LlamadoPorDecir) => llamado.sigueVigente() && !llamado.anunciados.yaSeDijo(llamado.identidad)

async function intentarConEsperas(llamado: LlamadoPorDecir): Promise<NombreMotor | null> {
  for (let intento = 0; intento < MAX_INTENTOS_DE_VOZ; intento++) {
    if (intento > 0) await esperar(llamado.programar, MS_ESPERAS_ENTRE_INTENTOS[intento - 1])
    if (!puedeIntentar(llamado)) return null
    const motor = await llamado.intentar(intento)
    if (motor) return motor
  }
  return null
}

/**
 * Dice el llamado reintentando hasta que suene, y lo deja anotado como dicho
 * si sono. Devuelve el motor que sono, o `null` si ninguno (queda suelto).
 */
export async function dejarDicho(llamado: LlamadoPorDecir): Promise<NombreMotor | null> {
  try {
    const motor = await intentarConEsperas(llamado)
    if (motor) llamado.anunciados.confirmarDicho(llamado.identidad)
    return motor
  } finally {
    llamado.anunciados.soltar(llamado.identidad)
  }
}
