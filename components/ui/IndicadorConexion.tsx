'use client'

/**
 * Semaforo de la conexion de eventos en vivo.
 *
 * Estas pantallas se dejan abiertas toda la jornada y se actualizan solas: si
 * la conexion se cae, lo que se ve deja de ser cierto sin que nada lo delate.
 * Este indicador es el que avisa que hay que desconfiar de lo que hay en
 * pantalla, antes de que alguien llame a un paciente que ya se fue.
 */

import { cn } from '@/lib/ui'
import type { EstadoConexionEnVivo } from '@/lib/hooks'

const APARIENCIA: Record<EstadoConexionEnVivo, { texto: string; caja: string; punto: string }> = {
  'en-vivo': { texto: 'EN VIVO', caja: 'bg-emerald-100 text-emerald-700', punto: 'bg-emerald-500' },
  reconectando: { texto: 'RECONECTANDO', caja: 'bg-red-100 text-red-700', punto: 'bg-red-500' },
}

/** En la cartelera de la sala (SPEC-24): grande y en palabras del paciente. */
const TEXTO_EN_LA_SALA: Record<EstadoConexionEnVivo, string> = {
  'en-vivo': 'Pantalla conectada',
  reconectando: 'Reconectando',
}

export function IndicadorConexion({
  estado,
  className,
  enLaSala = false,
}: {
  estado: EstadoConexionEnVivo
  className?: string
  enLaSala?: boolean
}) {
  const { texto, caja, punto } = APARIENCIA[estado]

  if (enLaSala) {
    return (
      <span
        role="status"
        className={cn(
          'inline-flex items-center gap-[1.2vmin] whitespace-nowrap rounded-full px-[2.2vmin] py-[1.1vmin] text-[clamp(0.9rem,2.3vmin,1.7rem)] font-semibold',
          estado === 'en-vivo' ? 'bg-emerald-100 text-slate-900' : 'bg-red-100 text-red-800',
          className,
        )}
      >
        <span aria-hidden="true" className={cn('h-[1.8vmin] w-[1.8vmin] rounded-full', punto)} />
        {TEXTO_EN_LA_SALA[estado]}
      </span>
    )
  }

  return (
    <span
      role="status"
      className={cn('inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium', caja, className)}
    >
      <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', punto)} />
      {texto}
    </span>
  )
}
