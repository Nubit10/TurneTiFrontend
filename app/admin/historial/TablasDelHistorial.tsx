'use client'

/**
 * La tabla de citas del Historial, paginada (la de medicos esta en `./VistaDeMedicos`). Solo pintan: los estados y los
 * conteos ya vienen hechos del servidor (`lib/turnos/historial.ts`).
 */
import type { Icon } from '@phosphor-icons/react'
import { CalendarX } from '@phosphor-icons/react/dist/ssr'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { horaCorta } from '@/lib/api/cliente'
import { periodoEnPalabras } from '@/lib/reportes/resumen'
import type { FilaHistorialCita } from '@/lib/turnos/historial'
import { etiquetaDeEstadoEnHistorial } from './estados'

export type NombreDe = (id: string | null) => string

const COLUMNAS_CITAS = ['Fecha', 'Hora', 'Paciente', 'Médico', 'Consultorio', 'Estado', 'Llegada', 'Llamado', 'Rellamados']

const fecha = (dia: string) => periodoEnPalabras(dia, dia)

type PropsCitas = { citas: FilaHistorialCita[]; cargando: boolean; reinicio: unknown; medico: NombreDe; consultorio: NombreDe }

export function TablaDeCitas({ citas, cargando, reinicio, medico, consultorio }: PropsCitas) {
  const pagina = usePaginacion(citas, [reinicio])
  if (cargando) return <TablaSkeleton columnas={COLUMNAS_CITAS} />
  if (citas.length === 0) return <SinDatos titulo="Sin citas" />
  return (
    <>
      <Tabla columnas={COLUMNAS_CITAS}>
        {pagina.visibles.map((cita) => (
          <tr key={cita.citaId} className="hover:bg-slate-50/70">
            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fecha(cita.fecha)}</td>
            <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-slate-900">{horaCorta(cita.horaCita)}</td>
            <td className="px-4 py-3">
              <p className="font-semibold text-slate-900">{cita.nombrePaciente}</p>
              {cita.documentoPaciente ? <p className="text-xs tabular-nums text-slate-500">{cita.documentoPaciente}</p> : null}
            </td>
            <td className="px-4 py-3 text-slate-700">
              {medico(cita.profesionalId)}
              {cita.movidaDe ? <p className="text-xs text-slate-500">Movida de {medico(cita.movidaDe)}</p> : null}
            </td>
            <td className="px-4 py-3 text-slate-700">{consultorio(cita.moduloId)}</td>
            <td className="px-4 py-3">
              <EstadoDeLaCita cita={cita} />
            </td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{horaCorta(cita.horaLlegada)}</td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{horaCorta(cita.horaLlamado)}</td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">{cita.rellamados ?? '—'}</td>
          </tr>
        ))}
      </Tabla>
      <Paginacion {...pagina} />
    </>
  )
}

function EstadoDeLaCita({ cita }: { cita: FilaHistorialCita }) {
  const { tono, texto } = etiquetaDeEstadoEnHistorial(cita)
  return <Badge tone={tono}>{texto}</Badge>
}

function SinDatos({ titulo, icono = CalendarX }: { titulo: string; icono?: Icon }) {
  return (
    <div className="p-5">
      <EmptyState icon={icono} title={titulo} description="No hay registros en el periodo y los filtros elegidos." />
    </div>
  )
}
