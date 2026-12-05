/**
 * Que llamados ya dijo la VOZ en este televisor hoy: cada uno se dice UNA vez.
 *
 * La campana puede sonar de nuevo tras un corte (ver `mezclarFotoDePantalla`),
 * pero la voz no: decir un nombre que ya se dijo, o que se dijo hace un rato
 * durante un corte, hace levantarse a quien ya entro. Habla el llamado que
 * llega EN VIVO y el que, llegando por la foto o por el reenvio, es de hace
 * segundos (`MS_RECIENTE_PARA_HABLAR`) y nunca sono aqui; el resto se anota en
 * silencio. Repetir cambia la identidad (`vecesLlamado`), asi que si vuelve a
 * sonar.
 *
 * VISTO NO ES DICHO. El llamado que toca decir queda EN CURSO (solo en
 * memoria) y se anota como dicho SOLO cuando un motor confirma que sono
 * (`confirmarDicho`); si no sono se suelta (`soltar`) y puede intentarse de
 * nuevo. Antes se anotaba ANTES de hablar: si el audio no llegaba a tiempo,
 * el llamado no sonaba y ya no se reintentaba nunca.
 *
 * Se recuerda en el almacen del televisor para sobrevivir a la recarga, con
 * tope y solo del dia. Si el almacen falla se recuerda en memoria: anunciar es
 * lo urgente; recordarlo, lo comodo.
 *
 * El almacen lo comparten las pestañas del navegador (la Simulacion incrusta
 * la pantalla y ademas puede abrirla aparte): por eso se RELEE en cada
 * anotacion y se escribe la union, para que lo que dijo otra pestaña no se
 * repita aqui ni se pierda al guardar.
 */
import { z } from 'zod'
import { identidadDelLlamado } from './voz-del-llamado'
import type { CasillaPantalla } from './types'

export const MAX_ANUNCIADOS = 300

export interface AlmacenDeAnunciados {
  leer: () => string | null
  escribir: (valor: string) => void
}

/** De donde viene el llamado que llega a la pantalla. */
export type OrigenDelLlamado = 'en-vivo' | 'reenvio' | 'foto'

const guardadoSchema = z.object({ dia: z.string(), ids: z.array(z.string()) })

function leerGuardado(almacen: AlmacenDeAnunciados, dia: string): string[] {
  try {
    const leido = guardadoSchema.safeParse(JSON.parse(almacen.leer() ?? 'null'))
    return leido.success && leido.data.dia === dia ? leido.data.ids : []
  } catch {
    return []
  }
}

/** Lo guardado primero, luego lo que solo esta en memoria (si el almacen fallo). */
function unir(guardados: string[], enMemoria: string[]): string[] {
  const vistos = new Set(guardados)
  return [...guardados, ...enMemoria.filter((id) => !vistos.has(id))]
}

export class LlamadosAnunciados {
  private ids: string[] = []
  private dia = ''
  /** Lo que se esta intentando decir ahora mismo: nunca dos intentos del mismo llamado. */
  private readonly enCurso = new Set<string>()
  private readonly almacen: AlmacenDeAnunciados
  private readonly hoy: () => string

  constructor(almacen: AlmacenDeAnunciados, hoy: () => string) {
    this.almacen = almacen
    this.hoy = hoy
  }

  /** Anota la identidad; `true` si no se habia anunciado hoy. */
  anotarSiEsNuevo(identidad: string): boolean {
    const ids = this.delDia()
    if (ids.includes(identidad)) return false
    ids.push(identidad)
    if (ids.length > MAX_ANUNCIADOS) ids.splice(0, ids.length - MAX_ANUNCIADOS)
    this.guardar(ids)
    return true
  }

  yaSeDijo(identidad: string): boolean {
    return this.delDia().includes(identidad)
  }

  /** `true` si toca intentarlo (ni dicho ni ya en curso); queda en curso hasta confirmar o soltar. */
  reservar(identidad: string): boolean {
    if (this.enCurso.has(identidad) || this.yaSeDijo(identidad)) return false
    this.enCurso.add(identidad)
    return true
  }

  /** Un motor confirmo que sono: desde ahora no se repite, ni tras recargar. */
  confirmarDicho(identidad: string) {
    this.enCurso.delete(identidad)
    this.anotarSiEsNuevo(identidad)
  }

  /** No sono: otro aviso del mismo llamado puede volver a intentarlo. */
  soltar(identidad: string) {
    this.enCurso.delete(identidad)
  }

  /** Lo que no toca decir se da por dicho, salvo lo que se esta intentando ahora mismo. */
  darPorVisto(identidad: string) {
    if (!this.enCurso.has(identidad)) this.anotarSiEsNuevo(identidad)
  }

  private delDia(): string[] {
    const hoy = this.hoy()
    if (this.dia !== hoy) {
      this.dia = hoy
      this.ids = []
    }
    this.ids = unir(leerGuardado(this.almacen, hoy), this.ids)
    return this.ids
  }

  private guardar(ids: string[]) {
    try {
      this.almacen.escribir(JSON.stringify({ dia: this.dia, ids }))
    } catch {
      // Queda en memoria hasta la recarga; ver la cabecera.
    }
  }
}

/**
 * Hasta cuanto atras (hora del SERVIDOR) un llamado que llega por la foto o
 * por el reenvio aun se dice si nunca sono aqui: la carrera entre la foto y el
 * evento, o un corte de segundos. Lo mas viejo es historia y no se repite al
 * reconectar.
 */
export const MS_RECIENTE_PARA_HABLAR = 15_000

/** Un reloj del servidor apenas adelantado (NTP) no debe callar un llamado de ahora. */
const MS_TOLERANCIA_FUTURO = 5000

/** Si el llamado es de hace segundos segun la hora del servidor. */
export function esLlamadoDeHaceSegundos(casilla: Pick<CasillaPantalla, 'horaLlamado'>, ahoraMs: number): boolean {
  const antiguedad = ahoraMs - Date.parse(casilla.horaLlamado ?? '')
  return Number.isFinite(antiguedad) && antiguedad >= -MS_TOLERANCIA_FUTURO && antiguedad <= MS_RECIENTE_PARA_HABLAR
}

function tocaDecir(origen: OrigenDelLlamado, casilla: CasillaPantalla, ahoraMs: number): boolean {
  return origen === 'en-vivo' || esLlamadoDeHaceSegundos(casilla, ahoraMs)
}

/**
 * La identidad que la voz debe intentar decir (queda EN CURSO), o `null` si no
 * se dice: no toca (se da por visto), ya sono o ya se esta intentando.
 * `ahoraMs` es la hora del servidor; sin ella, la foto y el reenvio callan.
 */
export function identidadParaHablar(origen: OrigenDelLlamado, casilla: CasillaPantalla, anunciados: LlamadosAnunciados, ahoraMs = Number.NaN): string | null {
  const identidad = identidadDelLlamado(casilla)
  if (!tocaDecir(origen, casilla, ahoraMs)) {
    anunciados.darPorVisto(identidad)
    return null
  }
  return anunciados.reservar(identidad) ? identidad : null
}

/**
 * Que hace una pantalla con un llamado:
 *   - `callar`: otra pantalla de este navegador tiene la voz (`portavoz.ts`) y
 *     lo dice ella; esta no lo anota, porque si lo anotara la que habla lo
 *     daria por dicho. Tampoco suena la campana: sonaria dos veces;
 *   - `hablar`: llamado en vivo o de hace segundos, nunca dicho, con la voz
 *     encendida. Queda en curso: quien lo dice confirma o suelta;
 *   - `campana`: el resto (voz apagada, ya dicho o en curso, foto o reenvio viejos).
 */
export type DecisionDelLlamado = { tipo: 'hablar'; identidad: string } | { tipo: 'callar' } | { tipo: 'campana' }

export interface LlamadoQueLlega {
  origen: OrigenDelLlamado
  casilla: CasillaPantalla
  anunciados: LlamadosAnunciados
  hablaEstaPantalla: boolean
  vozActiva: boolean
  /** La hora del SERVIDOR: el reloj del televisor puede ir descuadrado minutos. */
  ahoraMs?: number
}

export function decidirElLlamado(llamado: LlamadoQueLlega): DecisionDelLlamado {
  if (!llamado.hablaEstaPantalla) return { tipo: 'callar' }
  if (!llamado.vozActiva) {
    llamado.anunciados.darPorVisto(identidadDelLlamado(llamado.casilla))
    return { tipo: 'campana' }
  }
  const identidad = identidadParaHablar(llamado.origen, llamado.casilla, llamado.anunciados, llamado.ahoraMs)
  return identidad ? { tipo: 'hablar', identidad } : { tipo: 'campana' }
}

/** Hasta cuanto atras se dice un llamado que quedo sin decir: el corte de la cola de voz. */
export const MS_PENDIENTE_RECIENTE = 45_000

export interface PendienteDeDecir {
  casilla: CasillaPantalla
  identidad: string
}

const msDesdeElLlamado = (casilla: CasillaPantalla, ahora: number) => ahora - Date.parse(casilla.horaLlamado ?? '')

function esReciente(casilla: CasillaPantalla, ahora: number): boolean {
  const ms = msDesdeElLlamado(casilla, ahora)
  return Number.isFinite(ms) && ms <= MS_PENDIENTE_RECIENTE
}

/**
 * Los llamados que ESTA pantalla recibio EN VIVO y callo porque no tenia la
 * voz (otra pestaña la tenia, o el audio seguia bloqueado). Al tomar la voz se
 * dicen los que siguen en pantalla, son recientes y nadie dijo (ni esta
 * pestaña ni otra), del mas viejo al mas nuevo.
 *
 * Vive solo en memoria y nunca se llena con la foto ni con el reenvio: tras
 * recargar o reconectar no queda nada pendiente aqui; lo de hace segundos lo
 * cubre `MS_RECIENTE_PARA_HABLAR`.
 */
export class LlamadosSinDecir {
  private readonly callados = new Map<string, CasillaPantalla>()

  apuntarCallado(origen: OrigenDelLlamado, casilla: CasillaPantalla) {
    if (origen === 'en-vivo') this.callados.set(identidadDelLlamado(casilla), casilla)
  }

  /** Los que toca decir ahora; quedan en curso (ver `reservar`) y la lista se vacia. */
  tomar(entrada: { casillas: CasillaPantalla[]; anunciados: LlamadosAnunciados; ahora: number }): PendienteDeDecir[] {
    const enPantalla = new Set(entrada.casillas.map(identidadDelLlamado))
    const candidatos = [...this.callados].filter(([identidad, casilla]) => enPantalla.has(identidad) && esReciente(casilla, entrada.ahora))
    this.callados.clear()
    return candidatos
      .sort(([, a], [, b]) => msDesdeElLlamado(b, entrada.ahora) - msDesdeElLlamado(a, entrada.ahora))
      .map(([identidad, casilla]) => ({ casilla, identidad }))
      .filter((pendiente) => entrada.anunciados.reservar(pendiente.identidad))
  }
}
