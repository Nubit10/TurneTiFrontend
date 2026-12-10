'use client'

/**
 * La pestana de medicos del Historial: totales del periodo arriba, y la tabla
 * por dia o sumada por medico. Solo pinta: los conteos, el total y el filtro
 * por estado salen de `lib/turnos/historial-por-medico.ts`.
 */
import { useMemo, useState } from 'react'
import { CalendarCheck, CalendarX, CheckCircle, Hourglass, UserMinus, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { Tabla, TablaSkeleton } from '@/components/admin/Campos'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import { periodoEnPalabras } from '@/lib/reportes/resumen'
import {
  CONTADOR_DEL_ESTADO,
  medicosConEstado,
  medicosDelPeriodo,
  porcentajeAtendidos,
  totalesDeMedicos,
  type ConteosDelHistorial,
  type EstadoEnHistorial,
  type MedicoEnElDia,
} from '@/lib/turnos/historial'
import { cn } from '@/lib/ui'
import { JORNADA_CORTA } from './estados'
import type { NombreDe } from './TablasDelHistorial'

type Agrupacion = 'dia' | 'periodo'
type Columna = keyof Omit<ConteosDelHistorial, 'movidos'>

const OPCIONES_AGRUPACION = [
  { valor: 'dia', texto: 'Por dia' },
  { valor: 'periodo', texto: 'Total del periodo' },
] as const

const CIFRAS: readonly { columna: Columna; titulo: string }[] = [
  { columna: 'citados', titulo: 'Citados' },
  { columna: 'atendidos', titulo: 'Atendidos' },
  { columna: 'ausentes', titulo: 'No respondieron' },
  { columna: 'noLlegaron', titulo: 'No llegaron' },
  { columna: 'sinCerrar', titulo: 'Sin cerrar' },
]

const COLUMNAS_POR_DIA = ['Fecha', 'Medico', 'Jornada', ...CIFRAS.map((c) => c.titulo), '% atendidos']
const COLUMNAS_PERIODO = ['Medico', 'Dias', ...CIFRAS.map((c) => c.titulo), '% atendidos']

type FilaDeMedico = ConteosDelHistorial & { clave: string; profesionalId: string; fecha?: string; detalle: string | null }

type Props = { medicos: MedicoEnElDia[]; cargando: boolean; reinicio: unknown; medico: NombreDe; estado: EstadoEnHistorial | undefined }

function jornadaDe(dia: MedicoEnElDia): string | null {
  const jornada = dia.jornada ? JORNADA_CORTA[dia.jornada] : null
  return dia.desde && dia.hasta ? `${jornada ?? ''} · ${dia.desde} a ${dia.hasta}` : jornada
}

function useFilas(medicos: MedicoEnElDia[], agrupacion: Agrupacion, estado: EstadoEnHistorial | undefined): FilaDeMedico[] {
  return useMemo(() => {
    if (agrupacion === 'dia') {
      return medicosConEstado(medicos, estado).map((d) => ({ ...d, clave: `${d.fecha}|${d.profesionalId}`, detalle: jornadaDe(d) }))
    }
    return medicosConEstado(medicosDelPeriodo(medicos), estado).map((m) => ({ ...m, clave: m.profesionalId, detalle: String(m.dias) }))
  }, [medicos, agrupacion, estado])
}

export function VistaDeMedicos({ medicos, cargando, reinicio, medico, estado }: Props) {
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('dia')
  const filas = useFilas(medicos, agrupacion, estado)
  return (
    <div className="space-y-4 p-4 sm:p-5">
      <TotalesDelPeriodo medicos={medicos} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ControlSegmentado opciones={OPCIONES_AGRUPACION} valor={agrupacion} alElegir={setAgrupacion} etiqueta="Como agrupar a los medicos" />
        <Leyenda />
      </div>
      <TablaDeMedicos filas={filas} agrupacion={agrupacion} cargando={cargando} reinicio={[reinicio, agrupacion]} medico={medico} resaltada={estado ? CONTADOR_DEL_ESTADO[estado] : null} />
    </div>
  )
}

function TotalesDelPeriodo({ medicos }: { medicos: MedicoEnElDia[] }) {
  const total = totalesDeMedicos(medicos)
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      <TarjetaIndicador icono={UsersThree} etiqueta="Citados" valor={total.citados} detalle={total.movidos ? `Incluye ${total.movidos} movidos o sin cita` : 'Pacientes del periodo'} tono={TONOS_INDICADOR.acento} />
      <TarjetaIndicador icono={CheckCircle} etiqueta="Atendidos" valor={total.atendidos} detalle="Cerrados como atendidos" tono={TONOS_INDICADOR.verde} />
      <TarjetaIndicador icono={UserMinus} etiqueta="No respondieron" valor={total.ausentes} detalle="Llamados, no se presentaron" tono={TONOS_INDICADOR.ambar} />
      <TarjetaIndicador icono={CalendarX} etiqueta="No llegaron" valor={total.noLlegaron} detalle="Con cita, sin llegada" tono={TONOS_INDICADOR.pizarra} />
      <TarjetaIndicador icono={Hourglass} etiqueta="Sin cerrar" valor={total.sinCerrar} detalle="Llegaron, aun sin cierre" tono={TONOS_INDICADOR.rojo} />
      <TarjetaIndicador icono={CalendarCheck} etiqueta="% atendidos" valor={total.porcentajeAtendidos === null ? '—' : `${total.porcentajeAtendidos} %`} detalle="Atendidos de los citados" tono={TONOS_INDICADOR.verde} />
    </div>
  )
}

function Leyenda() {
  return (
    <p className="text-xs leading-relaxed text-slate-500 sm:max-w-md sm:text-right">
      <strong className="font-semibold text-slate-700">Sin cerrar:</strong> llego y su turno quedo en espera, llamado o en atencion.{' '}
      <strong className="font-semibold text-slate-700">No llego:</strong> tenia cita y no registro llegada en admisiones.
    </p>
  )
}

type PropsTabla = { filas: FilaDeMedico[]; agrupacion: Agrupacion; cargando: boolean; reinicio: unknown; medico: NombreDe; resaltada: Columna | null }

function TablaDeMedicos({ filas, agrupacion, cargando, reinicio, medico, resaltada }: PropsTabla) {
  const pagina = usePaginacion(filas, [reinicio])
  const columnas = agrupacion === 'dia' ? COLUMNAS_POR_DIA : COLUMNAS_PERIODO
  if (cargando) return <TablaSkeleton columnas={columnas} />
  if (filas.length === 0) {
    return <EmptyState icon={UsersThree} title="Ningun medico en este periodo" description="No hay registros con el periodo y los filtros elegidos." />
  }
  return (
    <>
      <Tabla columnas={columnas}>
        {pagina.visibles.map((fila) => (
          <tr key={fila.clave} className="hover:bg-slate-50/70">
            {fila.fecha ? <td className="whitespace-nowrap px-4 py-3 text-slate-600">{periodoEnPalabras(fila.fecha, fila.fecha)}</td> : null}
            <td className="px-4 py-3 font-semibold text-slate-900">
              {medico(fila.profesionalId)}
              <BarraDeAtendidos conteos={fila} />
            </td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{fila.detalle ?? '—'}</td>
            {CIFRAS.map(({ columna }) => (
              <Cifra key={columna} valor={fila[columna]} resaltada={columna === resaltada} nota={columna === 'citados' && fila.movidos ? `incluye ${fila.movidos} movidos` : null} />
            ))}
            <td className="px-4 py-3 font-semibold tabular-nums text-slate-900">{textoPorcentaje(fila)}</td>
          </tr>
        ))}
      </Tabla>
      <Paginacion {...pagina} />
    </>
  )
}

function textoPorcentaje(conteos: ConteosDelHistorial): string {
  const valor = porcentajeAtendidos(conteos)
  return valor === null ? '—' : `${valor} %`
}

function BarraDeAtendidos({ conteos }: { conteos: ConteosDelHistorial }) {
  const valor = porcentajeAtendidos(conteos) ?? 0
  return (
    <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${conteos.atendidos} atendidos de ${conteos.citados} citados`}>
      <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${valor}%` }} />
    </span>
  )
}

function Cifra({ valor, resaltada, nota }: { valor: number; resaltada: boolean; nota: string | null }) {
  return (
    <td className={cn('px-4 py-3 font-semibold tabular-nums text-slate-900', resaltada && 'bg-brand-50 text-brand-800')}>
      {valor}
      {nota ? <span className="block text-xs font-medium text-slate-500">{nota}</span> : null}
    </td>
  )
}
