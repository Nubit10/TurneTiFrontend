'use client'

/**
 * Aviso al administrador: un navegador de medico o un televisor se bloqueo
 * por PIN equivocados seguidos (4 fallos, 5 minutos; decision del hospital,
 * oct. 2026). Se puede desbloquear antes con un boton. Ver
 * `app/api/seguridad/bloqueos-de-pin`.
 *
 * Va en el marco del panel (`AppShell`), arriba de cualquier pantalla, para
 * que se vea donde este el administrador. No usa el canal en vivo a proposito:
 * ese canal llega a los televisores de la sala, y un bloqueo lleva la IP y el
 * nombre del medico. Se relee cada 20 segundos; un bloqueo dura 5 minutos.
 */
import { useCallback, useRef, useState } from 'react'
import Link from 'next/link'
import { LockKey } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { MS_RELECTURA_BLOQUEOS, useRelecturaPeriodica } from '@/lib/hooks'
import { horaColombiana } from '@/app/pantalla/Reloj'
import type { RolUsuario } from '@/lib/usuarios/types'
import type { PuertaConBloqueo } from '@/lib/contratos/seguridad'
import type { RedDelIntento } from '@/lib/contratos/seguridad'
import { TONO_DE_RED } from '@/lib/seguridad/tono-de-red'

interface AvisoDeBloqueo {
  id: string
  puerta: PuertaConBloqueo
  ip: string | null
  identificacion: string | null
  parecidoA: string | null
  red: RedDelIntento
  ubicacion: string
  equipo: string
  codigo: string
  desde: string
  hasta: string
}

const URL_BLOQUEOS = '/api/seguridad/bloqueos-de-pin'
const QUE_SE_BLOQUEO: Record<PuertaConBloqueo, string> = { medico: 'Navegador de médico', televisor: 'Televisor' }

/**
 * Solo el administrador ve y desbloquea equipos (decision del hospital), aunque
 * un operador tenga asignada "PIN de medicos". La demostracion no ve equipos reales.
 */
export function veBloqueosDePin(rol: RolUsuario, demostracion: boolean): boolean {
  return rol === 'ADMINISTRADOR' && !demostracion
}

function avisarLosNuevos(anteriores: Set<string>, bloqueos: AvisoDeBloqueo[]) {
  const nuevos = bloqueos.filter((bloqueo) => !anteriores.has(bloqueo.id))
  if (nuevos.length > 0) toast.warning('Equipo bloqueado por PIN equivocados', 'Revísalo en el aviso de arriba.')
}

function useBloqueosDePin() {
  const [bloqueos, setBloqueos] = useState<AvisoDeBloqueo[]>([])
  const vistos = useRef<Set<string> | null>(null)
  const leer = useCallback(async () => {
    try {
      const leidos = (await pedir<{ bloqueos: AvisoDeBloqueo[] }>(URL_BLOQUEOS)).bloqueos
      if (vistos.current) avisarLosNuevos(vistos.current, leidos)
      vistos.current = new Set(leidos.map((bloqueo) => bloqueo.id))
      setBloqueos(leidos)
    } catch {
      // Se reintenta en la proxima lectura; el panel no se llena de errores por esto.
    }
  }, [])
  useRelecturaPeriodica(leer, MS_RELECTURA_BLOQUEOS)
  const desbloquear = useCallback(async (bloqueo: AvisoDeBloqueo) => {
    try {
      await pedir(URL_BLOQUEOS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: bloqueo.id }) })
      setBloqueos((actuales) => actuales.filter((otro) => otro.id !== bloqueo.id))
      toast.success('Equipo desbloqueado', 'Ya puede volver a escribir el PIN.')
    } catch (error) {
      toast.error('No se pudo desbloquear', mensajeDeError(error))
    }
  }, [])
  return { bloqueos, desbloquear }
}

/**
 * Lo primero que se lee es DE DONDE vino (red del hospital o de afuera) y su
 * IP: es lo que decide si desbloquear. Sin IP, el servidor no esta leyendo la
 * del proxy (`TURNOS_CONFIAR_PROXY=1`, ver docs/despliegue.md), y se dice.
 */
function FilaDeBloqueo({ bloqueo, alDesbloquear }: { bloqueo: AvisoDeBloqueo; alDesbloquear: () => void }) {
  const quien = bloqueo.identificacion ? ` (${bloqueo.identificacion})` : ''
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2">
      <div className="space-y-1">
        <p>
          <span className="font-semibold">
            {QUE_SE_BLOQUEO[bloqueo.puerta]}
            {quien}
          </span>
          : bloqueado desde las {horaColombiana(new Date(bloqueo.desde))} hasta las {horaColombiana(new Date(bloqueo.hasta))}.
        </p>
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={TONO_DE_RED[bloqueo.red]}>{bloqueo.ubicacion}</Badge>
          <span className="font-mono">{bloqueo.ip ?? 'IP no disponible (falta TURNOS_CONFIAR_PROXY=1 en el servidor)'}</span>
          <span>
            · {bloqueo.equipo} · código <span className="font-mono">{bloqueo.codigo}</span>
          </span>
          {bloqueo.parecidoA ? <span className="font-semibold">· Parece: {bloqueo.parecidoA} (pista)</span> : null}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={alDesbloquear}>
        Desbloquear
      </Button>
    </li>
  )
}

export default function AvisoBloqueosDePin() {
  const { bloqueos, desbloquear } = useBloqueosDePin()
  if (bloqueos.length === 0) return null
  return (
    <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      <LockKey size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-semibold">Hay equipos bloqueados por escribir mal el PIN 4 veces seguidas.</p>
        <p>Se desbloquean solos a los 5 minutos. Si sabes quién es y ya tiene el PIN correcto, desbloquéalo ahora.</p>
        <ul className="space-y-2">
          {bloqueos.map((bloqueo) => (
            <FilaDeBloqueo key={bloqueo.id} bloqueo={bloqueo} alDesbloquear={() => void desbloquear(bloqueo)} />
          ))}
        </ul>
        <Link href="/admin/equipos-bloqueados" className="inline-block font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950">
          Ver equipos bloqueados
        </Link>
      </div>
    </div>
  )
}
