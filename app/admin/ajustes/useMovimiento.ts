'use client'

/**
 * Que lo que cambia de sitio SE VEA moverse (SPEC-59): cada hijo con
 * `data-mueve="id"` se desliza de donde estaba a donde queda, y el que llega
 * entra con un paso corto. Se le pasa el orden actual; al cambiar, se anima.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'

const CURVA = 'cubic-bezier(0.32, 0.72, 0, 1)'

export function useMovimiento<T extends HTMLElement>(orden: string): RefObject<T | null> {
  const caja = useRef<T>(null)
  /** Donde estaba cada uno; `null` antes de la primera vez, que no se anima. */
  const antes = useRef<Map<string, { x: number; y: number }> | null>(null)

  useLayoutEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ahora = new Map<string, { x: number; y: number }>()
    for (const elemento of caja.current?.querySelectorAll<HTMLElement>('[data-mueve]') ?? []) {
      const id = elemento.dataset.mueve ?? ''
      const lugar = { x: elemento.offsetLeft, y: elemento.offsetTop }
      ahora.set(id, lugar)
      if (quieto || !antes.current) continue
      const previo = antes.current.get(id)
      if (!previo) {
        elemento.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: CURVA })
      } else if (previo.x !== lugar.x || previo.y !== lugar.y) {
        elemento.animate([{ transform: `translate(${previo.x - lugar.x}px, ${previo.y - lugar.y}px)` }, { transform: 'none' }], { duration: 320, easing: CURVA })
      }
    }
    antes.current = ahora
  }, [orden])

  return caja
}
