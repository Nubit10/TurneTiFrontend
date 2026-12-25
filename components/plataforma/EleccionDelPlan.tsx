'use client'

/** Elegir plan, periodo, publicidad y precio acordado, con la cuenta a la vista (SPEC-67). */
import { Campo, InterruptorConAyuda } from '@/components/admin/Campos'
import type { Periodo, Plan, PlanesYCobro } from '@/lib/contratos/plataforma'
import { cotizar, descuentoDe, PERIODOS, pesos } from '@/lib/plataforma/precios'
import { CADA_CUANTO, cuantos, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'
import { CampoDePesos, OpcionesEnTarjetas } from './formularios'

export interface PlanElegido {
  planId: string | null
  periodo: Periodo
  publicidad: boolean
  /** `null`: el precio de lista. */
  acordado: number | null
}

export function EleccionDelPlan({
  elegido,
  alCambiar,
  planes,
  televisores,
}: {
  elegido: PlanElegido
  alCambiar: (elegido: PlanElegido) => void
  planes: PlanesYCobro
  /** Los de cada sede; la primera lleva el valor del plan. */
  televisores: readonly number[]
}) {
  const plan = planes.plans.find((p) => p.id === elegido.planId) ?? null
  const cambiar = (cambio: Partial<PlanElegido>) => alCambiar({ ...elegido, ...cambio })
  // Un plan apagado no se ofrece, salvo a quien ya lo tiene.
  const ofrecidos = planes.plans.filter((p) => p.isActive || p.id === elegido.planId)

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-slate-700">Plan</p>
        <OpcionesEnTarjetas
          etiqueta="Plan"
          opciones={ofrecidos.map((p) => ({
            valor: p.id,
            titulo: p.name,
            detalle: `${p.integration ? 'Con integración' : 'Sin integración'} · ${pesos(p.monthlyPrice)} al mes con un televisor, hasta ${p.maxScreens}`,
          }))}
          valor={elegido.planId}
          alElegir={(planId) => cambiar({ planId })}
        />
      </div>
      {plan ? (
        <>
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
          <Campo etiqueta="Precio acordado al mes (opcional)" ayuda={ayudaDelPrecio(plan, elegido.acordado)}>
            <CampoDePesos valor={elegido.acordado} alCambiar={(acordado) => cambiar({ acordado })} placeholder="El de lista" />
          </Campo>
          <LaCuenta plan={plan} elegido={elegido} planes={planes} televisores={televisores} />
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
  return (
    <div aria-live="polite" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-xl bg-slate-900 px-4 py-3.5 text-white">
      <div>
        <p className="text-xs text-slate-300">
          {cuantos(televisores.length, 'sede', 'sedes')} · {cuantos(pantallas, 'televisor', 'televisores')}
        </p>
        <p className="mt-0.5 text-sm font-medium">
          {pesos(cuenta.monthly)} al mes
          {cuenta.monthly !== cuenta.listMonthly ? <span className="ml-1.5 text-xs font-normal text-slate-300">(lista: {pesos(cuenta.listMonthly)})</span> : null}
        </p>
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
