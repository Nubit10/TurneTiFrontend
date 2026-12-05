'use client'

import { useEffect } from 'react'
import { cerrarSesionPorInactividad, consultarVigencia, registrarActividad } from '@/app/actions/auth'

/**
 * Lleva al login cuando la sesion cae por inactividad (ver
 * `lib/seguridad/sesion-personal.ts`), con el motivo, en vez de dejar la
 * pantalla tirando errores.
 *
 * Solo el toque del funcionario avisa al servidor, y como mucho cada dos
 * minutos: con todo el hospital detras de una sola IP, un aviso por tecla se
 * comeria el cupo de nginx. Por eso la sesion puede caer hasta dos minutos
 * antes de lo que diria el ultimo toque; es el lado seguro.
 *
 * El "hasta cuando" se comparte entre pestañas por `localStorage`: una pestaña
 * olvidada no cierra la sesion que el funcionario usa en otra, porque antes de
 * cerrar le pregunta al servidor.
 */
const CLAVE = 'turnos.sesion.vigenteHasta'
const ESPERA_ENTRE_AVISOS_MS = 2 * 60_000
const REVISION_MS = 30_000
const GESTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

function vigenteGuardado(): number | null {
  const valor = Number(localStorage.getItem(CLAVE))
  return Number.isFinite(valor) && valor > 0 ? valor : null
}

function guardarVigente(hasta: number | null) {
  if (hasta !== null) localStorage.setItem(CLAVE, String(hasta))
}

async function revisarVigencia() {
  const guardado = vigenteGuardado()
  if (guardado === null || guardado > Date.now()) return
  const enServidor = await consultarVigencia()
  if (enServidor !== null && enServidor > Date.now()) return guardarVigente(enServidor)
  localStorage.removeItem(CLAVE)
  await cerrarSesionPorInactividad()
}

export default function VigiaDeInactividad() {
  useEffect(() => {
    let ultimoAviso = 0
    // Recien entrado y sin tocar nada aun: sin esto la pestaña no sabria cuando cae.
    if (vigenteGuardado() === null) consultarVigencia().then(guardarVigente).catch(() => undefined)

    function alTocar() {
      if (Date.now() - ultimoAviso < ESPERA_ENTRE_AVISOS_MS) return
      ultimoAviso = Date.now()
      registrarActividad().then(guardarVigente).catch(() => undefined)
    }

    GESTOS.forEach((gesto) => window.addEventListener(gesto, alTocar, { passive: true }))
    const revision = window.setInterval(() => void revisarVigencia().catch(() => undefined), REVISION_MS)
    return () => {
      GESTOS.forEach((gesto) => window.removeEventListener(gesto, alTocar))
      window.clearInterval(revision)
    }
  }, [])

  return null
}
