'use client'

/**
 * Escribir el PIN SIN HACER CLIC: el teclado fisico (y el numerico) escribe
 * en las casillas apenas carga la pantalla, aunque el foco se haya ido (un
 * clic en blanco, un error). Es el respaldo del campo real con `autoFocus`.
 *
 * `esPropia` deja pasar las teclas que ya atiende el campo real: si no, cada
 * digito se escribiria dos veces. Con `activo` en false (enviando, o el equipo
 * bloqueado) no hace nada.
 */
import { useEffect, useRef } from 'react'
import { accionDeTecla } from './teclas'

export interface OpcionesDeTeclado {
  activo: boolean
  alEscribir: (digito: string) => void
  alBorrar: () => void
  esPropia?: (evento: KeyboardEvent) => boolean
}

export function useTecladoFisico(opciones: OpcionesDeTeclado): void {
  // En una ref: el listener se pone una sola vez y siempre ve lo ultimo.
  const actuales = useRef(opciones)
  useEffect(() => {
    actuales.current = opciones
  })

  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const { activo, alEscribir, alBorrar, esPropia } = actuales.current
      if (!activo || evento.defaultPrevented || esPropia?.(evento)) return
      const accion = accionDeTecla(evento)
      if (!accion) return
      evento.preventDefault()
      if (accion.tipo === 'digito') alEscribir(accion.digito)
      else alBorrar()
    }
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [])
}
