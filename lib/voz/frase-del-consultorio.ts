/**
 * Como se dice el consultorio en el anuncio (SPEC-59). Manda lo del consultorio,
 * luego la frase de su servicio y, si no hay, la general. Una frase se edita en
 * dos partes, antes y despues del numero, para no escribir el `{number}` del
 * Backend a mano.
 *
 * El texto que se oye lo arma el Backend (SPEC-26); `lugarDicho` y `ejemploEn`
 * solo muestran los que su vista previa no trae.
 *
 * TypeScript puro. Pruebas en `tests/frase-del-consultorio.test.mjs`.
 */
import { FRASE_DE_PARTIDA, type AjustesDeVoz } from './backend'

const HUECO = '{number}'

/** Las que se eligen de un toque; otra se escribe. */
export const FRASES_HECHAS = [FRASE_DE_PARTIDA, `consultorio ${HUECO}`, `puerta número ${HUECO}`] as const

/** Un servicio o un consultorio con el que probar el anuncio. */
export interface LugarDelAnuncio {
  de: 'servicio' | 'consultorio'
  id: string
}

export const esElMismoLugar = (a: LugarDelAnuncio | null, b: LugarDelAnuncio | null) => a?.de === b?.de && a?.id === b?.id

// --- La frase, en dos partes ---------------------------------------------------------------

export interface PartesDeLaFrase {
  antes: string
  /** Si dice el numero del consultorio. */
  conNumero: boolean
  despues: string
}

export function partirFrase(frase: string): PartesDeLaFrase {
  const corte = frase.indexOf(HUECO)
  if (corte < 0) return { antes: frase.trim(), conNumero: false, despues: '' }
  return { antes: frase.slice(0, corte).trim(), conNumero: true, despues: frase.slice(corte + HUECO.length).trim() }
}

export function unirFrase({ antes, conNumero, despues }: PartesDeLaFrase): string {
  const cola = despues.trim()
  const inicio = [antes.trim(), conNumero ? HUECO : ''].filter(Boolean).join(' ')
  return /^[,.;:]/.test(cola) ? inicio + cola : [inicio, cola].filter(Boolean).join(' ')
}

/** La frase con un numero de ejemplo: "consultorio número 3". */
export const conElNumero = (frase: string, numero: string | number) => frase.replaceAll(HUECO, String(numero))

// --- Que se dice en cada lugar ---------------------------------------------------------------

type Frases = Pick<AjustesDeVoz, 'fraseDelConsultorio' | 'frasePorServicio' | 'consultorioDicho'>

export interface ConsultorioDelAnuncio {
  id: string
  /** Su nombre, para cuando no tiene numero. */
  nombre: string
  numero: number | null
  /** El "Nombre en la pantalla": se dice en vez del numero. */
  nombreEnPantalla: string | null
  servicioId: string | null
}

export const fraseGeneral = (frases: Frases) => frases.fraseDelConsultorio.trim() || FRASE_DE_PARTIDA

/** La del servicio o, si no tiene, la general. */
export const fraseDelServicio = (frases: Frases, servicioId: string | null) => (servicioId ? frases.frasePorServicio[servicioId]?.trim() : '') || fraseGeneral(frases)

/** "consultorio número 1", "sala rosa"... lo que se dice de ese consultorio. */
export function lugarDicho(frases: Frases, consultorio: ConsultorioDelAnuncio): string {
  const propio = frases.consultorioDicho[consultorio.id]?.trim()
  const frase = fraseDelServicio(frases, consultorio.servicioId)
  if (propio) return /^\d+$/.test(propio) ? conElNumero(frase, propio) : propio
  if (consultorio.nombreEnPantalla) return consultorio.nombreEnPantalla
  return consultorio.numero === null ? consultorio.nombre : conElNumero(frase, consultorio.numero)
}

/** El anuncio de ejemplo, que usa la frase general, dicho en otro lugar. */
export function ejemploEn(ejemplo: string, frases: Frases, lugar: string): string {
  const general = fraseGeneral(frases)
    .split(HUECO)
    .map((trozo) => trozo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\d+')
  return ejemplo.replace(new RegExp(general, 'i'), () => lugar)
}

/** Que palabras del anuncio son de ese dato: `[0, 0]` si no se puede saber (una frase con comas). */
export function palabrasDelDato(anuncio: string, cuantosDatos: number, indice: number): [desde: number, hasta: number] {
  const trozos = anuncio.split(', ')
  if (trozos.length !== cuantosDatos || indice < 0 || indice >= cuantosDatos) return [0, 0]
  const palabras = (texto: string) => texto.split(' ').length
  const desde = trozos.slice(0, indice).reduce((suma, trozo) => suma + palabras(trozo), 0)
  return [desde, desde + palabras(trozos[indice])]
}
