'use client'

/**
 * Un control segmentado: una sola fila de opciones donde la elegida se
 * marca en blanco con borde gris (spec de rediseño: el mismo segmentado de las pestañas). Lo usan los periodos de Reportes e Historial y la voz de Ajustes.
 */
import { cn } from '@/lib/ui'

export type OpcionSegmentada<V extends string> = { valor: V; texto: string }

type ControlSegmentadoProps<V extends string> = {
  opciones: readonly OpcionSegmentada<V>[]
  valor: V
  alElegir: (valor: V) => void
  etiqueta: string
  className?: string
}

export function ControlSegmentado<V extends string>({ opciones, valor, alElegir, etiqueta, className }: ControlSegmentadoProps<V>) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-200/60 p-1', className)}>
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => alElegir(opcion.valor)}
            className={cn(
              'whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors duration-150 ease-out',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60',
              activo
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900',
            )}
          >
            {opcion.texto}
          </button>
        )
      })}
    </div>
  )
}
