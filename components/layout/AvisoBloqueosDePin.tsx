'use client'

/**
 * Aviso al administrador: un navegador de medico se bloqueo por escribir mal
 * el PIN 4 veces seguidas (5 minutos). Lee `GET /blocked-devices` cada 20 s,
 * igual que la pagina "Equipos bloqueados" (SPEC-20), y se puede desbloquear
 * desde aqui.
 *
 * Va en el marco del panel (`AppShell`), arriba de cualquier pantalla, para
 * que se vea donde este el administrador.
 */
import Link from 'next/link'
import { LockKey } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useBloqueosActivos } from '@/components/seguridad/useBloqueosActivos'
import { cuentaRegresiva } from '@/lib/seguridad/equipos-bloqueados'
import { TONO_DE_RED } from '@/lib/seguridad/tono-de-red'
import { horaColombiana } from '@/app/pantalla/Reloj'
import type { RolUsuario } from '@/lib/usuarios/types'
import type { BloqueoDeEquipo } from '@/lib/contratos/seguridad'

/**
 * Solo el administrador ve y desbloquea equipos (decision del hospital), aunque
 * un operador tenga asignada "PIN de medicos". La demostracion no ve equipos reales.
 */
export function veBloqueosDePin(rol: RolUsuario, demostracion: boolean): boolean {
  return rol === 'ADMINISTRADOR' && !demostracion
}

function FilaDeBloqueo({ bloqueo, ahora, alDesbloquear }: { bloqueo: BloqueoDeEquipo; ahora: number; alDesbloquear: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2">
      <div className="space-y-1">
        <p>
          <span className="font-semibold">{bloqueo.device}</span> · Navegador <span className="font-mono">{bloqueo.code}</span>:
          bloqueado hasta las {horaColombiana(new Date(bloqueo.until))} ({cuentaRegresiva(bloqueo.until, ahora)}).
        </p>
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={TONO_DE_RED[bloqueo.network]}>{bloqueo.location}</Badge>
          {bloqueo.identification ? <span>Último en entrar aquí: {bloqueo.identification}</span> : null}
          {bloqueo.looksLike ? <span className="font-semibold">· Los PIN se parecían al de {bloqueo.looksLike} (pista)</span> : null}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={alDesbloquear}>
        Desbloquear
      </Button>
    </li>
  )
}

export default function AvisoBloqueosDePin() {
  const { bloqueos, ahora, desbloquear } = useBloqueosActivos({ avisarNuevos: true, silencioso: true })
  if (!bloqueos || bloqueos.length === 0) return null
  return (
    <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      <LockKey size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-semibold">Hay equipos bloqueados por escribir mal el PIN 4 veces seguidas.</p>
        <p>Se desbloquean solos a los 5 minutos. Si sabes quién es y ya tiene el PIN correcto, desbloquéalo ahora.</p>
        <ul className="space-y-2">
          {bloqueos.map((bloqueo) => (
            <FilaDeBloqueo key={bloqueo.id} bloqueo={bloqueo} ahora={ahora} alDesbloquear={() => void desbloquear(bloqueo.id)} />
          ))}
        </ul>
        <Link href="/admin/equipos-bloqueados" className="inline-block font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950">
          Ver equipos bloqueados
        </Link>
      </div>
    </div>
  )
}
