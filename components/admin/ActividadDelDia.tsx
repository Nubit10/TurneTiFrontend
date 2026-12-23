'use client'

/**
 * "Hoy": lo que un servicio o un consultorio tiene en la agenda de hoy.
 *
 * POR QUE ES UNA COLUMNA Y NO UN FILTRO QUE ESCONDE. En administracion hace
 * falta poder llegar a lo que hoy no trabaja —para activarlo, renombrarlo o
 * corregirle el servicio—, asi que esconderlo dejaria la pantalla sin poder
 * hacer su trabajo. Lo que hacia falta era poder DISTINGUIRLO, y para eso basta
 * con decirlo en cada fila.
 *
 * "SIN CITAS HOY" ES UNA RESPUESTA, NO UN HUECO. Decia "No atiende hoy", y no
 * era cierto: se le puede dar una cita en cualquier momento y Admisiones puede
 * enviarle gente (SPEC-54). Lo que va por orden de llegada no lleva citas.
 *
 * SOLO HOY (decision del hospital, nov. 2026). Servicios y Consultorios ya no
 * navegan dias, igual que Profesionales: lo de dias anteriores se consulta en
 * Historial (`/admin/historial`).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { hoyEnColombia, pedir } from '@/lib/api/cliente'
import { pedirProfesionales } from '@/lib/api/catalogos-del-backend'
import { jornadasDeHoyDesdeBackend } from '@/lib/citas/backend'
import { RUTA_JORNADAS_DE_HOY } from '@/lib/contratos/agenda-y-consultorios'
import { useFechaQueSigueAHoy, useUltimaPeticion } from '@/lib/hooks'
import { actividadPorServicio } from '@/lib/turnos/ocupacion-de-consultorios'
import type { ActividadDelDia, Jornada, JornadaDelDia, Profesional } from '@/lib/turnos/types'

type DiaDeLosMedicos = { medicos: Profesional[]; jornadas: JornadaDelDia[] }

/**
 * Que medicos atienden HOY, en que jornada y en que consultorio (SPEC-49).
 *
 * Lo comparten Servicios y Consultorios. Sale de dos lecturas del Backend: los
 * medicos con su consultorio del dia y la jornada que dicen sus citas de hoy.
 * No se cuentan citas: obligaria a bajar los pacientes del dia a una pantalla
 * que no los usa.
 */
export function useMedicosDeHoy() {
  // La pantalla de catalogos se deja abierta: "hoy" no puede quedarse en ayer.
  const [fecha, setFecha] = useState(hoyEnColombia)
  useFechaQueSigueAHoy(setFecha)
  /** `null` mientras carga o si fallo; `error` distingue lo segundo. */
  const [dia, setDia] = useState<DiaDeLosMedicos | null>(null)
  const [error, setError] = useState(false)
  // La respuesta lenta de ayer no puede pintarse bajo el dia nuevo.
  const consultas = useUltimaPeticion()

  const recargar = useCallback(async () => {
    const { signal, esVigente } = consultas.iniciar()
    try {
      const [medicos, jornadas] = await Promise.all([
        pedirProfesionales({ todos: true, fecha, signal }),
        pedir<unknown>(RUTA_JORNADAS_DE_HOY, { signal }),
      ])
      if (!esVigente()) return
      setDia({ medicos, jornadas: jornadasDeHoyDesdeBackend(jornadas) })
      setError(false)
    } catch {
      if (!esVigente()) return
      // Vacio significa "nadie atiende", y eso seria afirmar algo que no se sabe.
      setDia(null)
      setError(true)
    }
  }, [consultas, fecha])

  useEffect(() => {
    void recargar()
  }, [recargar])

  return { fecha, dia, error, recargar }
}

/** La columna "Hoy" de Servicios. */
export function useActividadPorServicio() {
  const { fecha, dia, error } = useMedicosDeHoy()
  const actividad = useMemo(() => (dia ? actividadPorServicio(dia.medicos, dia.jornadas) : {}), [dia])
  return { fecha, actividad, cargando: dia === null && !error, error }
}

const CUANDO: Record<Jornada, string> = { MANANA: 'en la mañana', TARDE: 'en la tarde', COMPLETA: 'mañana y tarde' }

export function CeldaActividad({
  actividad,
  cargando,
  error,
  sinCitas = false,
}: {
  actividad?: ActividadDelDia
  cargando: boolean
  /** No se pudo consultar. Ver la nota de abajo: NO es lo mismo que "no atiende". */
  error?: boolean
  /** Atiende por orden de llegada: no lleva citas, ni hoy ni nunca. */
  sinCitas?: boolean
}) {
  if (sinCitas) return <span className="text-sm text-slate-500">No lleva citas</span>

  if (cargando) return <span className="text-sm font-semibold text-slate-300">…</span>

  /*
    UN FALLO DE LA CONSULTA NO ES UNA RESPUESTA.
    La ausencia de dato se pintaba como "No atendio", y el estado de error
    dejaba el mapa vacio: ante un corte de red, el administrador leia que
    NINGUN servicio del hospital atendia, en firme y sin nada que le dijera que
    era mentira. Se distingue.
  */
  if (error) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge tone="amber">Sin dato</Badge>
        <span className="text-xs text-slate-500">no se pudo consultar</span>
      </div>
    )
  }

  if (!actividad) return <Badge tone="slate">Sin citas hoy</Badge>

  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone="green">Con citas hoy</Badge>
      <span className="text-xs text-slate-500">
        {actividad.medicos} {actividad.medicos === 1 ? 'médico' : 'médicos'} · {CUANDO[actividad.jornada]}
      </span>
    </div>
  )
}
