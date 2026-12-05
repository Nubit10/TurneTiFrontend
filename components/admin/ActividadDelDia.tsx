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
 * "NO ATIENDE HOY" ES UNA RESPUESTA, NO UN HUECO. Es el mismo criterio que la
 * columna equivalente de Profesionales: el servicio sin ni una cita hoy no
 * atiende, y decirlo asi es justo lo que se vino a preguntar.
 *
 * SOLO HOY (decision del hospital, nov. 2026). Servicios y Consultorios ya no
 * navegan dias, igual que Profesionales: lo de dias anteriores se consulta en
 * Historial (`/admin/historial`).
 */

import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { hoyEnColombia, pedir } from '@/lib/api/cliente'
import { useFechaQueSigueAHoy, useUltimaPeticion } from '@/lib/hooks'
import type { ActividadCatalogo, ActividadDelDia } from '@/lib/turnos/types'

/**
 * La fecha de hoy y lo que el catalogo tiene agendado hoy.
 *
 * Lo comparten las pantallas de Servicios y de Modulos, que preguntan lo mismo
 * cambiando solo de que lado del catalogo. Estaba copiado palabra por palabra
 * en las dos —el estado, la peticion, el efecto— y eso no era solo repeticion:
 * el defecto de tratar un fallo de red como un "no atiende" tambien estaba
 * duplicado, y habia que arreglarlo dos veces. Aqui vive una sola vez.
 */
export function useActividadDelDia(cual: 'porServicio' | 'porModulo') {
  // La fecha no viaja en la peticion (el dia lo decide el servidor): existe
  // para pintar la etiqueta y para volver a pedir cuando pasa la medianoche,
  // porque la pantalla de catalogos se deja abierta y "hoy" no puede quedarse
  // en ayer.
  const [fecha, setFecha] = useState(hoyEnColombia)
  useFechaQueSigueAHoy(setFecha)
  const [actividad, setActividad] = useState<Record<string, ActividadDelDia>>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)
  // La respuesta lenta de ayer no puede pintarse bajo el dia nuevo.
  const consultas = useUltimaPeticion()

  const cargar = useCallback(async () => {
    const consulta = consultas.iniciar()
    setCargando(true)
    try {
      const datos = await pedir<ActividadCatalogo>('/api/turnos/catalogo/actividad', {
        signal: consulta.signal,
      })
      if (!consulta.esVigente()) return
      setActividad(datos[cual])
      setError(false)
    } catch {
      if (!consulta.esVigente()) return
      // Se marca el error en vez de dejar el mapa vacio: vacio significa
      // "nadie atiende", y eso seria afirmar algo que no se sabe.
      setActividad({})
      setError(true)
    } finally {
      if (consulta.esVigente()) setCargando(false)
    }
  }, [cual, consultas])

  // `fecha` esta en las dependencias para volver a pedir a medianoche.
  useEffect(() => {
    cargar()
  }, [cargar, fecha])

  return { fecha, actividad, cargando, error }
}

export function CeldaActividad({
  actividad,
  cargando,
  error,
}: {
  actividad?: ActividadDelDia
  cargando: boolean
  /** No se pudo consultar. Ver la nota de abajo: NO es lo mismo que "no atiende". */
  error?: boolean
}) {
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

  if (!actividad) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge tone="slate">No atiende hoy</Badge>
        <span className="text-xs text-slate-500">sin citas hoy</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone="green">Atiende hoy</Badge>
      <span className="text-xs text-slate-500">
        {actividad.citas} cita(s) · {actividad.desde}–{actividad.hasta}
      </span>
    </div>
  )
}
