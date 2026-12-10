'use client'

/**
 * Lo que necesitan las tarjetas de Citas para "Cambiar consultorio" (ver
 * `lib/turnos/consultorio-temporal.ts`): las asignaciones del dia y el catalogo
 * de consultorios, leidos UNA vez para toda la agenda y repartidos por
 * contexto, sin pasar por cada nivel de la parrilla.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import { RUTA_ASIGNACIONES, RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { modulosDesdeBackend, temporalesDelDiaDesdeBackend, type TemporalDelDia } from '@/lib/citas/backend'
import type { Modulo, Servicio } from '@/lib/turnos/types'

export interface ConsultoriosTemporales {
  fecha: string
  hoy: string
  /** Dia ya pasado: se consulta, no se cambia. */
  soloLectura: boolean
  /** Los cambios temporales que mandan ese dia (`GET /office-assignments?date=`). */
  asignaciones: TemporalDelDia[]
  modulos: Modulo[]
  servicios: Servicio[]
  /** Ofrece "Definitivo" (cambiar el consultorio habitual); el servidor lo vuelve a exigir. */
  puedeCambiarHabitual: boolean
  /** Tras crear o cancelar: vuelve a pedir la agenda y las asignaciones. */
  alCambiar: () => void
}

const Contexto = createContext<ConsultoriosTemporales | null>(null)

/** null si no hay permiso: la tarjeta no ofrece nada. */
export function useConsultoriosTemporales(): ConsultoriosTemporales | null {
  return useContext(Contexto)
}

interface ProveedorProps {
  /** Sin la llave de mover pacientes no se pide nada ni se ofrece nada. */
  activo: boolean
  fecha: string
  hoy: string
  soloLectura: boolean
  puedeCambiarHabitual: boolean
  /** Cambia con cada recarga de la agenda (tambien la del canal en vivo): se vuelven a pedir. */
  version: unknown
  recargarAgenda: () => void
  children: React.ReactNode
}

export function ProveedorDeConsultoriosTemporales({
  activo,
  fecha,
  hoy,
  soloLectura,
  puedeCambiarHabitual,
  version,
  recargarAgenda,
  children,
}: ProveedorProps) {
  const [asignaciones, setAsignaciones] = useState<TemporalDelDia[]>([])
  const [catalogo, setCatalogo] = useState<{ modulos: Modulo[]; servicios: Servicio[] }>({ modulos: [], servicios: [] })
  const [pedidas, setPedidas] = useState(0)

  useEffect(() => {
    if (!activo) return
    Promise.all([
      pedir<unknown>(RUTA_CONSULTORIOS),
      pedir<unknown>(RUTA_SERVICIOS),
    ])
      .then(([modulos, servicios]) => setCatalogo({ modulos: modulosDesdeBackend(modulos), servicios: serviciosDesdeBackend(servicios) }))
      .catch(() => setCatalogo({ modulos: [], servicios: [] }))
  }, [activo])

  useEffect(() => {
    if (!activo) return
    let vigente = true
    pedir<unknown>(`${RUTA_ASIGNACIONES}?date=${fecha}`)
      .then((respuesta) => vigente && setAsignaciones(temporalesDelDiaDesdeBackend(respuesta)))
      .catch(() => vigente && setAsignaciones([]))
    return () => {
      vigente = false
    }
  }, [activo, fecha, version, pedidas])

  const alCambiar = useCallback(() => {
    setPedidas((n) => n + 1)
    recargarAgenda()
  }, [recargarAgenda])

  const valor = useMemo(
    () => (activo ? { fecha, hoy, soloLectura, puedeCambiarHabitual, asignaciones, ...catalogo, alCambiar } : null),
    [activo, fecha, hoy, soloLectura, puedeCambiarHabitual, asignaciones, catalogo, alCambiar],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
