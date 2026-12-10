'use client'

/**
 * Lo que identifica un equipo en "Equipos bloqueados": que equipo, de que red
 * y la pista de quien era. Nunca hay PIN.
 */
import { Badge } from '@/components/ui/Badge'
import { TONO_DE_RED } from '@/lib/seguridad/tono-de-red'
import { nombreDeLaPuerta } from '@/lib/seguridad/equipos-bloqueados'
import type { EntradaDespues, EquipoDelIntento } from '@/lib/contratos/seguridad'
import { hora } from './formato'

export function NombreDelEquipo({ equipo }: { equipo: EquipoDelIntento }) {
  return (
    <div className="min-w-0">
      <p className="font-medium text-tinta">{equipo.device}</p>
      <p className="text-xs text-tinta-suave">
        {nombreDeLaPuerta(equipo.gate)} <span className="font-mono font-semibold text-tinta">{equipo.code}</span>
      </p>
    </div>
  )
}

export function EtiquetaDeRed({ equipo }: { equipo: EquipoDelIntento }) {
  return <Badge tone={TONO_DE_RED[equipo.network]}>{equipo.location}</Badge>
}

export function Pista({ equipo }: { equipo: EquipoDelIntento }) {
  if (!equipo.looksLike) return null
  return (
    <p className="text-sm text-amber-800">
      Los PIN se parecían al de <span className="font-semibold">{equipo.looksLike}</span>
      <span className="block text-xs text-tinta-suave">Es una pista, no una prueba.</span>
    </p>
  )
}

export function DespuesEntro({ entrada }: { entrada: EntradaDespues | null }) {
  if (!entrada) return null
  return (
    <p className="text-sm font-semibold text-emerald-800">
      Después entró {entrada.name} a las {hora(entrada.at)}
    </p>
  )
}
