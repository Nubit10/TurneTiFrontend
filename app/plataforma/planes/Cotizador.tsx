'use client'

/** Cuanto cobrarle a un cliente segun sus sedes y televisores (SPEC-67). No guarda nada: es para responder en una llamada. */
import { useState } from 'react'
import { Copy, Minus, Plus, Trash } from '@phosphor-icons/react'
import { InterruptorConAyuda } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { copiar } from '@/components/plataforma/formularios'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import type { Cobro, Periodo, Plan } from '@/lib/contratos/plataforma'
import { cotizar, PERIODOS, pesos, precioDeLaSede } from '@/lib/plataforma/precios'
import { CADA_CUANTO, cuantos, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'

const PASO = 'grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40'

const nombreDeLaSede = (i: number) => (i ? `Sede adicional ${i > 1 ? i : ''}`.trim() : 'Sede principal')

export default function Cotizador({ planes, cobro }: { planes: Plan[]; cobro: Cobro }) {
  const [planId, setPlanId] = useState(planes[0].id)
  const plan = planes.find((p) => p.id === planId) ?? planes[0]
  const [pedidos, setPedidos] = useState<number[]>([1])
  // Al pasar a un plan con menos cupo no se queda por encima.
  const sedes = pedidos.map((tv) => Math.min(tv, plan.maxScreens))
  const [periodo, setPeriodo] = useState<Periodo>('MONTHLY')
  const [publicidad, setPublicidad] = useState(false)
  const conPublicidad = plan.adsPrice > 0 && publicidad

  const cuenta = cotizar(plan, { televisores: sedes, publicidad: conPublicidad, periodo }, cobro)
  const puestaEnMarcha = plan.setupPrice + (sedes.length - 1) * plan.siteSetupPrice
  const cambiar = (i: number, tv: number) => setPedidos(sedes.map((n, j) => (j === i ? tv : n)))

  const resumen = [
    `Turnetix, plan ${plan.name} (${plan.integration ? 'con integración' : 'sin integración'})`,
    ...sedes.map((tv, i) => `- ${nombreDeLaSede(i)} con ${cuantos(tv, 'televisor', 'televisores')}: ${pesos(precioDeLaSede(plan, tv, i === 0))} al mes`),
    ...(conPublicidad ? [`- Publicidad en los televisores: ${pesos(plan.adsPrice)} al mes`] : []),
    `Pago ${NOMBRE_DEL_PERIODO[periodo].toLowerCase()}: ${pesos(cuenta.total)} ${CADA_CUANTO[periodo]}${cuenta.discount ? ` (${cuenta.discountPercent} % de descuento, ahorra ${pesos(cuenta.discount)})` : ''}`,
    `Puesta en marcha, una sola vez: ${pesos(puestaEnMarcha)}`,
  ].join('\n')

  return (
    <Card padded={false} className="overflow-hidden">
      <CardHeader className="px-5">
        <div className="min-w-0">
          <CardTitle>Cotizar</CardTitle>
          <CardDescription>Arma lo que necesita el cliente y mira cuánto vale</CardDescription>
        </div>
      </CardHeader>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem]">
        <CardContent className="space-y-5 p-5">
          <div className="grid gap-4 xl:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-slate-700">Plan</p>
              <ControlSegmentado etiqueta="Plan a cotizar" opciones={planes.map((p) => ({ valor: p.id, texto: p.name }))} valor={plan.id} alElegir={setPlanId} />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-slate-700">Cada cuánto paga</p>
              <ControlSegmentado etiqueta="Cada cuánto paga" opciones={PERIODOS.map((p) => ({ valor: p, texto: NOMBRE_DEL_PERIODO[p] }))} valor={periodo} alElegir={setPeriodo} className="grid grid-cols-2 sm:inline-flex" />
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-slate-700">
              Sedes y televisores <span className="font-normal text-slate-500">(hasta {plan.maxScreens} por sede)</span>
            </p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {sedes.map((tv, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex">
                  <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">{nombreDeLaSede(i)}</span>
                  <span className="order-1 flex items-center gap-2 sm:order-none">
                    <button type="button" className={PASO} disabled={tv <= 1} onClick={() => cambiar(i, tv - 1)} aria-label={`Un televisor menos en ${nombreDeLaSede(i)}`}>
                      <Minus size={14} weight="bold" />
                    </button>
                    <span aria-live="polite" className="w-24 text-center text-sm tabular-nums text-slate-900">
                      {cuantos(tv, 'televisor', 'televisores')}
                    </span>
                    <button type="button" className={PASO} disabled={tv >= plan.maxScreens} onClick={() => cambiar(i, tv + 1)} aria-label={`Un televisor más en ${nombreDeLaSede(i)}`}>
                      <Plus size={14} weight="bold" />
                    </button>
                  </span>
                  <span className="w-24 text-right text-sm font-semibold tabular-nums text-slate-900">{pesos(precioDeLaSede(plan, tv, i === 0))}</span>
                  <button type="button" className={`${PASO} order-2 justify-self-end border-transparent sm:order-none ${i ? '' : 'invisible'}`} disabled={!i} onClick={() => setPedidos(sedes.filter((_, j) => j !== i))} aria-label={`Quitar ${nombreDeLaSede(i)}`}>
                    <Trash size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="secondary" className="mt-3" disabled={sedes.length >= 20} onClick={() => setPedidos([...sedes, 1])}>
              <Plus size={15} weight="bold" aria-hidden="true" />
              Agregar otra sede
            </Button>
          </div>
          {plan.adsPrice > 0 ? (
            <InterruptorConAyuda titulo="Publicidad en los televisores" ayuda={`Suma ${pesos(plan.adsPrice)} al mes.`} etiqueta="Agregar publicidad" activo={publicidad} onChange={setPublicidad} />
          ) : (
            <p className="text-[13px] text-slate-500">La publicidad en los televisores va incluida en este plan.</p>
          )}
        </CardContent>
        <div aria-live="polite" className="flex flex-col border-t border-slate-200 bg-slate-50 p-5 lg:border-l lg:border-t-0">
          <p className="text-[13px] font-medium text-slate-600">{periodo === 'MONTHLY' ? 'Paga al mes' : `Paga ${CADA_CUANTO[periodo]}`}</p>
          <p className="mt-1 text-[2rem] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-slate-900">{pesos(cuenta.total)}</p>
          <dl className="mt-3 flex-1 divide-y divide-slate-200 border-t border-slate-200">
            <Linea etiqueta="Mensualidad">{pesos(cuenta.monthly)}</Linea>
            {cuenta.discount ? <Linea etiqueta={`Ahorra (${cuenta.discountPercent} %)`}>{pesos(cuenta.discount)}</Linea> : null}
            <Linea etiqueta="Puesta en marcha, una vez">{pesos(puestaEnMarcha)}</Linea>
          </dl>
          <Button variant="secondary" className="mt-4 w-full" onClick={() => void copiar(resumen, 'Cotización')}>
            <Copy size={16} aria-hidden="true" />
            Copiar para enviar
          </Button>
        </div>
      </div>
    </Card>
  )
}

function Linea({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[13px] text-slate-600">{etiqueta}</dt>
      <dd className="text-sm font-semibold tabular-nums text-slate-900">{children}</dd>
    </div>
  )
}
