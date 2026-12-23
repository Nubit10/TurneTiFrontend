'use client'

/**
 * La simulacion como se ve en el televisor, sobre toda la ventana (SPEC-62). La
 * simulacion sigue corriendo debajo: aqui solo se ve mas grande, con sus mandos en
 * una franja que se puede quitar para mirar la pantalla limpia.
 */
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EyeSlash, Megaphone, Pause, Play, X } from '@phosphor-icons/react'
import Cartelera from '@/app/pantalla/Cartelera'
import { useCapaCompleta } from '@/app/pantalla/useCapaCompleta'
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
  const [conMandos, setConMandos] = useState(true)
  useCapaCompleta(franja, alCerrar)
  return createPortal(
    // Con los mandos ocultos, tocar la pantalla los trae de vuelta.
    <div role="dialog" aria-modal="true" aria-label="Simulación en pantalla completa" className="fixed inset-0 bg-slate-900" style={{ zIndex: 200 }} onClick={conMandos ? undefined : () => setConMandos(true)}>
      <Cartelera {...cartelera} controles={null} />
      <div
        ref={franja}
        hidden={!conMandos}
        // En linea a proposito: queda encima de la cartelera, que pinta en vmin y capas propias.
        style={{ zIndex: 210, bottom: 16, background: 'rgba(15, 23, 42, 0.88)' }}
        className={conMandos ? 'fixed left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 text-white shadow-xl backdrop-blur' : undefined}
      >
        <button type="button" onClick={alAlternar} autoFocus className={`${MANDO} bg-white text-slate-900 hover:bg-slate-100`}>
          {corriendo ? <Pause size={15} weight="fill" aria-hidden /> : <Play size={15} weight="fill" aria-hidden />}
          {corriendo ? 'Pausar' : 'Continuar'}
        </button>
        <button type="button" onClick={alLlamar} disabled={!hayAQuienLlamar} className={`${MANDO} text-white/90 hover:bg-white/10`}>
          <Megaphone size={16} weight="fill" aria-hidden />
          Llamar ahora
        </button>
        <button type="button" onClick={() => setConMandos(false)} className={`${MANDO} text-white/90 hover:bg-white/10`}>
          <EyeSlash size={16} weight="bold" aria-hidden />
          Ocultar botones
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
