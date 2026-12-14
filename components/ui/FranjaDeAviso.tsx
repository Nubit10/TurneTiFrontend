'use client'

/**
 * FRANJA DE AVISO: algo que el administrador debe arreglar, dicho corto.
 *
 * Reemplaza los bloques amarillos que metían una lista entera en una frase
 * ("5 consultorios … : A, B, C, D, E."): se leían mal y ocupaban mucho.
 * Aquí va un ícono (con número si hay cuenta), un título que dice el problema,
 * una línea que dice qué pasa si no se arregla, hasta `maxElementos` nombres
 * como pastillas ("+2 más") y UN botón con la acción.
 *
 * Con `campana`, el ícono vibra de vez en cuando (quieto con movimiento reducido).
 */
import type { Icon } from '@phosphor-icons/react'
import { CaretRight } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'

interface Props {
  icono: Icon
  titulo: string
  descripcion: string
  /** Nombres de lo afectado; se ven los primeros y "+N más". */
  elementos?: string[]
  maxElementos?: number
  /** Número en el globito rojo del ícono. */
  cuenta?: number
  campana?: boolean
  accion: { texto: string; onClick: () => void; ariaLabel?: string }
  className?: string
}

export default function FranjaDeAviso({ icono: Icono, titulo, descripcion, elementos = [], maxElementos = 3, cuenta, campana = false, accion, className }: Props) {
  const visibles = elementos.slice(0, maxElementos)
  const resto = elementos.length - visibles.length
  return (
    <div
      role="status"
      className={cn(
        'group flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 shadow-sm sm:flex-nowrap',
        className,
      )}
    >
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-600 ring-1 ring-amber-200">
        <Icono size={22} weight="fill" aria-hidden className={cn(campana && 'origin-top animate-campana')} />
        {cuenta !== undefined && cuenta > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-amber-50">
            {cuenta > 99 ? '99+' : cuenta}
          </span>
        ) : null}
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-bold text-amber-950">{titulo}</p>
        <p className="text-xs leading-5 text-amber-900/80">{descripcion}</p>
        {visibles.length ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Afectados">
            {visibles.map((nombre) => (
              <li key={nombre} className="max-w-[16rem] truncate rounded-md bg-white px-2 py-0.5 text-xs font-medium text-amber-950 ring-1 ring-amber-200" title={nombre}>
                {nombre}
              </li>
            ))}
            {resto > 0 ? <li className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-amber-800">+{resto} más</li> : null}
          </ul>
        ) : null}
      </div>
      <button
        type="button"
        onClick={accion.onClick}
        aria-label={accion.ariaLabel}
        aria-haspopup="dialog"
        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100 hover:ring-amber-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/50"
      >
        {accion.texto} <CaretRight size={14} weight="bold" aria-hidden />
      </button>
    </div>
  )
}
