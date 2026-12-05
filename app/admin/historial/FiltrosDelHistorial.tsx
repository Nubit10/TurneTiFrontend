'use client'

/**
 * Que se quiere ver: el periodo primero (como en Reportes, con los mismos
 * accesos rapidos) y los filtros al lado. "Hoy" esta porque el administrador
 * mira aqui la jornada en curso; sin el, veia numeros de ayer.
 */
import { useMemo } from 'react'
import { CalendarBlank } from '@phosphor-icons/react/dist/ssr'
import { Card } from '@/components/ui/Card'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { SeleccionConBuscador } from '@/components/admin/SeleccionConBuscador'
import { SelectorDePeriodo } from '@/components/admin/SelectorDePeriodo'
import { opcionesDelSelector } from '@/lib/opciones-con-buscador'
import { profesionalesDelFiltro, profesionalSigueEnLaLista } from '@/lib/reportes/por-profesional'
import type { Periodo } from '@/lib/reportes/resumen'
import type { Profesional, Servicio } from '@/lib/turnos/types'
import { OPCIONES_DEL_FILTRO_DE_ESTADO } from './estados'

export type FiltrosHistorial = {
  desde: string
  hasta: string
  profesionalId: string
  servicioId: string
  estado: string
}

const PERIODOS_DEL_HISTORIAL: readonly Periodo[] = ['hoy', 'ayer', 'semana', 'mes', 'personalizado']

type Props = {
  periodo: Periodo
  filtros: FiltrosHistorial
  servicios: Servicio[]
  profesionales: Profesional[]
  alElegirPeriodo: (periodo: Periodo) => void
  alCambiar: (cambio: Partial<FiltrosHistorial>) => void
}

export function FiltrosDelHistorial({ periodo, filtros, servicios, profesionales, alElegirPeriodo, alCambiar }: Props) {
  return (
    <Card>
      <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div className="min-w-0 space-y-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CalendarBlank size={16} className="text-slate-400" />
            Periodo
          </p>
          <SelectorDePeriodo
            valor={periodo}
            alElegir={alElegirPeriodo}
            periodos={PERIODOS_DEL_HISTORIAL}
            etiqueta="Periodo del historial"
          />
          {periodo === 'personalizado' ? <FechasDelPeriodo filtros={filtros} alCambiar={alCambiar} /> : null}
        </div>

        <FiltrosDeLaCita filtros={filtros} servicios={servicios} profesionales={profesionales} alCambiar={alCambiar} />
      </div>
    </Card>
  )
}

type PropsDeLaCita = Pick<Props, 'filtros' | 'servicios' | 'profesionales' | 'alCambiar'>

/**
 * Medico, servicio y estado. El medico se busca escribiendo, y solo salen los
 * de servicios por cita (y del servicio elegido, si hay uno): en ventanilla la
 * fila es compartida y filtrar por quien la atendio no dice nada del medico.
 */
function FiltrosDeLaCita({ filtros, servicios, profesionales, alCambiar }: PropsDeLaCita) {
  const medicos = useMemo(
    () => opcionesDelSelector(profesionalesDelFiltro(profesionales, servicios, filtros.servicioId)),
    [profesionales, servicios, filtros.servicioId],
  )

  // El medico elegido se suelta si no es del servicio nuevo: si no, la tabla
  // quedaba vacia sin que el filtro dijera por que.
  function elegirServicio(servicioId: string) {
    const lista = profesionalesDelFiltro(profesionales, servicios, servicioId)
    const sigue = profesionalSigueEnLaLista(filtros.profesionalId, lista)
    alCambiar({ servicioId, profesionalId: sigue ? filtros.profesionalId : '' })
  }

  return (
    <div className="grid gap-3 sm:grid-cols-3 2xl:w-[40rem]">
      <SeleccionConBuscador
        etiqueta="Medico"
        valor={filtros.profesionalId}
        opciones={medicos}
        textoTodos="Todos los médicos"
        textoDeBusqueda="Escribe el nombre del médico…"
        alElegir={(profesionalId) => alCambiar({ profesionalId })}
      />
      <Campo etiqueta="Servicio">
        <Seleccion value={filtros.servicioId} onChange={(e) => elegirServicio(e.target.value)}>
          <option value="">Todos los servicios</option>
          {servicios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </Seleccion>
      </Campo>
      <Campo etiqueta="Estado de la cita">
        <Seleccion value={filtros.estado} onChange={(e) => alCambiar({ estado: e.target.value })}>
          <option value="">Todos los estados</option>
          {OPCIONES_DEL_FILTRO_DE_ESTADO.map(({ estado, texto }) => (
            <option key={estado} value={estado}>
              {texto}
            </option>
          ))}
        </Seleccion>
      </Campo>
    </div>
  )
}

function FechasDelPeriodo({ filtros, alCambiar }: Pick<Props, 'filtros' | 'alCambiar'>) {
  return (
    <div className="grid max-w-md grid-cols-2 gap-3 pt-1">
      <Campo etiqueta="Desde">
        <Entrada type="date" value={filtros.desde} max={filtros.hasta} onChange={(e) => alCambiar({ desde: e.target.value })} />
      </Campo>
      <Campo etiqueta="Hasta">
        <Entrada type="date" value={filtros.hasta} min={filtros.desde} onChange={(e) => alCambiar({ hasta: e.target.value })} />
      </Campo>
    </div>
  )
}
