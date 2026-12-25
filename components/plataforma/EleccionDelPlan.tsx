'use client'

/** Elegir plan, periodo, publicidad y precio acordado, con la cuenta a la vista (SPEC-67). */
import { CheckCircle, Circle } from '@phosphor-icons/react'
import { Campo, InterruptorConAyuda } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import type { Periodo, Plan, PlanesYCobro } from '@/lib/contratos/plataforma'
import { cotizar, descuentoDe, PERIODOS, pesos } from '@/lib/plataforma/precios'
import { CADA_CUANTO, cuantos, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { CampoDePesos, OpcionesEnTarjetas } from './formularios'

export interface PlanElegido {
  planId: string | null
  periodo: Periodo
  publicidad: boolean
  /** `null`: el precio de lista. */
  acordado: number | null
}

/** Los planes que se ofrecen, uno al lado del otro: para quien es cada uno y cuanto vale. */
function TarjetasDePlan({ planes, elegido, alElegir }: { planes: readonly Plan[]; elegido: string | null; alElegir: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-2">
      {planes.map((plan) => {
        const esEste = plan.id === elegido
        const Marca = esEste ? CheckCircle : Circle
        return (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={esEste}
            onClick={() => alElegir(plan.id)}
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
            <span className="mt-auto pt-2 text-xs font-medium text-slate-500">Un televisor incluido, hasta {plan.maxScreens} por sede</span>
          </button>
        )
      })}
    </div>
  )
}

export function EleccionDelPlan({
  elegido,
  alCambiar,
  planes,
  televisores,
  children,
  opcional,
  sinCuenta = false,
}: {
  elegido: PlanElegido
  alCambiar: (elegido: PlanElegido) => void
  planes: PlanesYCobro
  /** Los de cada sede; la primera lleva el valor del plan. */
  televisores: readonly number[]
  /** Lo que se pregunta apenas hay plan: los televisores de una sede nueva. */
  children?: React.ReactNode
  /** Lo que acompaña al precio acordado, plegado: casi nunca se toca. */
  opcional?: { titulo: string; detalle: string; campos: React.ReactNode }
  /** La cuenta va en otra parte de la ventana. */
  sinCuenta?: boolean
}) {
  const plan = planes.plans.find((p) => p.id === elegido.planId) ?? null
  const cambiar = (cambio: Partial<PlanElegido>) => alCambiar({ ...elegido, ...cambio })
  // Un plan apagado no se ofrece, salvo a quien ya lo tiene.
  const ofrecidos = planes.plans.filter((p) => p.isActive || p.id === elegido.planId)

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-slate-700">Plan</p>
        <TarjetasDePlan planes={ofrecidos} elegido={elegido.planId} alElegir={(planId) => cambiar({ planId })} />
      </div>
      {plan ? (
        <>
          {children}
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-slate-700">Cada cuánto paga</p>
            <OpcionesEnTarjetas
              etiqueta="Cada cuánto paga"
              columnas="grid-cols-2 sm:grid-cols-4"
              opciones={PERIODOS.map((p) => {
                const descuento = descuentoDe(p, planes.settings)
                return { valor: p, titulo: NOMBRE_DEL_PERIODO[p], detalle: descuento ? undefined : 'Sin descuento', nota: descuento ? `${descuento} % menos` : undefined }
              })}
              valor={elegido.periodo}
              alElegir={(periodo) => cambiar({ periodo })}
            />
          </div>
          {plan.adsPrice > 0 ? (
            <InterruptorConAyuda
              titulo="Publicidad en los televisores"
              ayuda={`Imágenes y videos propios. Suma ${pesos(plan.adsPrice)} al mes.`}
              etiqueta="Publicidad en los televisores"
              activo={elegido.publicidad}
              onChange={(publicidad) => cambiar({ publicidad })}
            />
          ) : null}
          <SeccionPlegable
            titulo={opcional?.titulo ?? 'Precio acordado'}
            detalle={opcional?.detalle ?? (elegido.acordado === null ? 'Opcional. Hoy paga el precio de lista.' : `Paga ${pesos(elegido.acordado)} al mes.`)}
            abiertaAlInicio={elegido.acordado !== null}
          >
            <div className="space-y-4">
              <Campo etiqueta="Precio acordado al mes" ayuda={ayudaDelPrecio(plan, elegido.acordado)}>
                <CampoDePesos valor={elegido.acordado} alCambiar={(acordado) => cambiar({ acordado })} placeholder="El de lista" />
              </Campo>
              {opcional?.campos}
            </div>
          </SeccionPlegable>
          {sinCuenta ? null : <LaCuenta plan={plan} elegido={elegido} planes={planes} televisores={televisores} />}
        </>
      ) : null}
    </div>
  )
}

function ayudaDelPrecio(plan: Plan, acordado: number | null): string {
  if (acordado !== null && acordado < plan.minimumMonthlyPrice) return `Está por debajo de tu mínimo para este plan (${pesos(plan.minimumMonthlyPrice)}).`
  return 'Escríbelo solo si le cobras distinto al precio de lista. Vale para todas sus sedes.'
}

export function LaCuenta({ plan, elegido, planes, televisores }: { plan: Plan; elegido: PlanElegido; planes: PlanesYCobro; televisores: readonly number[] }) {
  const cuenta = cotizar(plan, { televisores, publicidad: elegido.publicidad, periodo: elegido.periodo, acordado: elegido.acordado }, planes.settings)
  const pantallas = televisores.reduce((n, t) => n + t, 0)
  const acordado = cuenta.monthly !== cuenta.listMonthly
  return (
    <div aria-live="polite" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-xl bg-slate-900 px-4 py-3.5 text-white">
      <div>
        <p className="text-xs text-slate-300">
          {cuantos(televisores.length, 'sede', 'sedes')} · {cuantos(pantallas, 'televisor', 'televisores')}
        </p>
        {/* Al mes y sin acuerdo ya lo dice el total: no se repite. */}
        {elegido.periodo !== 'MONTHLY' || acordado ? (
          <p className="mt-0.5 text-sm font-medium">
            {pesos(cuenta.monthly)} al mes
            {acordado ? <span className="ml-1.5 text-xs font-normal text-slate-300">(lista: {pesos(cuenta.listMonthly)})</span> : null}
          </p>
        ) : null}
      </div>
      <div className="text-right">
        <p className="text-xl font-semibold leading-6 tracking-[-0.02em] tabular-nums">{pesos(cuenta.total)}</p>
        <p className="text-xs text-slate-300">
          {CADA_CUANTO[elegido.periodo]}
          {cuenta.discount ? `, ahorra ${pesos(cuenta.discount)}` : ''}
        </p>
      </div>
    </div>
  )
}
