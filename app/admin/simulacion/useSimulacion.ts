'use client'

/**
 * El reloj de la Simulacion (SPEC-62): mueve el motor (`lib/simulacion/motor.ts`),
 * marca en la cartelera los que acaban de llamar y los manda a decir. Los
 * ajustes se pueden cambiar mientras corre.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useResaltes } from '@/app/pantalla/useResaltes'
import { SALA_RECIEN_ABIERTA, avanzar, casillasDeLaSala, llamarAUno, type EstadoDeLaSimulacion, type Paso, type Ritmo } from '@/lib/simulacion/motor'
import type { Sala } from '@/lib/simulacion/sala'
import type { CasillaPantalla } from '@/lib/turnos/types'

/** Cada cuanto se mira el reloj: un llamado sale con ese retraso como mucho. */
const MS_POR_PASO = 200

interface Corrida {
  estado: EstadoDeLaSimulacion
  /** A que hora arranco, para la hora de cada llamado. */
  empezoEn: number
}

export function useSimulacion(sala: Sala, ritmo: Ritmo, alLlamar: (casillas: CasillaPantalla[]) => void) {
  const [corriendo, setCorriendo] = useState(false)
  const [corrida, setCorrida] = useState<Corrida>({ estado: SALA_RECIEN_ABIERTA, empezoEn: 0 })
  const { resaltes, resaltar } = useResaltes()

  /** Lo ultimo de cada cosa, para el reloj: cambiar un ajuste no lo detiene. */
  const actual = useRef({ corrida, sala, ritmo, alLlamar })
  useEffect(() => {
    actual.current = { ...actual.current, sala, ritmo, alLlamar }
  }, [sala, ritmo, alLlamar])

  const aplicar = useCallback(
    ({ estado, llamaron }: Paso) => {
      const antes = actual.current.corrida
      const corridaNueva = { empezoEn: antes.empezoEn || Date.now(), estado }
      actual.current.corrida = corridaNueva
      // Un paso en que no entro ni se llamo a nadie no repinta la pagina.
      if (llamaron.length || estado.llegaron !== antes.estado.llegaron) setCorrida(corridaNueva)
      if (!llamaron.length) return
      const casillas = casillasDeLaSala(estado, actual.current.sala, corridaNueva.empezoEn)
      for (const clave of llamaron) resaltar(clave)
      actual.current.alLlamar(llamaron.flatMap((clave) => casillas.find((c) => c.moduloId === clave) ?? []))
    },
    [resaltar],
  )

  useEffect(() => {
    if (!corriendo) return
    let antes = performance.now()
    const reloj = setInterval(() => {
      const ahora = performance.now()
      aplicar(avanzar(actual.current.corrida.estado, ahora - antes, actual.current.sala, actual.current.ritmo))
      antes = ahora
    }, MS_POR_PASO)
    return () => clearInterval(reloj)
  }, [corriendo, aplicar])

  const llamarAhora = useCallback(() => {
    const { estado } = actual.current.corrida
    // Un milisegundo mas: en pausa, dos llamados seguidos tendrian la misma hora y la cartelera los ordena por ella.
    aplicar(llamarAUno({ ...estado, ms: estado.ms + 1 }, actual.current.sala, { repetirAlQueNoLlega: false }))
  }, [aplicar])

  const reiniciar = useCallback(() => {
    const limpia = { estado: SALA_RECIEN_ABIERTA, empezoEn: 0 }
    actual.current.corrida = limpia
    setCorrida(limpia)
  }, [])

  const casillas = useMemo(() => casillasDeLaSala(corrida.estado, sala, corrida.empezoEn), [corrida, sala])
  return { corriendo, setCorriendo, estado: corrida.estado, casillas, resaltes, llamarAhora, reiniciar }
}
