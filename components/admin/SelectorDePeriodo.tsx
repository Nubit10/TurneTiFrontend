'use client'

/**
 * Los periodos rapidos (hoy, ayer, la semana, el mes, personalizado), como un
 * control segmentado: una sola fila de opciones donde la elegida se levanta.
 *
 * Lo comparten Reportes e Historial. Cada pantalla dice cuales ofrece: el
 * Historial no ofrece "Hoy", que es de Citas y de Turnos en curso. Las fechas
 * de cada periodo las calcula `rangoDePeriodo` (`lib/reportes/resumen.ts`).
 */
import type { Periodo } from '@/lib/reportes/resumen'
import { ControlSegmentado } from './ControlSegmentado'

const TEXTO_DEL_PERIODO: Record<Periodo, string> = {
  hoy: 'Hoy',
  ayer: 'Ayer',
  semana: 'Últimos 7 días',
  mes: 'Este mes',
  personalizado: 'Personalizado',
}

const TODOS: readonly Periodo[] = ['hoy', 'ayer', 'semana', 'mes', 'personalizado']

export function SelectorDePeriodo({
  valor,
  alElegir,
  periodos = TODOS,
  etiqueta = 'Periodo del reporte',
}: {
  valor: Periodo
  alElegir: (periodo: Periodo) => void
  periodos?: readonly Periodo[]
  etiqueta?: string
}) {
  const opciones = periodos.map((periodo) => ({ valor: periodo, texto: TEXTO_DEL_PERIODO[periodo] }))
  return <ControlSegmentado opciones={opciones} valor={valor} alElegir={alElegir} etiqueta={etiqueta} />
}
