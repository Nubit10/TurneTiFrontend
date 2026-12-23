'use client'

/**
 * La simulacion como se ve en el televisor, sobre toda la ventana (SPEC-62). La
 * simulacion sigue corriendo debajo: aqui solo se ve mas grande, con sus mandos en
 * una franja que se va sola a los 3 segundos sin mover el raton: quieta tapaba el
 * nombre de la ultima tarjeta. Vuelve al moverlo, tocar la pantalla o usar el teclado.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Megaphone, Pause, Play, X } from '@phosphor-icons/react'
import Cartelera from '@/app/pantalla/Cartelera'
import { useCapaCompleta } from '@/app/pantalla/useCapaCompleta'
import { vigilarElCursor } from '@/lib/pantallas/cursor-en-reposo'
import { cn } from '@/lib/ui'
import type { ComponentProps } from 'react'

interface PantallaCompletaProps {
  cartelera: Omit<ComponentProps<typeof Cartelera>, 'controles' | 'enMiniatura'>
  corriendo: boolean
  alAlternar: () => void
  alLlamar: () => void
  hayAQuienLlamar: boolean
  alCerrar: () => void
}

const MANDO = 'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40'

export function PantallaCompleta({ cartelera, corriendo, alAlternar, alLlamar, hayAQuienLlamar, alCerrar }: PantallaCompletaProps) {
  const franja = useRef<HTMLDivElement>(null)
  const [enReposo, setEnReposo] = useState(false)
  // Cada toque o tecla vuelve a contar los 3 segundos.
  const [gestos, setGestos] = useState(0)
  useEffect(() => vigilarElCursor(window, setEnReposo), [gestos])
  const despertar = () => {
    setEnReposo(false)
    setGestos((n) => n + 1)
  }
  useCapaCompleta(franja, alCerrar)
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Simulación en pantalla completa"
      className="fixed inset-0 bg-slate-900"
      style={{ zIndex: 200, cursor: enReposo ? 'none' : undefined }}
      onPointerDown={despertar}
      onKeyUp={despertar}
    >
      <Cartelera {...cartelera} controles={null} />
      <div
        ref={franja}
        // A la derecha, sobre el video: al centro tapaba el nombre de la ultima tarjeta. En linea a
        // proposito: queda encima de la cartelera, que pinta en vmin y capas propias.
        style={{ zIndex: 210, bottom: 16, background: 'rgba(15, 23, 42, 0.88)' }}
        className={cn(
          'fixed right-6 flex items-center gap-1.5 rounded-full p-1.5 text-white shadow-xl backdrop-blur transition-opacity duration-300',
          enReposo && 'pointer-events-none opacity-0',
        )}
      >
        <button type="button" onClick={alAlternar} autoFocus className={`${MANDO} bg-white text-slate-900 hover:bg-slate-100`}>
          {corriendo ? <Pause size={15} weight="fill" aria-hidden /> : <Play size={15} weight="fill" aria-hidden />}
          {corriendo ? 'Pausar' : 'Continuar'}
        </button>
        <button type="button" onClick={alLlamar} disabled={!hayAQuienLlamar} className={`${MANDO} text-white/90 hover:bg-white/10`}>
          <Megaphone size={16} weight="fill" aria-hidden />
          Llamar ahora
        </button>
        <button type="button" onClick={alCerrar} className={`${MANDO} text-white/90 hover:bg-white/10`}>
          <X size={15} weight="bold" aria-hidden />
          Salir
        </button>
      </div>
    </div>,
    document.body,
  )
}
