'use client'

/**
 * La pantalla del consultorio le dice al servidor que el medico la esta usando.
 *
 * La sesion del medico se cierra a las 3 horas sin uso (ver
 * `lib/consultorio/inactividad-reglas.ts`), y la recarga automatica no cuenta.
 * Lo que cuenta es tocar la pantalla: clic, tecla o toque, avisado como mucho
 * cada `MS_ENTRE_AVISOS_DE_ACTIVIDAD` para no mandar una peticion por tecla.
 *
 * AL VOLVER A LA PESTANA (o despertar el equipo) se comprueba la sesion en el
 * acto: con la pestana dormida no corre nada, y el medico no puede encontrarse
 * la agenda abierta de una sesion que ya vencio.
 */
import { useEffect, useRef } from 'react'
import { esSesionInactiva, pedir } from '@/lib/api/cliente'
import { MOTIVO_INACTIVIDAD, MS_ENTRE_AVISOS_DE_ACTIVIDAD } from '@/lib/consultorio/inactividad-reglas'

const INTERACCIONES = ['pointerdown', 'keydown', 'touchstart'] as const

/** La sesion vencio: a la pantalla del PIN, que explica por que. */
export function volverAlPinPorInactividad(): void {
  window.location.replace(`/medico?motivo=${MOTIVO_INACTIVIDAD}`)
}

function avisarAlServidor(): void {
  pedir('/api/consultorio/actividad', { method: 'POST', sinRedirigirAlLogin: true }).catch((error: unknown) => {
    if (esSesionInactiva(error)) volverAlPinPorInactividad()
  })
}

export function useAvisoDeActividad(alVolver: () => void): void {
  const ultimoAviso = useRef(0)
  const alVolverVigente = useRef(alVolver)
  useEffect(() => {
    alVolverVigente.current = alVolver
  })

  useEffect(() => {
    const alInteractuar = () => {
      const ahora = Date.now()
      if (ahora - ultimoAviso.current < MS_ENTRE_AVISOS_DE_ACTIVIDAD) return
      ultimoAviso.current = ahora
      avisarAlServidor()
    }
    const alCambiarDeVisibilidad = () => {
      if (document.visibilityState === 'visible') alVolverVigente.current()
    }
    const opciones = { passive: true, capture: true }
    for (const tipo of INTERACCIONES) window.addEventListener(tipo, alInteractuar, opciones)
    document.addEventListener('visibilitychange', alCambiarDeVisibilidad)
    return () => {
      for (const tipo of INTERACCIONES) window.removeEventListener(tipo, alInteractuar, opciones)
      document.removeEventListener('visibilitychange', alCambiarDeVisibilidad)
    }
  }, [])
}
