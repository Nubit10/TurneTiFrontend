'use client'

/**
 * Sonido de la demo del digiturno (SPEC-08): la campanita del llamado y luego
 * la voz de ESTE navegador diciendo el nombre y el consultorio.
 *
 * La voz se elige igual que en los televisores (`vozParaHablar`): en español,
 * acento latino primero, de mujer. Sin ninguna voz en español no se habla
 * (una voz en ingles leyendo un nombre en español confunde): suena solo la
 * campana y la seccion lo dice.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { desbloquearAudio, MS_CAMPANA, sonarCampana } from '@/lib/turnos/anuncio'
import { vozParaHablar } from '@/lib/turnos/voz-del-navegador'

/** `cargando` mientras el navegador no entrega las voces (Chrome las da tarde). */
export type VozDisponibleEnLaDemo = 'cargando' | 'si' | 'no'

const MS_ESPERA_VOCES = 2500

export function useVozDeLaDemo() {
  const [voces, setVoces] = useState<SpeechSynthesisVoice[] | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    const sintesis = typeof window === 'undefined' ? undefined : window.speechSynthesis
    if (!sintesis) {
      const sinSintesis = setTimeout(() => setVoces([]), 0)
      return () => clearTimeout(sinSintesis)
    }
    const cargar = () => {
      const lista = sintesis.getVoices()
      if (lista.length > 0) setVoces(lista)
    }
    const primera = setTimeout(cargar, 0)
    // Si a los segundos no llego ninguna, no hay voces: se deja de esperar.
    const rendirse = setTimeout(() => setVoces((actuales) => actuales ?? []), MS_ESPERA_VOCES)
    sintesis.addEventListener('voiceschanged', cargar)
    return () => {
      clearTimeout(primera)
      clearTimeout(rendirse)
      clearTimeout(temporizador.current)
      sintesis.removeEventListener('voiceschanged', cargar)
      sintesis.cancel()
    }
  }, [])

  const eleccion = voces ? vozParaHablar(voces, 'mujer') : null
  const eleccionActual = useRef(eleccion)
  useEffect(() => {
    eleccionActual.current = eleccion
  })

  const callar = useCallback(() => {
    clearTimeout(temporizador.current)
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel()
  }, [])

  /** Campana y, al terminar, la frase. Corta lo que estuviera sonando. */
  const anunciar = useCallback(
    (texto: string) => {
      callar()
      void desbloquearAudio().then(() => sonarCampana(0.8))
      temporizador.current = setTimeout(() => {
        const voz = eleccionActual.current
        if (!voz) return
        const locucion = new SpeechSynthesisUtterance(texto)
        Object.assign(locucion, { voice: voz.voz, lang: voz.lang, rate: 0.95, volume: 1 })
        window.speechSynthesis.speak(locucion)
      }, MS_CAMPANA + 150)
    },
    [callar],
  )

  /** Llamar dentro de un toque: suelta el audio para los llamados del recorrido. */
  const prepararAudio = useCallback(() => {
    void desbloquearAudio()
  }, [])

  const disponible: VozDisponibleEnLaDemo = voces === null ? 'cargando' : eleccion ? 'si' : 'no'
  return { anunciar, callar, prepararAudio, disponible }
}
