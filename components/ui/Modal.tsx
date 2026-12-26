'use client'

import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'
import { bloqueoDeDesplazamiento } from '@/lib/ui/bloqueo-de-desplazamiento'
import { BOTONES_DEL_PIE } from './PasosDeVentana'

type ModalProps = {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  headerIcon?: React.ReactNode
  headerAction?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'
  /** 'lleno': el cuerpo no pone margen ni scroll en escritorio; el contenido arma su propio diseño (p. ej. un menú lateral). */
  cuerpo?: 'normal' | 'lleno'
  /** Sin X, sin Escape y sin cerrar al tocar el fondo: se sale solo con los botones del pie (secretos que no se vuelven a ver). */
  sinCerrar?: boolean
}

const sizes = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-5xl',
  '3xl': 'max-w-6xl',
}

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Ventanas abiertas, de la de abajo a la de arriba. Una ventana puede abrir
 * otra encima (la confirmacion de desvincular un televisor dentro de la ventana
 * de pantallas de Ajustes): Escape y Tab son solo de la de arriba, o Escape
 * cerraria las dos y Tab sacaria el foco de la confirmacion.
 */
const ventanasAbiertas: symbol[] = []

function esLaDeArriba(ventana: symbol) {
  return ventanasAbiertas[ventanasAbiertas.length - 1] === ventana
}

export default function Modal({ open, onClose, title, description, headerIcon, headerAction, children, footer, size = 'md', cuerpo = 'normal', sinCerrar = false }: ModalProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  const sinCerrarRef = useRef(sinCerrar)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
    sinCerrarRef.current = sinCerrar
  }, [onClose, sinCerrar])

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const liberarDesplazamiento = bloqueoDeDesplazamiento.bloquear()
    const estaVentana = Symbol('ventana')
    ventanasAbiertas.push(estaVentana)

    function handleKeyDown(event: KeyboardEvent) {
      if (!esLaDeArriba(estaVentana)) return
      if (event.key === 'Escape') {
        // Un control de dentro ya uso el Escape (cerrar su lista): la ventana
        // sigue abierta. `stopPropagation` no basta: React y esta escucha
        // pueden estar en el mismo nodo (`document`).
        if (!event.defaultPrevented && !sinCerrarRef.current) onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => element.getAttribute('aria-hidden') !== 'true')

      if (!focusable.length) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === dialog || active === first || !dialog.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    const focusFrame = requestAnimationFrame(() => dialogRef.current?.focus())
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      cancelAnimationFrame(focusFrame)
      liberarDesplazamiento()
      document.removeEventListener('keydown', handleKeyDown)
      ventanasAbiertas.splice(ventanasAbiertas.indexOf(estaVentana), 1)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 md:items-center md:p-4">
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        // El fondo se oscurece Y se desenfoca un poco. Oscurecer solo deja la
        // pantalla de atras perfectamente legible compitiendo con el dialogo.
        // Un desenfoque corto la empuja hacia atras sin ocultarla: se sigue
        // viendo DONDE estabas —no es una pantalla nueva, es una capa
        // encima— pero ya no se puede leer, asi que la atencion cae sola en
        // la ventana. Es la diferencia entre tapar y enfocar.
        className="absolute inset-0 cursor-default bg-slate-950/50 backdrop-blur-sm animate-funde"
        onClick={sinCerrar ? undefined : onClose}
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={title ? undefined : 'Ventana de dialogo'}
        tabIndex={-1}
        className={cn(
          // Estilo de las ventanas de CliqCut (pedido del dueño, 8-dic-2026):
          // esquinas amplias, sin borde y sombra profunda.
          'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none animate-ventana-entra md:max-h-[90vh] md:rounded-2xl',
          sizes[size],
        )}
      >
        {/* En el celular el dialogo sale de abajo como una hoja: el tirador lo
            dice sin palabras. Es solo visual; se cierra con la X o el fondo. */}
        <div className="flex shrink-0 justify-center pt-2.5 md:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-slate-300" />
        </div>
        {title ? (
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div className="flex min-w-0 items-start gap-3">
              {headerIcon}
              <div className="min-w-0">
                <h2 id={titleId} className="text-lg font-bold leading-7 tracking-[-0.01em] text-slate-900">{title}</h2>
                {description ? <p id={descriptionId} className="mt-1 text-[13px] leading-5 text-slate-500">{description}</p> : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerAction}
              {sinCerrar ? null : <button onClick={onClose} className="-mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 active:scale-[.96]" aria-label="Cerrar">
                <X size={20} />
              </button>}
            </div>
          </header>
        ) : null}
        {/* The body owns the only mobile scroll. Variable-height headers and optional
            footers stay visible without relying on a hard-coded header height. */}
        {/* Sin contenido (una confirmacion de una sola linea) no queda un hueco vacio entre cabecera y pie. */}
        {children ? (
          <div
            className={cn(
              'custom-scrollbar relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden',
              cuerpo === 'lleno' ? 'lg:flex lg:flex-col lg:overflow-hidden' : 'px-6 py-5',
            )}
          >
            {children}
          </div>
        ) : null}
        {footer ? (
          <footer className={cn('flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 bg-white px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 md:pb-4', BOTONES_DEL_PIE)}>
            {footer}
          </footer>
        ) : null}
      </section>
    </div>,
    document.body,
  )
}
