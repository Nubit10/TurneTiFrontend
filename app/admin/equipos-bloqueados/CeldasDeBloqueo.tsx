'use client'

/**
 * Las celdas que identifican un equipo, bloqueado o con intentos fallidos:
 * que equipo, de que red y quien era.
 *
 * "Despues entro" va destacado y antes que "Parece": que el mismo navegador
 * acierte el PIN luego es casi seguro el mismo medico; el parecido del PIN es
 * solo una pista y se rotula asi.
 */
import { Badge } from '@/components/ui/Badge'
import { TONO_DE_RED } from '@/lib/seguridad/tono-de-red'
import type { EquipoVisto, IntentoVisto } from './useEquiposBloqueados'

const formatoMomento = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})
const formatoHora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false })

export const momento = (iso: string) => formatoMomento.format(new Date(iso))
const hora = (iso: string) => formatoHora.format(new Date(iso))

export function CeldaEquipo({ bloqueo }: { bloqueo: EquipoVisto }) {
  return (
    <td className="px-4 py-3">
      <p className="font-medium text-slate-900">{bloqueo.equipo}</p>
      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        Código del navegador <Badge tone="blue">{bloqueo.codigo}</Badge>
      </p>
    </td>
  )
}

export function CeldaOrigen({ bloqueo, cantidadIps }: { bloqueo: EquipoVisto; cantidadIps?: number }) {
  return (
    <td className="px-4 py-3">
      <Badge tone={TONO_DE_RED[bloqueo.red]}>{bloqueo.ubicacion}</Badge>
      <p className="mt-1 font-mono text-xs text-slate-500">
        {bloqueo.ip ?? 'IP desconocida'}
        {cantidadIps !== undefined && cantidadIps > 1 ? <span className="font-sans"> · {cantidadIps} IPs</span> : null}
      </p>
    </td>
  )
}

export function CeldaQuienEra({ bloqueo, despuesEntro }: { bloqueo: EquipoVisto; despuesEntro?: IntentoVisto['despuesEntro'] }) {
  return (
    <td className="px-4 py-3 text-slate-600">
      {despuesEntro ? (
        <p className="font-semibold text-emerald-800">
          Después entró: {despuesEntro.nombre} a las {hora(despuesEntro.cuando)}
        </p>
      ) : null}
      {bloqueo.parecidoA ? <p className="text-amber-800">Parece: {bloqueo.parecidoA} (pista)</p> : null}
      <p className="text-xs text-slate-500">Último que entró: {bloqueo.identificacion ?? 'No se sabe'}</p>
    </td>
  )
}
