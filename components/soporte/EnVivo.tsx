/** Lo de ahora mismo en el chat (SPEC-71): si hay alguien del otro lado y si esta escribiendo. */
import { cn } from '@/lib/utils'
import estilos from './soporte.module.css'

function Puntos({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn(estilos.puntos, className)}>
      <i />
      <i />
      <i />
    </span>
  )
}

/** Junto al nombre: «En línea» o «Escribiendo…». Sin nadie, lo que se diga en `ausente`. */
export function EstadoDelOtro({ enLinea, escribiendo, ausente = null }: { enLinea: boolean; escribiendo: boolean; ausente?: string | null }) {
  if (escribiendo) return <span className="font-semibold text-emerald-700">Escribiendo…</span>
  if (!enLinea) return ausente ? <span>{ausente}</span> : null
  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
      <span aria-hidden="true" className={cn(estilos.enLinea, 'h-2 w-2 rounded-full bg-emerald-500')} />
      En línea
    </span>
  )
}

/** Al final de la conversacion, donde va a salir el mensaje. */
export function BurbujaEscribiendo({ quien }: { quien: string }) {
  return (
    <div className={cn(estilos.aparece, 'mt-2 flex flex-col items-start')}>
      <span className="mb-1 px-1 text-xs font-medium text-tinta-suave">{quien} está escribiendo</span>
      <span className="rounded-2xl rounded-bl-md border border-borde bg-superficie px-4 py-3.5">
        <Puntos />
      </span>
    </div>
  )
}
