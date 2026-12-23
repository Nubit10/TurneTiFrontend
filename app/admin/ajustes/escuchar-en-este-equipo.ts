'use client'

/**
 * Oir el anuncio en Ajustes → Sonido y voz: suena en el navegador del
 * administrador, nunca en los televisores (SPEC-28). Solo suena uno a la vez, y
 * avisa por donde va (SPEC-59) para ir marcando las palabras.
 */
import { vozParaHablar } from '@/lib/turnos/voz-del-navegador'
import type { AjustesDeVoz } from '@/lib/voz/backend'

type AlAvanzar = (fraccion: number) => void

const MS_ENTRE_AVISOS = 80
/** Lo que dice una voz en español a velocidad normal: para estimar por donde va. */
const LETRAS_POR_SEGUNDO = 14

/** Lo que suena ahora: callarlo cumple su promesa, para que nadie quede esperando. */
let enCurso: { callar: () => void } | null = null

export function callarEnEsteEquipo() {
  const actual = enCurso
  enCurso = null
  actual?.callar()
}

/** Reproduce los bytes del servidor; se cumple al terminar o al callarlo. Calla lo anterior. */
export function sonarAudioEnEsteEquipo(bytes: Blob, volumen: number, alAvanzar?: AlAvanzar): Promise<void> {
  callarEnEsteEquipo()
  const url = URL.createObjectURL(bytes)
  const audio = new Audio(url)
  audio.volume = Math.min(1, Math.max(0, volumen))
  return new Promise<void>((resolver, rechazar) => {
    const reloj = setInterval(() => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) alAvanzar?.(audio.currentTime / audio.duration)
    }, MS_ENTRE_AVISOS)
    const propio = { callar: () => terminar() }
    function terminar(error?: Error) {
      clearInterval(reloj)
      audio.onended = null
      audio.onerror = null
      audio.pause()
      URL.revokeObjectURL(url)
      if (enCurso === propio) enCurso = null
      if (error) rechazar(error)
      else resolver()
    }
    enCurso = propio
    audio.onended = () => terminar()
    audio.onerror = () => terminar(new Error('Este navegador no pudo reproducir el audio.'))
    // Callado antes de empezar, `play` tambien falla: la promesa ya se cumplio y esto no hace nada.
    audio.play().catch((error: unknown) => terminar(error instanceof Error ? error : new Error('Este navegador no pudo reproducir el audio.')))
  })
}

/**
 * Respaldo: el texto con la voz de este navegador (`speechSynthesis`). Se cumple
 * al terminar o al callarlo; `false` si no pudo (un equipo sin voces instaladas).
 */
export function decirEnEsteEquipo(texto: string, ajustes: Pick<AjustesDeVoz, 'genero' | 'velocidad' | 'volumen'>, alAvanzar?: AlAvanzar): Promise<boolean> {
  callarEnEsteEquipo()
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !texto) return Promise.resolve(false)
  const elegida = vozParaHablar(window.speechSynthesis.getVoices(), ajustes.genero)
  const locucion = new SpeechSynthesisUtterance(texto)
  locucion.rate = ajustes.velocidad
  locucion.volume = ajustes.volumen
  if (elegida) {
    locucion.voice = elegida.voz
    locucion.lang = elegida.lang
  } else {
    locucion.lang = 'es-CO'
  }
  return new Promise<boolean>((resolver) => {
    const msEstimados = (texto.length / (LETRAS_POR_SEGUNDO * ajustes.velocidad)) * 1000
    let reloj: ReturnType<typeof setInterval> | undefined
    const propio = { callar: () => terminar() }
    function terminar(sono = true) {
      clearInterval(reloj)
      clearTimeout(limite)
      locucion.onstart = locucion.onboundary = locucion.onend = locucion.onerror = null
      window.speechSynthesis.cancel()
      if (enCurso === propio) enCurso = null
      resolver(sono)
    }
    // Un equipo sin voces instaladas puede no avisar nunca que termino.
    const limite = setTimeout(() => terminar(reloj !== undefined), msEstimados * 2 + 4000)
    enCurso = propio
    locucion.onstart = () => {
      const inicio = Date.now()
      reloj = setInterval(() => alAvanzar?.(Math.min(0.98, (Date.now() - inicio) / msEstimados)), MS_ENTRE_AVISOS)
    }
    // Si la voz dice en que letra va, manda eso y no la cuenta.
    locucion.onboundary = (evento) => {
      clearInterval(reloj)
      alAvanzar?.((evento.charIndex + 1) / texto.length)
    }
    locucion.onend = () => terminar()
    locucion.onerror = () => terminar(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(locucion)
  })
}
