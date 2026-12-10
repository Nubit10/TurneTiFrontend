'use client'

/**
 * El bloqueo de ESTE equipo en una entrada con PIN, visto desde la pantalla.
 *
 * Al abrirse pregunta al servidor (GET) si el equipo sigue bloqueado: asi
 * recargar la pagina no vuelve a dejar escribir. Despues se entera por la
 * respuesta del intento que bloquea (`bloquearSegun`). Mientras dura, cuenta
 * hacia atras cada segundo y al terminar se libera sola.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { cuentaRegresiva, esperaDeLaRespuesta, type EsperaDePin } from '@/lib/seguridad/espera-de-pin'

export interface EstadoDeEspera {
  estaBloqueado: boolean
  mensaje: string | null
  /** "4:12", o null si no esta bloqueado. */
  restante: string | null
  /** Bloquea si la respuesta del servidor trae una espera; dice si lo hizo. */
  bloquearSegun: (cuerpo: unknown) => boolean
}

export interface OpcionesDeLaEspera {
  /** Cabeceras de la pregunta (el televisor manda `X-Device-Id`). */
  cabeceras?: Record<string, string>
  /** Lleva la respuesta a la forma de `esperaDeLaRespuesta` (el televisor responde `{ blocked, until }`). */
  traducir?: (cuerpo: unknown) => unknown
}

function usePreguntarAlAbrir(rutaEstado: string, alSaber: (espera: EsperaDePin | null) => void, opciones: OpcionesDeLaEspera) {
  const opcionesRef = useRef(opciones)
  useEffect(() => {
    opcionesRef.current = opciones
  })
  const claveDeCabeceras = JSON.stringify(opciones.cabeceras ?? {})
  useEffect(() => {
    let vigente = true
    const { cabeceras, traducir } = opcionesRef.current
    fetch(rutaEstado, { cache: 'no-store', credentials: 'same-origin', headers: cabeceras })
      .then((respuesta) => respuesta.json())
      .then((cuerpo: unknown) => vigente && alSaber(esperaDeLaRespuesta(traducir ? traducir(cuerpo) : cuerpo)))
      // Sin red no se sabe: se deja escribir y el servidor decidira al enviar.
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [rutaEstado, alSaber, claveDeCabeceras])
}

export function useEsperaDePin(rutaEstado: string, opciones: OpcionesDeLaEspera = {}): EstadoDeEspera {
  const [espera, setEspera] = useState<EsperaDePin | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const empezar = useCallback((nueva: EsperaDePin | null) => {
    setAhora(Date.now())
    setEspera(nueva)
  }, [])
  usePreguntarAlAbrir(rutaEstado, empezar, opciones)

  useEffect(() => {
    if (!espera) return
    const id = setInterval(() => {
      const instante = Date.now()
      setAhora(instante)
      if (instante >= espera.hasta) setEspera(null)
    }, 1000)
    return () => clearInterval(id)
  }, [espera])

  const bloquearSegun = useCallback(
    (cuerpo: unknown) => {
      const nueva = esperaDeLaRespuesta(cuerpo)
      if (nueva) empezar(nueva)
      return nueva !== null
    },
    [empezar],
  )

  const estaBloqueado = espera !== null && ahora < espera.hasta
  return {
    estaBloqueado,
    mensaje: estaBloqueado ? espera.mensaje : null,
    restante: estaBloqueado ? cuentaRegresiva(espera.hasta - ahora) : null,
    bloquearSegun,
  }
}
