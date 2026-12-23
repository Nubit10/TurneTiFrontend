'use client'

/**
 * El reproductor de Sonido y voz (SPEC-59): la campana y luego la voz, como en
 * el televisor, y en que va cada una para mostrarlo en pantalla. Tambien suena
 * SOLO tras un cambio (`trasElCambio`), para configurar de oido: espera a que la
 * frase este al dia y, si se sigue cambiando, vuelve a esperar.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { MS_CAMPANA, desbloquearAudio, sonarCampana } from '@/lib/turnos/anuncio'
import type { LugarDelAnuncio } from '@/lib/voz/frase-del-consultorio'
import { callarEnEsteEquipo } from './escuchar-en-este-equipo'
import type { useVozDelLlamado } from './useVozDelLlamado'

/** El silencio entre la campana y la voz, como en el televisor. */
const PAUSA_TRAS_LA_CAMPANA = MS_CAMPANA + 200
/** Lo mas que se espera a que el navegador suelte el audio. */
const MS_PARA_SOLTAR_EL_AUDIO = 400

export interface LoQueSeOye {
  campana: boolean
  voz: boolean
  /** Dicho en ese servicio o consultorio; sin el, el ejemplo general. */
  lugar: LugarDelAnuncio | null
}

/** Lo que suena ahora, y en que lugar se dice. */
export interface EnReproduccion {
  parte: 'campana' | 'voz'
  lugar: LugarDelAnuncio | null
}

const espera = (ms: number) => new Promise<void>((seguir) => setTimeout(seguir, ms))

export function useReproductor({ escuchar, alDia }: Pick<ReturnType<typeof useVozDelLlamado>, 'escuchar' | 'alDia'>, volumenDeLaCampana: number) {
  const [sonando, setSonando] = useState<EnReproduccion | null>(null)
  const [avance, setAvance] = useState(0)
  /** Cada reproduccion lleva su numero: si ya hay otra, la vieja se calla. */
  const vuelta = useRef(0)
  const [pendiente, setPendiente] = useState<(LoQueSeOye & { ms: number }) | null>(null)

  const detener = useCallback(() => {
    vuelta.current++
    callarEnEsteEquipo()
    setPendiente(null)
    setSonando(null)
    setAvance(0)
  }, [])

  const reproducir = useCallback(
    async ({ campana, voz, lugar }: LoQueSeOye, automatico = false) => {
      detener()
      const mia = vuelta.current
      const sigue = () => vuelta.current === mia
      if (campana) {
        setSonando({ parte: 'campana', lugar })
        await Promise.race([desbloquearAudio(), espera(MS_PARA_SOLTAR_EL_AUDIO)])
        if (!sigue()) return
        sonarCampana(volumenDeLaCampana)
        await espera(PAUSA_TRAS_LA_CAMPANA)
        if (!sigue()) return
      }
      if (voz) {
        setSonando({ parte: 'voz', lugar })
        await escuchar({ lugar, automatico, sigue, alAvanzar: (fraccion) => sigue() && setAvance(fraccion) })
        if (!sigue()) return
      }
      setSonando(null)
      setAvance(0)
    },
    [detener, escuchar, volumenDeLaCampana],
  )

  useEffect(() => {
    if (!pendiente || (pendiente.voz && !alDia)) return
    const reloj = setTimeout(() => void reproducir(pendiente, true), pendiente.ms)
    return () => clearTimeout(reloj)
  }, [pendiente, alDia, reproducir])

  // Al salir de Ajustes, callar.
  useEffect(() => detener, [detener])

  /** Que suene cuando el cambio este listo; `ms`, lo que se espera por si sigue escribiendo. */
  const trasElCambio = useCallback((que: LoQueSeOye, ms = 0) => setPendiente({ ...que, ms }), [])

  return { sonando, avance, reproducir, detener, trasElCambio }
}
