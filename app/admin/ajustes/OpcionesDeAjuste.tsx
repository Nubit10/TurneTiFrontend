'use client'

/**
 * Elegir UNA de unas pocas opciones, todas a la vista (SPEC-59): en tarjetas
 * (`OpcionesDeAjuste`) o, si basta una palabra, en una fila (`Segmentos`). Son
 * botones de radio de verdad: las flechas del teclado y el lector de pantalla
 * funcionan sin escribir nada.
 */
import { useId, type ReactNode } from 'react'
import type { Icon } from '@phosphor-icons/react'
import { CheckCircle, Circle } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'

export interface OpcionDeAjuste<T extends string> {
  id: T
  titulo: string
  detalle?: string
  icono?: Icon
  /** Una muestra encima del titulo (la imagen de un fondo). */
  muestra?: ReactNode
}

interface OpcionesDeAjusteProps<T extends string> {
  etiqueta: string
  opciones: readonly OpcionDeAjuste<T>[]
  /** `null`: ninguna de estas. */
  elegida: T | null
  alElegir: (id: T) => void
}

export function OpcionesDeAjuste<T extends string>({ etiqueta, opciones, elegida, alElegir }: OpcionesDeAjusteProps<T>) {
  const nombre = useId()
  return (
    <div role="radiogroup" aria-label={etiqueta} className="grid gap-2.5 sm:grid-cols-2">
      {opciones.map((opcion) => {
        const marcada = opcion.id === elegida
        const Icono = opcion.icono
        const Marca = marcada ? CheckCircle : Circle
        return (
          <label
            key={opcion.id}
            className={cn(
              'flex cursor-pointer flex-col gap-3 rounded-xl p-3 ring-1 transition-[background-color,box-shadow] focus-within:ring-2 focus-within:ring-brand-500',
              marcada ? 'bg-brand-50 ring-brand-600' : 'bg-white ring-borde hover:bg-slate-50',
            )}
          >
            <input type="radio" name={nombre} value={opcion.id} checked={marcada} onChange={() => alElegir(opcion.id)} className="sr-only" />
            {opcion.muestra}
            <span className="flex items-center gap-3">
              {Icono ? <Icono size={22} weight={marcada ? 'fill' : 'regular'} aria-hidden className={cn('shrink-0', marcada ? 'text-brand-700' : 'text-slate-500')} /> : null}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-tinta">{opcion.titulo}</span>
                {opcion.detalle ? <span className="block text-xs leading-4 text-tinta-suave">{opcion.detalle}</span> : null}
              </span>
              <Marca size={20} weight={marcada ? 'fill' : 'regular'} aria-hidden className={cn('shrink-0', marcada ? 'text-brand-600' : 'text-slate-300')} />
            </span>
          </label>
        )
      })}
    </div>
  )
}

interface SegmentosProps<T extends string> {
  etiqueta: string
  opciones: readonly { id: T; titulo: ReactNode; etiqueta?: string }[]
  elegida: T
  alElegir: (id: T) => void
  className?: string
}

export function Segmentos<T extends string>({ etiqueta, opciones, elegida, alElegir, className }: SegmentosProps<T>) {
  const nombre = useId()
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('inline-flex max-w-full gap-0.5 rounded-lg bg-slate-200/60 p-0.5', className)}>
      {opciones.map((opcion) => (
        <label
          key={opcion.id}
          className={cn(
            'flex h-8 min-w-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2 text-[13px] font-medium transition-colors focus-within:ring-2 focus-within:ring-brand-500 sm:px-3',
            opcion.id === elegida ? 'bg-white text-tinta shadow-sm' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          <input type="radio" name={nombre} value={opcion.id} checked={opcion.id === elegida} onChange={() => alElegir(opcion.id)} aria-label={opcion.etiqueta} className="sr-only" />
          {opcion.titulo}
        </label>
      ))}
    </div>
  )
}
