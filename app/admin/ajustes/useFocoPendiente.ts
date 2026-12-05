'use client'

/**
 * Devuelve el foco despues de que React vuelve a pintar: al mover o quitar
 * una pieza, el boton que se pulso cambia de lugar o desaparece, y sin esto
 * quien usa teclado o lector de pantalla queda al principio de la pagina.
 */
import { useEffect, useRef } from 'react'

function primeroHabilitado(raiz: HTMLElement, selectores: string[]): HTMLElement | null {
  for (const selector of selectores) {
    const elemento = raiz.querySelector<HTMLElement>(selector)
    if (elemento && !elemento.matches(':disabled')) return elemento
  }
  return null
}

/** `pedirFoco` recibe selectores en orden de preferencia; se enfoca el primero que exista y este habilitado. */
export function useFocoPendiente<T extends HTMLElement>() {
  const raiz = useRef<T>(null)
  const pendiente = useRef<string[] | null>(null)

  useEffect(() => {
    if (!pendiente.current || !raiz.current) return
    primeroHabilitado(raiz.current, pendiente.current)?.focus()
    pendiente.current = null
  })

  return { raiz, pedirFoco: (selectores: string[]) => (pendiente.current = selectores) }
}
