'use client'

/**
 * La identidad de ESTE televisor en la pantalla del PIN (`X-Device-Id`): un id
 * al azar que se crea al primer arranque y se guarda en el equipo. Con el, el
 * Backend frena a quien prueba PINes desde aqui. No es secreto ni da entrada.
 */
import { esIdDelEquipoValido, generarIdDelEquipo } from '@/lib/pantallas/televisores-del-backend'

const LLAVE_DEL_EQUIPO = 'turnos-tv-equipo'

export function idDelEquipo(): string {
  try {
    const guardado = window.localStorage.getItem(LLAVE_DEL_EQUIPO)
    if (esIdDelEquipoValido(guardado)) return guardado
    const nuevo = generarIdDelEquipo((bytes) => crypto.getRandomValues(bytes))
    window.localStorage.setItem(LLAVE_DEL_EQUIPO, nuevo)
    return nuevo
  } catch {
    // Sin almacenamiento: uno para esta visita. El freno sigue por la red.
    return generarIdDelEquipo((bytes) => crypto.getRandomValues(bytes))
  }
}
