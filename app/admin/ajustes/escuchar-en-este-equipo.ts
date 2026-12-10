'use client'

/**
 * "Escuchar" en Ajustes > Voz del llamado: suena en el navegador del
 * administrador, nunca en los televisores (SPEC-28).
 */
import { vozParaHablar } from '@/lib/turnos/voz-del-navegador'
import type { AjustesDeVoz } from '@/lib/voz/backend'

let enCurso: { audio: HTMLAudioElement; url: string } | null = null

function soltar() {
  if (!enCurso) return
  enCurso.audio.pause()
  URL.revokeObjectURL(enCurso.url)
  enCurso = null
}

/** Reproduce los bytes del servidor; se cumple al terminar. Calla lo anterior. */
export function sonarAudioEnEsteEquipo(bytes: Blob, volumen: number): Promise<void> {
  soltar()
  window.speechSynthesis?.cancel()
  const url = URL.createObjectURL(bytes)
  const audio = new Audio(url)
  audio.volume = Math.min(1, Math.max(0, volumen))
  const propio = { audio, url }
  enCurso = propio
  return new Promise<void>((resolver, rechazar) => {
    const terminar = () => {
      if (enCurso === propio) soltar()
      resolver()
    }
    audio.onended = terminar
    audio.onerror = () => {
      if (enCurso === propio) soltar()
      rechazar(new Error('Este navegador no pudo reproducir el audio.'))
    }
    audio.play().catch((error: unknown) => {
      if (enCurso === propio) soltar()
      rechazar(error instanceof Error ? error : new Error('Este navegador no pudo reproducir el audio.'))
    })
  })
}

/** Respaldo: el texto con la voz de este navegador (`speechSynthesis`). */
export function decirEnEsteEquipo(texto: string, ajustes: Pick<AjustesDeVoz, 'genero' | 'velocidad' | 'volumen'>) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !texto) return
  soltar()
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
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(locucion)
}
