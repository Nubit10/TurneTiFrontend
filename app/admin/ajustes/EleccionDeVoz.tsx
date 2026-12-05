'use client'

/**
 * Arriba de la ventana de voz, a la vista: hombre o mujer. "Escuchar" esta en
 * la frase de cada ala, porque cada una suena distinto.
 */
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import type { GeneroVoz, VozDelLlamado } from '@/lib/turnos/voz-del-llamado'

const GENEROS = [
  { valor: 'hombre', texto: 'Hombre' },
  { valor: 'mujer', texto: 'Mujer' },
] as const satisfies readonly { valor: GeneroVoz; texto: string }[]

type EleccionDeVozProps = { voz: VozDelLlamado; elegirGenero: (genero: GeneroVoz) => void }

export function EleccionDeVoz({ voz, elegirGenero }: EleccionDeVozProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/40 px-4 py-3">
      <span className="text-sm font-semibold text-slate-800">Voz</span>
      <ControlSegmentado opciones={GENEROS} valor={voz.genero} alElegir={elegirGenero} etiqueta="Voz del llamado: hombre o mujer" />
    </div>
  )
}
