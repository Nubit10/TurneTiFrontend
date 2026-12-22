'use client'

/**
 * Nombre y Apellido en grande, con el error junto al campo. Lo usan el
 * registro de Admisiones (SPEC-39) y Entregar turno (SPEC-48).
 */

import type { KeyboardEvent, RefObject } from 'react'
import { cn } from '@/lib/ui'

export default function CampoGrande({
  id,
  etiqueta,
  valor,
  onCambio,
  onKeyDown,
  error,
  campo,
  autoComplete,
  enterKeyHint = 'done',
  disabled = false,
}: {
  id: string
  etiqueta: string
  valor: string
  onCambio: (v: string) => void
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void
  error?: string
  campo: RefObject<HTMLInputElement | null>
  autoComplete: string
  enterKeyHint?: 'next' | 'done'
  disabled?: boolean
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-tinta">
        {etiqueta}
      </label>
      <input
        ref={campo}
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        autoComplete={autoComplete}
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint={enterKeyHint}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'h-14 w-full rounded-xl border-2 bg-white px-4 text-lg text-tinta placeholder:text-slate-400 focus:outline-none focus:ring-4 disabled:opacity-60',
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-200 focus:border-brand-500 focus:ring-brand-100',
        )}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
