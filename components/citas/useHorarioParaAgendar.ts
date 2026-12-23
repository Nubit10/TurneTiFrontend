'use client'

/**
 * Los médicos y las citas de HOY para "Nueva cita" (SPEC-54). Se piden al
 * abrir la ventana, y otra vez cuando la agenda se refresca en vivo: así no se
 * ofrece una hora que otra persona acaba de ocupar. Un fallo no borra lo que
 * ya se había leído.
 */
import { useEffect, useMemo, useState } from 'react'
import { hoyEnColombia, pedir } from '@/lib/api/cliente'
import { citaDesdeBackend, destinosDesdeBackend } from '@/lib/citas/backend'
import { horarioParaAgendar } from '@/lib/citas/horario-para-agendar'
import type { AgendaDelDia } from '@/lib/citas/agenda-por-tarjetas'
import { RUTA_CITAS, RUTA_MEDICOS_DESTINO } from '@/lib/contratos/agenda-y-consultorios'
import type { GrupoDeDestino } from '@/lib/turnos/cambio-de-profesional'
import type { CitaEnHorario, HorarioDia } from '@/lib/turnos/types'

interface DatosDeHoy {
  fecha: string
  grupos: GrupoDeDestino[]
  citas: CitaEnHorario[]
}

async function pedirDatos(fecha: string): Promise<DatosDeHoy> {
  const [destinos, citas] = await Promise.all([
    pedir<unknown>(`${RUTA_MEDICOS_DESTINO}?date=${fecha}`),
    pedir<unknown>(`${RUTA_CITAS}?date=${fecha}`),
  ])
  return {
    fecha,
    grupos: destinosDesdeBackend(destinos),
    citas: (Array.isArray(citas) ? citas : []).map((cita) => citaDesdeBackend(cita)).filter((cita): cita is CitaEnHorario => cita !== null),
  }
}

export function useHorarioParaAgendar(agenda: AgendaDelDia | null, abierta: boolean): { horario: HorarioDia | null; fallo: boolean; reintentar: () => void } {
  const [datos, setDatos] = useState<DatosDeHoy | null>(null)
  const [fallo, setFallo] = useState(false)
  const [intento, setIntento] = useState(0)
  const deHoy = agenda?.fecha === hoyEnColombia() ? agenda : null

  useEffect(() => {
    if (!abierta || !deHoy) return
    let vigente = true
    pedirDatos(deHoy.fecha)
      .then((leidos) => {
        if (!vigente) return
        setDatos(leidos)
        setFallo(false)
      })
      .catch(() => vigente && setFallo(true))
    return () => {
      vigente = false
    }
  }, [abierta, deHoy, intento])

  const horario = useMemo(() => (deHoy && datos?.fecha === deHoy.fecha ? horarioParaAgendar(deHoy, datos.grupos, datos.citas) : null), [deHoy, datos])
  return { horario, fallo, reintentar: () => setIntento((n) => n + 1) }
}
