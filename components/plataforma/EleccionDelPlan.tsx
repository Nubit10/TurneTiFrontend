'use client'

/** El plan, cada cuanto se paga y el precio acordado, por partes (SPEC-67; SPEC-79). */
import { CheckCircle, Circle } from '@phosphor-icons/react'
import { Campo } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import type { Cobro, Periodo, Plan, PlanesYCobro } from '@/lib/contratos/plataforma'
import { cotizar, descuentoDe, PERIODOS, pesos, renglonesDeLaCuenta } from '@/lib/plataforma/precios'
import { CADA_CUANTO, NOMBRE_DEL_PERIODO, televisoresIncluidos } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { CampoDePesos, OpcionesEnTarjetas } from './formularios'

export interface PlanElegido {
  planId: string | null
  periodo: Periodo
  /** `null`: el precio de lista. */
  acordado: number | null
}

interface Parte {
  elegido: PlanElegido
  alCambiar: (elegido: PlanElegido) => void
}

/** Los planes que se ofrecen, uno al lado del otro: para quien es cada uno, cuanto vale y cuantos televisores trae. */
export function TarjetasDePlan({ elegido, alCambiar, planes }: Parte & { planes: readonly Plan[] }) {
  // Un plan apagado no se ofrece, salvo a quien ya lo tiene.
  const ofrecidos = planes.filter((p) => p.isActive || p.id === elegido.planId)
  return (
    <div role="radiogroup" aria-label="Plan" data-campo="planId" className="grid gap-3 sm:grid-cols-2">
      {ofrecidos.map((plan) => {
        const esEste = plan.id === elegido.planId
        const Marca = esEste ? CheckCircle : Circle
        return (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={esEste}
            onClick={() => alCambiar({ ...elegido, planId: plan.id })}
            className={cn(
              'flex min-w-0 flex-col rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/25',
              esEste ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
            )}
          >
            <span className="flex w-full items-start justify-between gap-2">
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-base font-semibold text-slate-900">{plan.name}</span>
                <Badge tone={plan.integration ? 'blue' : 'slate'}>{plan.integration ? 'Con integración' : 'Sin integración'}</Badge>
              </span>
              <Marca size={22} weight={esEste ? 'fill' : 'regular'} aria-hidden="true" className={cn('shrink-0', esEste ? 'text-brand-600' : 'text-slate-300')} />
            </span>
            <span className="mt-2 text-xl font-semibold tabular-nums tracking-[-0.02em] text-slate-900">
              {pesos(plan.monthlyPrice)}
              <span className="ml-1 text-xs font-normal tracking-normal text-slate-500">al mes</span>
            </span>
            {plan.description ? <span className="mt-1.5 text-[13px] leading-5 text-slate-600">{plan.description}</span> : null}
            <span className="mt-auto pt-2 text-xs font-medium leading-5 text-slate-700">{televisoresIncluidos(plan.includedScreens)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function CampoDePeriodo({ elegido, alCambiar, cobro }: Parte & { cobro: Cobro }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-slate-700">Cada cuánto paga</p>
      <OpcionesEnTarjetas
        etiqueta="Cada cuánto paga"
        columnas="grid-cols-2 sm:grid-cols-4"
        opciones={PERIODOS.map((p) => {
          const descuento = descuentoDe(p, cobro)
          return { valor: p, titulo: NOMBRE_DEL_PERIODO[p], detalle: descuento ? undefined : 'Sin descuento', nota: descuento ? `${descuento} % menos` : undefined }
        })}
        valor={elegido.periodo}
        alElegir={(periodo) => alCambiar({ ...elegido, periodo })}
      />
    </div>
  )
}

export function CampoDePrecioAcordado({ elegido, alCambiar, plan }: Parte & { plan: Plan }) {
  const { acordado } = elegido
  return (
    <Campo
      etiqueta="Precio acordado al mes"
      ayuda={
        acordado !== null && acordado < plan.minimumMonthlyPrice
          ? `Está por debajo de tu mínimo para este plan (${pesos(plan.minimumMonthlyPrice)}).`
          : 'Escríbelo solo si le cobras distinto al precio de lista. Vale para todas sus sedes.'
      }
    >
      <CampoDePesos valor={acordado} alCambiar={(valor) => alCambiar({ ...elegido, acordado: valor })} placeholder="El de lista" />
    </Campo>
  )
}

interface DatosDeLaCuenta {
  plan: Plan
  elegido: PlanElegido
  planes: PlanesYCobro
  /** La primera lleva el valor del plan. */
  sedes: readonly { nombre: string; adicionales: number }[]
}

export const cuentaDe = ({ plan, elegido, planes, sedes }: DatosDeLaCuenta) =>
  cotizar(plan, { adicionales: sedes.map((s) => s.adicionales), periodo: elegido.periodo, acordado: elegido.acordado }, planes.settings)

/** Cuanto paga y por que, linea por linea. */
export function LaCuenta(datos: DatosDeLaCuenta) {
  const { plan, elegido, sedes } = datos
  const cuenta = cuentaDe(datos)
  const acordado = elegido.acordado !== null && cuenta.monthly !== cuenta.listMonthly
  const renglones = renglonesDeLaCuenta(plan, sedes)
  const linea = (rotulo: string, valor: string, clase = 'text-slate-600') => (
    <div key={rotulo} className={cn('flex items-baseline justify-between gap-3 text-[13px] leading-5', clase)}>
      <dt className="min-w-0 break-words">{rotulo}</dt>
      <dd className="shrink-0 font-medium tabular-nums text-slate-900">{valor}</dd>
    </div>
  )
  return (
    <div>
      <dl className="custom-scrollbar max-h-40 space-y-1.5 overflow-y-auto" tabIndex={renglones.length > 5 ? 0 : undefined}>
        {renglones.map((r, i) => (
          <div key={i}>{linea(r.rotulo, pesos(r.valor))}</div>
        ))}
        {acordado ? linea(`Precio acordado (de lista: ${pesos(cuenta.listMonthly)})`, pesos(cuenta.monthly), 'font-medium text-brand-800') : null}
        {cuenta.discount ? linea(`${cuenta.months} meses, con ${cuenta.discountPercent} % menos`, `−${pesos(cuenta.discount)}`, 'text-emerald-700') : null}
      </dl>
      <div aria-live="polite" className="mt-3 rounded-xl bg-slate-900 px-4 py-3 text-white">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-[13px] text-slate-300">Paga {CADA_CUANTO[elegido.periodo]}</span>
          <span className="text-xl font-semibold tabular-nums tracking-[-0.02em]">{pesos(cuenta.total)}</span>
        </p>
        {elegido.periodo !== 'MONTHLY' ? <p className="text-right text-xs tabular-nums text-slate-300">{pesos(cuenta.monthly)} al mes</p> : null}
      </div>
    </div>
  )
}
