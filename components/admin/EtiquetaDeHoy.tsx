/**
 * La fecha de hoy, fija, en las pantallas de catalogo que solo miran hoy
 * (Profesionales, Consultorios, Servicios).
 *
 * Sin flechas ni calendario a proposito: esas pantallas responden "que trabaja
 * hoy". Lo de dias anteriores se consulta en Historial (`/admin/historial`).
 */

import { CalendarBlank } from '@phosphor-icons/react/dist/ssr'
import { fechaLarga } from '@/lib/api/dia-elegido'

export function EtiquetaDeHoy({ fecha }: { fecha: string }) {
  return (
    <span className="flex h-10 items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3">
      <CalendarBlank size={16} className="shrink-0 text-slate-400" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight first-letter:uppercase tracking-[-0.012em] text-slate-900">
          {fechaLarga(fecha)}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-slate-500"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Agenda de hoy</span>
      </span>
    </span>
  )
}
