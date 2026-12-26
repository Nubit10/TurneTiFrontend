'use client'

/** El menu de «Inicio» para quien administra varias sedes: su plan y «Tus sedes» (SPEC-79). El de una sede es el de siempre. */
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CaretRight, CircleNotch, House } from '@phosphor-icons/react'
import type { SedesDeLaCuenta } from '@/components/sedes/useSedesDeLaCuenta'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import type { MiSede } from '@/lib/contratos/plataforma'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import { buscarSedes, inicialesDeLaSede } from '@/lib/plataforma/mis-sedes'
import { cn } from '@/lib/ui'

/** Con mas, el menu trae buscador. */
const SEDES_SIN_BUSCADOR = 8

const FOCO = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/20'

function BotonDeSede({ sede, plegada, abriendo, alAbrir }: { sede: MiSede; plegada: boolean; abriendo: string | null; alAbrir: () => void }) {
  const esta = abriendo === sede.id
  return (
    <li>
      <button
        type="button"
        onClick={alAbrir}
        disabled={!sede.isActive || (abriendo !== null && !esta)}
        aria-busy={esta}
        title={plegada ? `${sede.name}${sede.isActive ? '' : ' (apagada)'}` : undefined}
        className={cn(
          'group flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
          FOCO,
          esta ? 'bg-brand-50 text-brand-900' : sede.isActive ? 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50' : 'cursor-not-allowed text-slate-500',
          plegada && 'lg:h-10 lg:w-10 lg:justify-center lg:px-0 lg:py-0',
        )}
      >
        <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', sede.isActive ? 'bg-green-500' : 'bg-slate-300', plegada && 'lg:hidden')} />
        {plegada ? (
          <span aria-hidden="true" className={cn('hidden h-8 w-8 place-items-center rounded-lg text-[11px] font-semibold lg:grid', sede.isActive ? 'bg-brand-50 text-brand-800' : 'bg-slate-100 text-slate-400')}>
            {esta ? <CircleNotch size={15} className="animate-spin" /> : inicialesDeLaSede(sede.name)}
          </span>
        ) : null}
        <span className={cn('min-w-0 flex-1', plegada && 'lg:sr-only')}>
          <span className="block break-words font-medium leading-5">{sede.name}</span>
          {sede.city ? <span className="block break-words text-xs text-slate-500">{sede.city}</span> : null}
        </span>
        <span className={cn('shrink-0 text-xs text-slate-500', plegada && 'lg:sr-only')}>
          {!sede.isActive ? 'Apagada' : esta ? <CircleNotch size={15} aria-hidden="true" className="animate-spin text-brand-600" /> : <CaretRight size={13} weight="bold" aria-hidden="true" className="text-slate-400" />}
        </span>
      </button>
    </li>
  )
}

export default function MenuDeInicio({ prefijo, plegada, sedes, plan }: { prefijo: string; plegada: boolean; sedes: SedesDeLaCuenta; plan: React.ReactNode }) {
  const enInicio = usePathname() === SECCION_MIS_SEDES
  const [buscado, setBuscado] = useState('')
  const todas = sedes.datos?.sites ?? null
  const conBuscador = (todas?.length ?? 0) > SEDES_SIN_BUSCADOR
  const visibles = todas ? (conBuscador ? buscarSedes(todas, buscado) : todas) : []
  const idRotulo = `${prefijo}-tus-sedes`

  return (
    <>
      <div className={cn('space-y-0.5', plegada && 'lg:flex lg:flex-col lg:items-center')}>
        <Link
          href={SECCION_MIS_SEDES}
          aria-current={enInicio ? 'page' : undefined}
          title={plegada ? 'Inicio' : undefined}
          className={cn(
            'flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
            FOCO,
            enInicio ? 'bg-brand-50 font-semibold text-brand-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900',
            plegada && 'lg:h-10 lg:w-10 lg:justify-center lg:px-0 lg:py-0',
          )}
        >
          <House size={18} weight={enInicio ? 'fill' : 'regular'} aria-hidden="true" className={cn('shrink-0', enInicio ? 'text-brand-700' : 'text-slate-500')} />
          <span className={cn(plegada && 'lg:sr-only')}>Inicio</span>
        </Link>
        {plan}
      </div>

      <div className={cn(plegada && 'lg:border-t lg:border-slate-200 lg:pt-3')}>
        <p id={idRotulo} className={cn('px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500', plegada && 'lg:sr-only')}>
          Tus sedes{todas ? ` (${todas.length})` : ''}
        </p>
        {conBuscador ? (
          <EntradaDeBusqueda
            value={buscado}
            onChange={(e) => setBuscado(e.target.value)}
            placeholder="Buscar sede"
            aria-label="Buscar entre tus sedes"
            className={cn('mb-2', plegada && 'lg:hidden')}
          />
        ) : null}
        {todas ? (
          <ul aria-labelledby={idRotulo} className={cn('space-y-0.5', plegada && 'lg:flex lg:flex-col lg:items-center lg:gap-1 lg:space-y-0')}>
            {visibles.map((sede) => (
              <BotonDeSede key={sede.id} sede={sede} plegada={plegada} abriendo={sedes.abriendo} alAbrir={() => void sedes.abrir(sede)} />
            ))}
          </ul>
        ) : sedes.error ? (
          <p className={cn('px-2.5 text-[13px] leading-5 text-slate-500', plegada && 'lg:hidden')}>No se pudieron cargar.</p>
        ) : (
          <div aria-hidden="true" className="space-y-1.5 px-1">
            {[0, 1].map((n) => (
              <span key={n} className="block h-9 animate-pulse rounded-lg bg-slate-50" />
            ))}
          </div>
        )}
        {todas && conBuscador && visibles.length === 0 ? <p role="status" className="px-2.5 text-[13px] text-slate-500">Ninguna sede coincide.</p> : null}
      </div>
    </>
  )
}
