'use client'

/**
 * Paso "Programas y especialidades" del modal del servicio: una pestaña para
 * cada catalogo, con su cuenta. Antes iban en dos secciones plegables una
 * sobre otra, cada una con su campo: la ventana se hacia larga y se repetia
 * todo (SPEC-07 T-07.8).
 */

import { useState } from 'react'
import { CheckCircle, FirstAidKit, Stack } from '@phosphor-icons/react/dist/ssr'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Servicio } from '@/lib/turnos/types'
import { cn } from '@/lib/utils'
import EspecialidadesDelServicio from './EspecialidadesDelServicio'
import ProgramasDelServicio from './ProgramasDelServicio'

type Pestana = 'programas' | 'especialidades'

interface Props {
  servicio: Servicio
  programas: ElementoDelCatalogo[]
  especialidades: ElementoDelCatalogo[]
  puedeEditar: boolean
  recargar: { programas: () => Promise<void>; especialidades: () => Promise<void> }
}

export default function CatalogosDelServicio({ servicio, programas, especialidades, puedeEditar, recargar }: Props) {
  const [pestana, setPestana] = useState<Pestana>('programas')
  const cuenta = {
    programas: programas.filter((e) => e.servicioId === servicio.id).length,
    especialidades: especialidades.filter((e) => e.servicioId === servicio.id).length,
  }
  const pestanas: { id: Pestana; titulo: string; icono: React.ReactNode }[] = [
    { id: 'programas', titulo: 'Programas', icono: <Stack size={17} weight="duotone" aria-hidden="true" /> },
    { id: 'especialidades', titulo: 'Especialidades', icono: <FirstAidKit size={17} weight="duotone" aria-hidden="true" /> },
  ]

  function alTeclear(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const otra = pestana === 'programas' ? 'especialidades' : 'programas'
    setPestana(otra)
    document.getElementById(`pestana-${otra}`)?.focus()
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Catálogos del servicio" onKeyDown={alTeclear} className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {pestanas.map((p) => {
          const elegida = p.id === pestana
          return (
            <button
              key={p.id}
              id={`pestana-${p.id}`}
              type="button"
              role="tab"
              aria-selected={elegida}
              aria-controls={`panel-${p.id}`}
              tabIndex={elegida ? 0 : -1}
              onClick={() => setPestana(p.id)}
              className={cn(
                'flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                elegida ? 'bg-white text-tinta shadow-[0_1px_3px_rgb(15_23_42/0.12)]' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              <span className={elegida ? (p.id === 'programas' ? 'text-brand-600' : 'text-violet-600') : undefined}>{p.icono}</span>
              {p.titulo}
              <span
                className={cn(
                  'min-w-6 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                  elegida ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600',
                )}
              >
                {cuenta[p.id]}
              </span>
            </button>
          )
        })}
      </div>

      <div id={`panel-${pestana}`} role="tabpanel" aria-labelledby={`pestana-${pestana}`}>
        {pestana === 'programas' ? (
          <ProgramasDelServicio servicio={servicio} programas={programas} puedeEditar={puedeEditar} alCambiar={recargar.programas} />
        ) : (
          <EspecialidadesDelServicio servicio={servicio} especialidades={especialidades} puedeEditar={puedeEditar} alCambiar={recargar.especialidades} />
        )}
      </div>

      {puedeEditar ? (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <CheckCircle size={14} weight="fill" className="text-emerald-500" aria-hidden="true" />
          Cada cambio aquí se guarda al momento. No hace falta «Guardar cambios».
        </p>
      ) : null}
    </div>
  )
}
