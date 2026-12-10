'use client'

/**
 * Piezas comunes de Ajustes (SPEC-27): las filas del indice, la cabecera de
 * una seccion abierta, la tarjeta de cada grupo de campos y la barra de
 * guardado que aparece solo con cambios sin guardar.
 */
import type { ReactNode } from 'react'
import { ArrowLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { cn } from '@/lib/ui'

/** Un grupo del indice: su nombre arriba y sus opciones en una tarjeta. */
export function GrupoDelIndice({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--sombra-sm)]">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{titulo}</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">{descripcion}</p>
      </div>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  )
}

type OpcionProps = {
  icono: ReactNode
  titulo: string
  detalle: string
  /** Gris: lo que esta apagado se nota sin leer. */
  apagado?: boolean
  onClick: () => void
}

/** Una fila del indice: abre su seccion en la misma pagina. */
export function OpcionDelIndice({ icono, titulo, detalle, apagado, onClick }: OpcionProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
      >
        <span
          className={cn(
            'grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200',
            apagado ? 'bg-slate-50 text-slate-300' : 'bg-white text-slate-500',
          )}
        >
          {icono}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-slate-900">{titulo}</span>
          <span className="mt-0.5 block text-xs leading-5 text-slate-500">{detalle}</span>
        </span>
        <CaretRight size={16} weight="bold" className="shrink-0 text-slate-300" aria-hidden="true" />
      </button>
    </li>
  )
}

/** Arriba de una seccion abierta: volver al indice, titulo, para que sirve y una accion. */
export function CabeceraDeSeccion({
  titulo,
  descripcion,
  alVolver,
  accion,
}: {
  titulo: string
  descripcion: string
  alVolver: () => void
  accion?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <button
          type="button"
          onClick={alVolver}
          className="mb-2 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-brand-700 transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft size={15} weight="bold" aria-hidden="true" />
          Ajustes
        </button>
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900 sm:text-2xl">{titulo}</h1>
        <p className="mt-1 text-sm text-slate-500">{descripcion}</p>
      </div>
      {accion ? <div className="shrink-0">{accion}</div> : null}
    </div>
  )
}

/** Un grupo de campos de una seccion, con su titulo y, si guarda aparte, su pie. */
export function TarjetaDeAjuste({
  titulo,
  descripcion,
  children,
  pie,
  accion,
  className,
}: {
  titulo: string
  descripcion?: string
  children: ReactNode
  pie?: ReactNode
  accion?: ReactNode
  className?: string
}) {
  return (
    <Card padded={false} className={className}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{titulo}</CardTitle>
          {descripcion ? <CardDescription>{descripcion}</CardDescription> : null}
        </div>
        {accion}
      </CardHeader>
      <CardContent>{children}</CardContent>
      {pie ? <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-[inherit] border-t border-slate-200 bg-slate-50/60 px-6 py-3">{pie}</div> : null}
    </Card>
  )
}

/**
 * Pegada abajo de la pagina, solo con cambios sin guardar: dice que hay
 * cambios y deja descartarlos o guardarlos. Un solo "Guardar" para todo lo
 * que el servidor guarda junto.
 */
export function BarraDeGuardado({
  visible,
  guardando,
  bloqueo,
  alDescartar,
  alGuardar,
}: {
  visible: boolean
  guardando: boolean
  /** Lo que impide guardar, dicho al usuario; null si se puede. */
  bloqueo: string | null
  alDescartar: () => void
  alGuardar: () => void
}) {
  if (!visible) return null
  return (
    <div className="sticky bottom-4 z-20 mt-6">
      <div
        role="region"
        aria-label="Cambios sin guardar"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 px-5 py-3 shadow-[0_8px_30px_rgba(15,23,42,0.12)] backdrop-blur sm:flex-row sm:items-center sm:justify-between"
      >
        <p className={cn('text-sm', bloqueo ? 'font-medium text-amber-800' : 'text-slate-600')}>
          {bloqueo ?? 'Tienes cambios sin guardar.'}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={alDescartar} disabled={guardando}>
            Descartar
          </Button>
          <Button onClick={alGuardar} loading={guardando} disabled={bloqueo !== null}>
            Guardar cambios
          </Button>
        </div>
      </div>
    </div>
  )
}
