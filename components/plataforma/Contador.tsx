'use client'

/** «− 1 +»: una cantidad pequeña que se cambia de a uno, sin escribir (SPEC-79). */
import { Minus, Plus } from '@phosphor-icons/react'

const PASO =
  'grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40'

export function Contador({
  valor,
  alCambiar,
  de,
  min = 0,
  max = 99,
  campo,
}: {
  valor: number
  alCambiar: (valor: number) => void
  /** De que es la cuenta, para el lector de pantalla: «televisores de Sede Norte». */
  de: string
  min?: number
  max?: number
  campo?: string
}) {
  return (
    <span role="group" aria-label={de} data-campo={campo} className="inline-flex items-center gap-1">
      <button type="button" className={PASO} disabled={valor <= min} onClick={() => alCambiar(valor - 1)} aria-label={`Quitar uno de ${de}`}>
        <Minus size={14} weight="bold" aria-hidden="true" />
      </button>
      <span aria-live="polite" className="w-9 text-center text-base font-semibold tabular-nums text-slate-900">
        {valor}
      </span>
      <button type="button" className={PASO} disabled={valor >= max} onClick={() => alCambiar(valor + 1)} aria-label={`Agregar uno a ${de}`}>
        <Plus size={14} weight="bold" aria-hidden="true" />
      </button>
    </span>
  )
}
