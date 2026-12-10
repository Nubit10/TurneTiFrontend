'use client'

/** Un equipo bloqueado ahora: quien, desde donde, hasta cuando y Desbloquear. */
import { LockKey } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import type { BloqueoDeEquipo } from '@/lib/contratos/seguridad'
import { cuentaRegresiva } from '@/lib/seguridad/equipos-bloqueados'
import { hora } from './formato'
import { EtiquetaDeRed, NombreDelEquipo, Pista } from './PiezasDelEquipo'

export function TarjetaDeBloqueo({ bloqueo, ahora, alDesbloquear }: { bloqueo: BloqueoDeEquipo; ahora: number; alDesbloquear: () => void }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-borde bg-superficie p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
            <LockKey size={18} weight="fill" />
          </span>
          <NombreDelEquipo equipo={bloqueo} />
        </div>
        <EtiquetaDeRed equipo={bloqueo} />
      </div>
      {bloqueo.identification ? (
        <p className="text-sm text-tinta-suave">
          Último en entrar aquí: <span className="font-medium text-tinta">{bloqueo.identification}</span>
        </p>
      ) : null}
      <Pista equipo={bloqueo} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-3">
        <p className="text-sm text-tinta">
          Bloqueado hasta las {hora(bloqueo.until)}{' '}
          <span className="font-mono text-tinta-suave" aria-label="Tiempo que falta">
            ({cuentaRegresiva(bloqueo.until, ahora)})
          </span>
        </p>
        <Button variant="secondary" size="sm" onClick={alDesbloquear}>
          Desbloquear
        </Button>
      </div>
    </li>
  )
}
