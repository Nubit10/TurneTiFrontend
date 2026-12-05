'use client'

/**
 * El portavoz (`lib/turnos/portavoz.ts`) con las piezas reales del navegador:
 * `navigator.locks` si existe (pide contexto seguro, HTTPS), y si no,
 * `BroadcastChannel`.
 */
import { programadorReal } from '@/lib/programador'
import { elegirPortavoz, type AvisoDelPortavoz, type CanalDelPortavoz, type CerrojosDelNavegador, type Portavoz } from '@/lib/turnos/portavoz'

const NOMBRE_DEL_CANAL = 'turnos-voz'

function cerrojosDelNavegador(): CerrojosDelNavegador | undefined {
  const cerrojos = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!cerrojos) return undefined
  return { request: (nombre, opciones, retener) => cerrojos.request(nombre, opciones, retener) }
}

function esAviso(valor: unknown): valor is AvisoDelPortavoz {
  if (typeof valor !== 'object' || valor === null) return false
  const aviso: { tipo?: unknown; id?: unknown } = valor
  return (aviso.tipo === 'latido' || aviso.tipo === 'adios') && typeof aviso.id === 'string'
}

function canalDelNavegador(): CanalDelPortavoz | undefined {
  if (typeof BroadcastChannel === 'undefined') return undefined
  const canal = new BroadcastChannel(NOMBRE_DEL_CANAL)
  return {
    publicar: (aviso) => canal.postMessage(aviso),
    alRecibir: (oyente) => (canal.onmessage = (mensaje) => (esAviso(mensaje.data) ? oyente(mensaje.data) : undefined)),
    cerrar: () => canal.close(),
  }
}

/** La pantalla dentro de la Simulacion vive en un iframe: cede la voz a la abierta aparte. */
function estaIncrustada(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

/** Solo distingue pestañas entre si: no es un secreto ni sale del navegador. */
const idDeEstaPestana = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export function portavozDeEsteNavegador(alTomarLaVoz: () => void): Portavoz {
  const cerrojos = cerrojosDelNavegador()
  return elegirPortavoz({
    id: idDeEstaPestana(),
    ahora: Date.now,
    programar: programadorReal,
    cerrojos,
    canal: cerrojos ? undefined : canalDelNavegador(),
    esIncrustada: estaIncrustada(),
    alTomarLaVoz,
  })
}
