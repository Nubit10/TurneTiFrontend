'use client'

/**
 * Lo que la app de Android le da a la cartelera, para los televisores que la
 * abren en un navegador (SPEC-60): la pantalla no se apaga sola y el cursor no
 * se queda encima de los turnos. En la app no estorba.
 */
import { useEffect } from 'react'
import { vigilarElCursor } from '@/lib/pantallas/cursor-en-reposo'
import { mantenerLaPantallaEncendida } from '@/lib/pantallas/pantalla-encendida'

/** En `<html>`; el estilo esta en `app/globals.css`. */
const CURSOR_OCULTO = 'data-cursor-oculto'

export function useTelevisorFijo() {
  useEffect(() => mantenerLaPantallaEncendida(document, 'wakeLock' in navigator ? navigator.wakeLock : undefined), [])

  useEffect(() => {
    const pagina = document.documentElement
    const dejarDeVigilar = vigilarElCursor(window, (oculto) => pagina.toggleAttribute(CURSOR_OCULTO, oculto))
    return () => {
      dejarDeVigilar()
      pagina.removeAttribute(CURSOR_OCULTO)
    }
  }, [])
}
