'use client'

/**
 * Los bloqueos activos, el historial de intentos por equipo y el desbloqueo.
 * Lo sirven `app/api/seguridad/bloqueos-de-pin` (activos) y su `/historial`;
 * solo el administrador real recibe datos.
 *
 * Se actualiza sola (cada 20 s, al volver a la pestana y tras desbloquear): el
 * administrador no tiene que acordarse de pulsar nada. Las relecturas no
 * vuelven a mostrar el esqueleto: la tabla queda con lo ultimo leido.
 */
import { useCallback, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { MS_RELECTURA_BLOQUEOS, useRelecturaPeriodica } from '@/lib/hooks'
import type { PuertaConBloqueo } from '@/lib/contratos/seguridad'
import type { RedDelIntento } from '@/lib/contratos/seguridad'

/** Lo que identifica al equipo: comun a un bloqueo y a una fila de intentos. */
export interface EquipoVisto {
  puerta: PuertaConBloqueo
  ip: string | null
  identificacion: string | null
  equipo: string
  codigo: string
  red: RedDelIntento
  ubicacion: string
  /** Pista: el medico al que se parecian los PIN equivocados. */
  parecidoA: string | null
}

export interface BloqueoVisto extends EquipoVisto {
  id: string
  desde: string
  hasta: string
}

/** Un equipo que se equivoco con el PIN, se haya bloqueado o no. Nunca el PIN. */
export interface IntentoVisto extends EquipoVisto {
  clave: string
  cantidadIps: number
  intentosFallidos: number
  primerIntento: string
  ultimoIntento: string
  vecesBloqueado: number
  bloqueadoAhora: boolean
  desbloqueo: { por: string; cuando: string } | null
  /** Quien acerto despues desde el mismo navegador: la senal mas fiable. */
  despuesEntro: { nombre: string; cuando: string } | null
}

export const HORAS_DE_HISTORIAL = 72
const URL_ACTIVOS = '/api/seguridad/bloqueos-de-pin'
const URL_HISTORIAL = `/api/seguridad/bloqueos-de-pin/historial?horas=${HORAS_DE_HISTORIAL}&limite=200`

export function useEquiposBloqueados() {
  const [activos, setActivos] = useState<BloqueoVisto[] | null>(null)
  const [intentos, setIntentos] = useState<IntentoVisto[] | null>(null)

  const cargar = useCallback(async () => {
    try {
      const [vigentes, recientes] = await Promise.all([
        pedir<{ bloqueos: BloqueoVisto[] }>(URL_ACTIVOS),
        pedir<{ intentos: IntentoVisto[] }>(URL_HISTORIAL),
      ])
      setActivos(vigentes.bloqueos)
      setIntentos(recientes.intentos)
    } catch (error) {
      toast.error('No se pudieron cargar los equipos bloqueados', mensajeDeError(error))
      setActivos((actuales) => actuales ?? [])
      setIntentos((actuales) => actuales ?? [])
    }
  }, [])

  useRelecturaPeriodica(cargar, MS_RELECTURA_BLOQUEOS)

  const desbloquear = useCallback(
    async (id: string) => {
      try {
        await pedir(URL_ACTIVOS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })
        toast.success('Equipo desbloqueado', 'Ya puede volver a escribir el PIN.')
      } catch (error) {
        toast.error('No se pudo desbloquear', mensajeDeError(error))
      }
      await cargar()
    },
    [cargar],
  )

  return { activos, intentos, desbloquear }
}
