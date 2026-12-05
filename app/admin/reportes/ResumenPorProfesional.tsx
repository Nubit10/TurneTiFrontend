'use client'

/**
 * "Por profesional": cuanto atendio cada medico en el periodo. Solo pinta; las
 * cifras vienen hechas de `resumenPorProfesional` (lib/reportes).
 *
 * Tocar una fila filtra el reporte por ese medico: es la pregunta que sigue
 * casi siempre ("¿y a quienes atendio?"), y asi no hay que buscarlo en la
 * lista del filtro.
 */
import { CaretRight } from '@phosphor-icons/react/dist/ssr'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Tabla } from '@/components/admin/Campos'
import type { ResumenDeProfesional } from '@/lib/reportes/por-profesional'
import { cn } from '@/lib/ui'

const COLUMNAS = ['Profesional', 'Atendidos', '% atendidos', 'Ausentes', 'Espera promedio']

type Props = {
  filas: ResumenDeProfesional[]
  cargando: boolean
  alElegir: (profesionalId: string) => void
}

export function ResumenPorProfesional({ filas, cargando, alElegir }: Props) {
  return (
    <Card padded={false} className={cn(cargando && 'opacity-60')}>
      <CardHeader className="items-center">
        <div className="min-w-0">
          <CardTitle>Por profesional</CardTitle>
          <p className="mt-1 text-sm font-medium text-slate-500">Toca un profesional para ver solo sus pacientes.</p>
        </div>
      </CardHeader>
      <Tabla columnas={COLUMNAS}>
        {filas.map((fila) => (
          <FilaDeProfesional key={fila.profesionalId ?? 'ventanilla'} fila={fila} alElegir={alElegir} />
        ))}
      </Tabla>
    </Card>
  )
}

function FilaDeProfesional({ fila, alElegir }: { fila: ResumenDeProfesional; alElegir: Props['alElegir'] }) {
  const { profesionalId } = fila
  const elegible = profesionalId !== null
  return (
    <tr
      className={cn('align-middle', elegible && 'cursor-pointer hover:bg-slate-50')}
      onClick={elegible ? () => alElegir(profesionalId) : undefined}
    >
      <td className="px-4 py-3">
        <NombreDelProfesional fila={fila} elegible={elegible} />
        <p className="mt-0.5 text-xs text-slate-500">{fila.servicio}</p>
      </td>
      <td className="px-4 py-3">
        <AtendidosDeTotal atendidos={fila.atendidos} total={fila.total} porcentaje={fila.porcentajeAtendidos} />
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-slate-900">{fila.porcentajeAtendidos} %</td>
      <td className={cn('whitespace-nowrap px-4 py-3 font-semibold tabular-nums', fila.ausentes > 0 ? 'text-amber-700' : 'text-slate-500')}>
        {fila.ausentes}
      </td>
      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
        {fila.esperaPromedioMin === null ? '—' : `${fila.esperaPromedioMin} min`}
      </td>
    </tr>
  )
}

/**
 * El nombre es un boton para que el teclado tambien pueda elegir la fila: su
 * clic sube a la fila, que es la que filtra (un solo lugar decide que pasa).
 */
function NombreDelProfesional({ fila, elegible }: { fila: ResumenDeProfesional; elegible: boolean }) {
  if (!elegible) return <p className="font-semibold text-slate-900">{fila.nombre}</p>
  return (
    <button
      type="button"
      className="group inline-flex items-center gap-1 rounded text-left font-semibold text-slate-900 hover:text-brand-700"
      aria-label={`Ver solo los pacientes de ${fila.nombre}`}
    >
      {fila.nombre}
      <CaretRight size={12} weight="bold" className="shrink-0 text-slate-400 group-hover:text-brand-600" aria-hidden />
    </button>
  )
}

/** "18 de 26" con una barra fina debajo: la proporcion se ve sin leer la cifra. */
function AtendidosDeTotal({ atendidos, total, porcentaje }: { atendidos: number; total: number; porcentaje: number }) {
  return (
    <div className="min-w-[7rem] max-w-[12rem]">
      <p className="whitespace-nowrap text-sm tabular-nums text-slate-600">
        <span className="font-semibold text-slate-900">{atendidos}</span> de {total}
      </p>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  )
}
