'use client'

/**
 * Los motores de voz REALES del televisor, detras del contrato de
 * `lib/turnos/cadena-de-voz.ts`. La decision de cual usa y cuando se abandona
 * vive alli; aqui solo se habla con el navegador.
 */
import { MS_CAMPANA, sonarCampana } from '@/lib/turnos/anuncio'
import {
  MS_CORTE_SERVIDOR,
  msEstimadosDeLocucion,
  type MotorDeVozDelTelevisor,
  type NombreMotor,
  type Reproduccion,
} from '@/lib/turnos/cadena-de-voz'
import { FinDeLocucion, hablarConElPuente, type HablarDelPuente } from '@/lib/turnos/locucion-del-puente'
import { programadorReal } from '@/lib/programador'
import { vozParaHablar } from '@/lib/turnos/voz-del-navegador'
import { debeSonarAviso, type GeneroVoz } from '@/lib/turnos/voz-del-llamado'
import { MS_TOPE_ARRANQUE_AUDIO } from '@/lib/turnos/reintento-de-voz'

/** Lo que se dice: el servidor lo busca por identidad; los motores locales leen el texto. */
export interface PedidoDeVoz {
  identidad: string
  /**
   * De donde se baja el audio del servidor (SPEC-28): `/api/screens/voice/:id`
   * en `/tv`, `/api/tickets/board/voice/:id` en `/pantalla`. `null`: el
   * llamado no trae `voice.id` del servidor y solo hablan los motores locales.
   */
  rutaAudio: string | null
  texto: string
  velocidad: number
  volumen: number
  volumenCampana: number
  /** El interruptor "Sonido de aviso" de Ajustes: sin el, la campana de respaldo no suena. */
  sonidoDeAviso: boolean
  /** El de Ajustes: el servidor lo lee de su registro; la voz del navegador, de aqui. */
  genero: GeneroVoz
  /**
   * Con que se pide el audio al servidor: la sesion del televisor de
   * demostracion, que no tiene cookie (ver `rutasDelTelevisor`). Vacio en un
   * televisor real o en la pantalla con sesion de funcionario.
   */
  cabeceras: Record<string, string>
}

/**
 * El puente de la app Android del televisor (WebView). Contrato en
 * `android-pantalla/.../VozDelTelevisor.kt`: `hablar` devuelve el id de la
 * locucion, o '' si no pudo hablar (un APK viejo no devuelve nada); al
 * terminar la app llama `window.__turnosTtsFin(id)` (`id#error` si fallo).
 */
interface PuenteTTS {
  disponible?: () => boolean
  hablar?: HablarDelPuente
  detener?: () => void
}

declare global {
  interface Window {
    TurnosTTS?: PuenteTTS
    __turnosTtsFin?: (id: string) => void
  }
}

/** Un margen sobre lo estimado: si el motor nunca avisa del final, la cola no se traba. */
const MS_MARGEN_DE_SEGURIDAD = 4000

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms))

/** El tope que cada motor se pone al reproducir; tambien la base del vigilante de la cola. */
export function limiteDe(pedido: Pick<PedidoDeVoz, 'texto' | 'velocidad'>): number {
  return msEstimadosDeLocucion(pedido.texto, pedido.velocidad) * 2 + MS_MARGEN_DE_SEGURIDAD
}

let audioEnCurso: HTMLAudioElement | null = null
let descargaEnCurso: AbortController | null = null

/**
 * Se cumple al terminar, y tambien si el audio se corta: ya empezo a sonar,
 * y pasar al respaldo diria el llamado otra vez (ver `cadena-de-voz.ts`).
 */
function finDelAudio(audio: HTMLAudioElement, pedido: PedidoDeVoz): Promise<void> {
  return new Promise<void>((resolver) => {
    audio.onended = () => resolver()
    audio.onerror = () => resolver()
    setTimeout(resolver, limiteDe(pedido))
  })
}

/**
 * `play()` con tope: en algunos WebView la promesa no se cumple ni se rechaza
 * nunca y la cola de voz quedaba ocupada para siempre. Si vence, el audio se
 * para y cuenta como no sonado (pasa al siguiente motor o al reintento).
 */
function arrancarConTope(audio: HTMLAudioElement): Promise<void> {
  return new Promise<void>((resolver, rechazar) => {
    const tope = setTimeout(() => {
      audio.pause()
      rechazar(new Error('El audio no arranco a tiempo.'))
    }, MS_TOPE_ARRANQUE_AUDIO)
    audio.play().then(resolver, rechazar).finally(() => clearTimeout(tope))
  })
}

/** Solo rechaza si `play()` falla o no arranca a tiempo, es decir, antes de que se oiga nada. */
async function sonarAudio(url: string, pedido: PedidoDeVoz, avisarQueSono: () => void): Promise<void> {
  const audio = new Audio(url)
  audio.volume = Math.min(1, Math.max(0, pedido.volumen))
  audioEnCurso = audio
  const terminado = finDelAudio(audio, pedido)
  try {
    await arrancarConTope(audio)
    avisarQueSono()
    await terminado
  } finally {
    if (audioEnCurso === audio) audioEnCurso = null
    URL.revokeObjectURL(url)
  }
}

/**
 * Los llamados cuyo audio el servidor ya nego (503, 404, 4xx): el reintento
 * de la cola no lo vuelve a pedir, va directo a la voz del equipo. Con tope.
 */
const MAX_SIN_AUDIO = 50
const sinAudioDelServidor = new Set<string>()

function anotarSinAudio(identidad: string) {
  if (sinAudioDelServidor.size >= MAX_SIN_AUDIO) {
    const masVieja = sinAudioDelServidor.values().next()
    if (!masVieja.done) sinAudioDelServidor.delete(masVieja.value)
  }
  sinAudioDelServidor.add(identidad)
}

/** 400/401/403 son de programacion o de sesion: se registran (sin el texto, que trae el nombre). */
function registrarFallaDelAudio(estado: number) {
  if (estado === 400 || estado === 401 || estado === 403) console.warn(`[voz] El audio del servidor respondió ${estado}: se dice con la voz del equipo.`)
}

async function bajarAudio(pedido: PedidoDeVoz, senal: AbortSignal): Promise<Blob | null> {
  if (!pedido.rutaAudio || sinAudioDelServidor.has(pedido.identidad)) return null
  const respuesta = await fetch(pedido.rutaAudio, { cache: 'no-store', headers: pedido.cabeceras, signal: senal })
  if (respuesta.ok) return respuesta.blob()
  anotarSinAudio(pedido.identidad)
  registrarFallaDelAudio(respuesta.status)
  return null
}

/**
 * Audios pedidos por adelantado mientras suena la locucion anterior (ver
 * `cola-de-voz.ts`). Con tope: la cola solo precarga la que sigue.
 */
const MAX_PRECARGAS = 4
const precargas = new Map<string, { audio: Promise<Blob | null>; control: AbortController }>()

export function precargarDelServidor(pedido: PedidoDeVoz) {
  if (!pedido.rutaAudio || precargas.has(pedido.identidad)) return
  const masVieja = precargas.keys().next()
  if (precargas.size >= MAX_PRECARGAS && !masVieja.done) olvidarPrecarga(masVieja.value)?.control.abort()
  const control = new AbortController()
  precargas.set(pedido.identidad, { audio: bajarAudio(pedido, control.signal).catch(() => null), control })
}

function olvidarPrecarga(identidad: string) {
  const precarga = precargas.get(identidad)
  precargas.delete(identidad)
  return precarga
}

function audioDelServidor(pedido: PedidoDeVoz, control: AbortController): Promise<Blob | null> {
  const precargada = olvidarPrecarga(pedido.identidad)
  if (!precargada) return bajarAudio(pedido, control.signal)
  control.signal.addEventListener('abort', () => precargada.control.abort())
  return precargada.audio
}

async function descargarDelServidor(pedido: PedidoDeVoz, senal: AbortSignal): Promise<Reproduccion | null> {
  if (!pedido.rutaAudio || sinAudioDelServidor.has(pedido.identidad)) return null
  const control = new AbortController()
  descargaEnCurso = control
  senal.addEventListener('abort', () => control.abort())
  const audio = await audioDelServidor(pedido, control)
  if (!audio || control.signal.aborted) return null
  const url = URL.createObjectURL(audio)
  return (avisarQueSono) => sonarAudio(url, pedido, avisarQueSono)
}

function puenteAndroid(): PuenteTTS | null {
  const puente = typeof window === 'undefined' ? undefined : window.TurnosTTS
  try {
    return puente?.disponible?.() && typeof puente.hablar === 'function' ? puente : null
  } catch {
    return null
  }
}

/**
 * La app Android del televisor: su WebView reproduce audio sin gesto
 * (`mediaPlaybackRequiresUserGesture = false` en `MainActivity.kt`) y trae su
 * propia voz (`TurnosTTS`). Ahi el estado del AudioContext no dice si la voz
 * puede sonar: dejarla muda por el no tiene sentido.
 */
export function esLaAppDelTelevisor(): boolean {
  if (typeof window === 'undefined') return false
  return window.TurnosTTS !== undefined || window.navigator.userAgent.includes('TurnosTV/')
}

const finDeAndroid = new FinDeLocucion(programadorReal)

/** La app avisa aqui el final de cada locucion; `FinDeLocucion` ignora los avisos de otra. */
function escucharFinDeAndroid() {
  if (typeof window !== 'undefined') window.__turnosTtsFin = (id) => finDeAndroid.avisar(String(id))
}

async function prepararAndroid(pedido: PedidoDeVoz): Promise<Reproduccion | null> {
  const puente = puenteAndroid()
  if (!puente?.hablar) return null
  const hablar = puente.hablar.bind(puente)
  escucharFinDeAndroid()
  return () => hablarConElPuente({ hablar, pedido, fin: finDeAndroid, msTope: limiteDe(pedido) })
}

/**
 * Chrome entrega sus voces tarde: primero las de Windows (en este PC, solo
 * inglés) y luego, con `voiceschanged`, las de Google. Elegir antes de que
 * lleguen todas hacia hablar el primer llamado con una voz y el siguiente con
 * otra. Por eso la voz del navegador espera a la lista definitiva: el aviso,
 * o este tope desde que la pantalla empezo a escuchar.
 */
const MS_ESPERA_DE_VOCES = 3000

let listaDefinitiva: Promise<void> | null = null

function sintetizador(): SpeechSynthesis | null {
  return typeof window === 'undefined' ? null : (window.speechSynthesis ?? null)
}

/** Empieza a cargar las voces del navegador; la pantalla lo llama al montar. */
export function escucharLasVoces(): Promise<void> {
  const sintesis = sintetizador()
  if (!sintesis) return Promise.resolve()
  listaDefinitiva ??= new Promise((resolver) => {
    sintesis.addEventListener('voiceschanged', () => resolver(), { once: true })
    setTimeout(resolver, MS_ESPERA_DE_VOCES)
    sintesis.getVoices()
  })
  return listaDefinitiva
}

type LocucionDelNavegador = { sintesis: SpeechSynthesis; eleccion: { voz: SpeechSynthesisVoice; lang: string }; pedido: PedidoDeVoz }

function decirConElNavegador({ sintesis, eleccion, pedido }: LocucionDelNavegador, avisarQueSono: () => void): Promise<void> {
  const locucion = new SpeechSynthesisUtterance(pedido.texto)
  locucion.voice = eleccion.voz
  locucion.lang = eleccion.lang
  locucion.rate = pedido.velocidad
  locucion.volume = pedido.volumen
  locucion.onstart = avisarQueSono
  return new Promise((resolver, rechazar) => {
    locucion.onend = () => resolver()
    locucion.onerror = () => rechazar(new Error('La voz del navegador fallo.'))
    setTimeout(resolver, limiteDe(pedido))
    soltarColaAtascada(sintesis)
    sintesis.speak(locucion)
  })
}

/**
 * La cola de este televisor dice una locucion a la vez, asi que lo que el
 * navegador tenga pendiente es viejo: Chrome a veces deja la sintesis en pausa
 * o con una locucion colgada, y lo nuevo queda detras sin sonar nunca.
 */
function soltarColaAtascada(sintesis: SpeechSynthesis) {
  if (sintesis.speaking || sintesis.pending) sintesis.cancel()
  sintesis.resume()
}

/** Para quien revise el equipo: por que el llamado no se dice en voz alta. */
function avisarSinVozEnEspanol(): null {
  console.warn('[voz] Este navegador no tiene ninguna voz en español: el llamado no se dice (suena el aviso solo si está encendido). Instale una voz en español en el sistema o configure Piper en el servidor.')
  return null
}

async function prepararNavegador(pedido: PedidoDeVoz): Promise<Reproduccion | null> {
  const sintesis = sintetizador()
  if (!sintesis) return null
  await escucharLasVoces()
  const eleccion = vozParaHablar(sintesis.getVoices(), pedido.genero)
  if (!eleccion) return avisarSinVozEnEspanol()
  return (avisarQueSono) => decirConElNavegador({ sintesis, eleccion, pedido }, avisarQueSono)
}

async function prepararCampana(pedido: PedidoDeVoz): Promise<Reproduccion | null> {
  if (!debeSonarAviso(pedido)) return null
  return async () => {
    sonarCampana(pedido.volumenCampana)
    await esperar(MS_CAMPANA)
  }
}

const MOTORES: Record<NombreMotor, MotorDeVozDelTelevisor<PedidoDeVoz>> = {
  servidor: { nombre: 'servidor', corteMs: MS_CORTE_SERVIDOR, preparar: descargarDelServidor },
  android: { nombre: 'android', preparar: prepararAndroid },
  navegador: { nombre: 'navegador', preparar: prepararNavegador },
  campana: { nombre: 'campana', preparar: prepararCampana },
}

export function motoresDelTelevisor(nombres: NombreMotor[]): MotorDeVozDelTelevisor<PedidoDeVoz>[] {
  return nombres.map((nombre) => MOTORES[nombre])
}

/** Calla todo lo que pueda estar sonando o descargandose. */
export function callarTodasLasVoces() {
  descargaEnCurso?.abort()
  for (const { control } of precargas.values()) control.abort()
  precargas.clear()
  audioEnCurso?.pause()
  audioEnCurso = null
  try {
    finDeAndroid.cortar()
    window.TurnosTTS?.detener?.()
    window.speechSynthesis?.cancel()
  } catch {
    // Sin motor que callar: no hay nada sonando.
  }
}
