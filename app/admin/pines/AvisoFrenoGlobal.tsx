'use client'

/**
 * Aviso al administrador: salto el freno de todo el servidor del PIN de los
 * medicos (alguien esta probando PIN desde muchos equipos). Mientras dure, los
 * navegadores nuevos no pueden intentarlo; los que ya entraron antes, si.
 */
import { Warning } from '@phosphor-icons/react'
import { horaColombiana } from '@/app/pantalla/Reloj'

export interface FrenoGlobal {
  /** Hasta cuando (ISO). */
  hasta: string
}

export default function AvisoFrenoGlobal({ freno }: { freno: FrenoGlobal }) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <div className="space-y-1">
        <p className="font-semibold">Hay demasiados PIN equivocados: la entrada desde equipos nuevos esta frenada.</p>
        <p>
          Hasta las {horaColombiana(new Date(freno.hasta))}, solo pueden entrar los
          medicos desde equipos donde ya entraron antes. Si nadie del hospital esta probando PIN, alguien de fuera
          lo esta intentando: revisa el registro de actividad.
        </p>
      </div>
    </div>
  )
}
