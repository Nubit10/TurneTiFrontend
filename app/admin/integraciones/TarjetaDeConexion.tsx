'use client'

/** Una conexion: nombre, Activa/Apagada, llave (solo su comienzo), permisos, uso y webhook. */
import {
  ArrowsClockwise,
  DotsThree,
  Key,
  ListChecks,
  LockSimple,
  PaperPlaneTilt,
  PencilSimple,
  PlugsConnected,
  Trash,
  WebhooksLogo,
} from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Interruptor } from '@/components/admin/Campos'
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { Integracion } from '@/lib/contratos/integraciones'
import { estadoDeUso, estadoDelWebhook, ordenarPermisos, textoDelPermiso, urlAcortada, type Tono } from '@/lib/integraciones/panel'
import { cn } from '@/lib/ui'

export type AccionDeConexion =
  | 'editar'
  | 'probar'
  | 'entregas'
  | 'rotar-llave'
  | 'rotar-entrada'
  | 'rotar-webhook'
  | 'borrar'

type Props = {
  conexion: Integracion
  ahora: number
  probando: boolean
  alActivar: (activa: boolean) => Promise<void>
  alAccion: (accion: AccionDeConexion) => void
}

const PUNTO: Record<Tono, string> = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  slate: 'bg-slate-300',
}

export default function TarjetaDeConexion({ conexion, ahora, probando, alActivar, alAccion }: Props) {
  const uso = estadoDeUso(conexion, ahora)
  const webhook = estadoDelWebhook(conexion)
  const permisos = ordenarPermisos(conexion.scopes)
  const otros = conexion.scopes.filter((s) => !permisos.includes(s as never))

  return (
    <article className={cn('rounded-xl border border-borde bg-superficie p-5 shadow-[var(--sombra-sm)]', !conexion.isActive && 'bg-slate-50/60')}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className={cn('truncate text-lg font-semibold tracking-[-0.01em]', conexion.isActive ? 'text-tinta' : 'text-slate-500')}>{conexion.name}</h3>
          <p
            className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600"
            title="Por seguridad la llave completa solo se ve al crearla o rotarla"
          >
            <LockSimple size={12} weight="bold" aria-hidden />
            {conexion.keyPrefix}…
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn('text-xs font-medium', conexion.isActive ? 'text-emerald-700' : 'text-slate-500')}>{conexion.isActive ? 'Activa' : 'Apagada'}</span>
          <Interruptor activo={conexion.isActive} onChange={alActivar} etiqueta={`${conexion.isActive ? 'Apagar' : 'Encender'} ${conexion.name}`} />
          <MenuDeAcciones conexion={conexion} alAccion={alAccion} />
        </div>
      </header>

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Permisos">
        {[...permisos, ...otros].map((p) => (
          <li key={p} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-700" title={p}>
            {textoDelPermiso(p)}
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
        <Fila icono={<PlugsConnected size={16} />} titulo="Conexión">
          <span className="inline-flex items-center gap-2">
            <span className={cn('h-2 w-2 rounded-full', PUNTO[uso.tono])} aria-hidden />
            {uso.texto}
          </span>
          {conexion.websocketConnections > 0 ? <Badge tone="green">WebSocket conectado ({conexion.websocketConnections})</Badge> : null}
        </Fila>
        <Fila icono={<WebhooksLogo size={16} />} titulo="Webhook">
          {webhook && conexion.webhook.url ? (
            <>
              <span className="truncate font-mono text-xs text-slate-600" title={conexion.webhook.url}>
                {urlAcortada(conexion.webhook.url)}
              </span>
              <span className={cn('inline-flex items-center gap-1.5', webhook.tono === 'red' ? 'text-red-700' : webhook.tono === 'amber' ? 'text-amber-700' : 'text-emerald-700')}>
                <span className={cn('h-2 w-2 rounded-full', PUNTO[webhook.tono])} aria-hidden />
                {webhook.texto}
              </span>
              {conexion.webhook.disabled ? (
                <Button size="sm" variant="secondary" loading={probando} onClick={() => alAccion('probar')}>
                  Probar y reactivar
                </Button>
              ) : null}
            </>
          ) : (
            <span className="text-slate-500">Sin webhook (recibe eventos por WebSocket o consulta)</span>
          )}
        </Fila>
      </dl>
    </article>
  )
}

function Fila({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <dt className="flex w-28 shrink-0 items-center gap-1.5 text-slate-500">
        {icono}
        {titulo}
      </dt>
      <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 text-slate-800">{children}</dd>
    </div>
  )
}

function MenuDeAcciones({ conexion, alAccion }: { conexion: Integracion; alAccion: (a: AccionDeConexion) => void }) {
  const conWebhook = Boolean(conexion.webhook.url)
  const opcion = (accion: AccionDeConexion, icono: ReactNode, texto: string, opciones: { peligro?: boolean; apagada?: boolean; ayuda?: string } = {}) => (
    <PopoverClose asChild key={accion}>
      <button
        type="button"
        disabled={opciones.apagada}
        title={opciones.ayuda}
        onClick={() => alAccion(accion)}
        className={cn(
          'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40',
          opciones.peligro ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100',
        )}
      >
        {icono}
        {texto}
      </button>
    </PopoverClose>
  )
  const sinWebhook = { apagada: !conWebhook, ayuda: conWebhook ? undefined : 'Esta conexión no tiene webhook' }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={`Más acciones de ${conexion.name}`}>
          <DotsThree size={20} weight="bold" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1">
        {opcion('editar', <PencilSimple size={16} />, 'Editar')}
        {opcion('probar', <PaperPlaneTilt size={16} />, 'Probar webhook', sinWebhook)}
        {opcion('entregas', <ListChecks size={16} />, 'Ver entregas', sinWebhook)}
        <div className="my-1 border-t border-slate-100" />
        {opcion('rotar-llave', <Key size={16} />, 'Rotar llave')}
        {opcion('rotar-entrada', <ArrowsClockwise size={16} />, 'Rotar secreto de entrada')}
        {opcion('rotar-webhook', <ArrowsClockwise size={16} />, 'Rotar secreto del webhook', sinWebhook)}
        <div className="my-1 border-t border-slate-100" />
        {opcion('borrar', <Trash size={16} />, 'Borrar', { peligro: true })}
      </PopoverContent>
    </Popover>
  )
}
