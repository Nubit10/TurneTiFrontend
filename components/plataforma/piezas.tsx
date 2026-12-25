'use client'

/** Lo que se repite en las pantallas del dueño de Turnetix (SPEC-67). */
import type { Icon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import type { EstadoDelCliente } from '@/lib/contratos/plataforma'
import { ESTADO_DEL_CLIENTE } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'

export function EtiquetaDeEstado({ estado, className }: { estado: EstadoDelCliente; className?: string }) {
  const { nombre, tono, ayuda } = ESTADO_DEL_CLIENTE[estado]
  return (
    <span title={ayuda} className={cn('inline-flex', className)}>
      <Badge tone={tono}>{nombre}</Badge>
    </span>
  )
}

export function Falla({ icono, titulo, error, alReintentar }: { icono: Icon; titulo: string; error: string; alReintentar: () => void }) {
  return (
    <div className="p-5">
      <EmptyState
        icon={icono}
        title={titulo}
        description={error}
        action={
          <Button variant="secondary" onClick={alReintentar}>
            Reintentar
          </Button>
        }
      />
    </div>
  )
}

/** Una linea «rotulo … valor» de una ficha. Vacia se dice, no se esconde. */
export function Dato({ etiqueta, children, fuerte = false }: { etiqueta: string; children: React.ReactNode; fuerte?: boolean }) {
  const vacio = children === null || children === undefined || children === ''
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-[13px] text-slate-500">{etiqueta}</dt>
      <dd className={cn('min-w-0 break-words text-right text-sm tabular-nums', fuerte ? 'font-semibold text-slate-900' : 'font-medium text-slate-800', vacio && 'font-normal text-slate-400')}>
        {vacio ? 'Sin dato' : children}
      </dd>
    </div>
  )
}

/** Cuanto va de un total, con sus dos cifras a la vista. Un solo color: es una parte, no una alarma. */
export function Medidor({ etiqueta, valor, total, ayuda }: { etiqueta: string; valor: number; total: number; ayuda?: string }) {
  const parte = total > 0 ? Math.min(100, Math.round((valor / total) * 100)) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-700">{etiqueta}</p>
        <p className="shrink-0 text-[13px] tabular-nums text-slate-500">
          <span className="font-semibold text-slate-900">{valor}</span> de {total}
        </p>
      </div>
      <div
        role="meter"
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={valor}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100"
      >
        <span className="block h-full rounded-full bg-brand-600 transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${parte}%` }} />
      </div>
      {ayuda ? <p className="mt-1 text-xs text-slate-500">{ayuda}</p> : null}
    </div>
  )
}

/** Mientras carga una pagina entera: bloques del tamaño de lo que viene. */
export function CargandoPanel({ cifras = 4 }: { cifras?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando información" className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cifras }, (_, i) => (
          <div key={i} className="h-[132px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white xl:col-span-2" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  )
}
