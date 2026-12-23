'use client'

/**
 * Lo que necesita una cartelera que cubre toda la ventana sobre otra pagina (la
 * vista previa del televisor, SPEC-35, y la Simulacion, SPEC-62): Escape la
 * cierra, Tab da la vuelta entre los mandos de su franja y la pagina de debajo
 * no se desplaza.
 *
 * Escucha en captura y sin seguir: Escape cierra solo esta capa, no la ventana
 * que haya debajo, y esa ventana tampoco atrapa el Tab.
 */
import { useEffect, type RefObject } from 'react'

const MANDOS = 'button:not(:disabled), input:not([type="radio"]), input[type="radio"]:checked'

export function useCapaCompleta(franja: RefObject<HTMLElement | null>, alCerrar: () => void) {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        alCerrar()
        return
      }
      if (e.key !== 'Tab') return
      e.stopPropagation()
      const mandos = Array.from(franja.current?.querySelectorAll<HTMLElement>(MANDOS) ?? [])
      if (!mandos.length) return
      const actual = mandos.indexOf(document.activeElement as HTMLElement)
      const siguiente = actual === -1 ? 0 : (actual + (e.shiftKey ? -1 : 1) + mandos.length) % mandos.length
      e.preventDefault()
      mandos[siguiente].focus()
    }
    window.addEventListener('keydown', alTeclear, true)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', alTeclear, true)
      document.body.style.overflow = antes
    }
  }, [franja, alCerrar])
}
