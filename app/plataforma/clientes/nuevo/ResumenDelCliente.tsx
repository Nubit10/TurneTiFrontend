'use client'

/**
 * Lo que recibe el cliente y cuanto paga, a la vista en los tres pasos (SPEC-79): una tarjeta a la derecha y, en el
 * celular, una barra sobre los botones que se abre al tocarla.
 */
import { useId, useState } from 'react'
import { CaretUp } from '@phosphor-icons/react'
import { cuentaDe, LaCuenta, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { LoQueIncluye } from '@/components/plataforma/LoQueIncluye'
import type { Plan, PlanesYCobro } from '@/lib/contratos/plataforma'
import { pesos } from '@/lib/plataforma/precios'
import { CADA_CUANTO, cuantos, fechaCorta, loQueRecibe } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'

interface Resumen {
  institucion: string
  plan: Plan | null
  elegido: PlanElegido
  planes: PlanesYCobro
  sedes: { nombre: string; adicionales: number }[]
  gratisHasta: string | null
}

function Contenido({ institucion, plan, elegido, planes, sedes, gratisHasta }: Resumen) {
  return (
    <>
      <div className="shrink-0">
        <p className="break-words text-sm font-semibold leading-5 text-slate-900">{institucion.trim() || 'Nuevo cliente'}</p>
        {plan ? <p className="mt-0.5 text-[13px] leading-5 text-slate-600">Plan {plan.name}</p> : null}
      </div>
      {plan ? (
        <>
          <div tabIndex={0} role="region" aria-label={`Lo que recibe con el plan ${plan.name}`} className="custom-scrollbar min-h-24 flex-1 overflow-y-auto rounded outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
            <LoQueIncluye puntos={loQueRecibe(plan)} />
          </div>
          <div className="shrink-0 border-t border-slate-200 pt-3">
            <LaCuenta plan={plan} elegido={elegido} planes={planes} sedes={sedes} />
            {gratisHasta ? <p className="mt-2.5 text-[13px] font-medium leading-5 text-brand-800">Gratis hasta el {fechaCorta(gratisHasta)}.</p> : null}
          </div>
        </>
      ) : (
        <p className="text-[13px] leading-5 text-slate-600">Elige un plan para ver lo que recibe y cuánto paga.</p>
      )}
    </>
  )
}

/** El alto lo pone la ventana: la lista del plan se desplaza y la cuenta queda siempre a la vista. */
export function TarjetaDelResumen(resumen: Resumen) {
  return (
    <aside aria-label="Resumen del cliente" className="sticky top-0 hidden max-h-[calc(90vh-15.5rem)] flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:flex">
      <Contenido {...resumen} />
    </aside>
  )
}

export function BarraDelResumen(resumen: Resumen) {
  const [abierta, setAbierta] = useState(false)
  const id = useId()
  const { plan, elegido, planes, sedes, gratisHasta } = resumen
  if (!plan) return null
  const cuenta = cuentaDe({ plan, elegido, planes, sedes })
  return (
    <div className="lg:hidden">
      {abierta ? (
        <div id={id} className="mb-3 flex max-h-[45dvh] flex-col gap-3 overflow-y-auto">
          <Contenido {...resumen} />
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={abierta ? id : undefined}
        onClick={() => setAbierta((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-xl bg-slate-100 px-3.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
      >
        <span className="min-w-0 text-xs font-medium leading-5 text-slate-600">
          <span className="block text-sm font-semibold text-slate-900">Plan {plan.name}</span>
          {gratisHasta ? `Gratis hasta el ${fechaCorta(gratisHasta)}` : cuantos(sedes.length, 'sede', 'sedes')}
        </span>
        <span className="flex shrink-0 items-center gap-2 text-right">
          <span className="text-xs font-medium leading-5 text-slate-600">
            <span className="block text-base font-semibold tabular-nums text-slate-900">{pesos(cuenta.total)}</span>
            {CADA_CUANTO[elegido.periodo]}
          </span>
          <CaretUp size={16} weight="bold" aria-hidden="true" className={cn('text-slate-500 transition-transform motion-reduce:transition-none', abierta && 'rotate-180')} />
        </span>
      </button>
    </div>
  )
}
