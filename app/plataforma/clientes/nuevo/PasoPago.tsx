'use client'

/** Paso 3 de «Nuevo cliente»: cada cuanto paga y los dias gratis (SPEC-79). */
import { Campo, Entrada } from '@/components/admin/Campos'
import { CampoDePeriodoGratuito } from '@/components/plataforma/CampoDePeriodoGratuito'
import { CampoDePeriodo, CampoDePrecioAcordado, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import type { Cobro, Plan } from '@/lib/contratos/plataforma'
import type { PeriodoGratuito } from '@/lib/plataforma/periodo-gratuito'
import { hoyEnColombia, pesos } from '@/lib/plataforma/precios'
import { fechaCorta } from '@/lib/plataforma/textos'

export function PasoPago({
  elegido,
  alCambiar,
  plan,
  cobro,
  gratis,
  alDarGratis,
  empieza,
  alEmpezar,
  contrato,
  alPonerContrato,
}: {
  elegido: PlanElegido
  alCambiar: (elegido: PlanElegido) => void
  plan: Plan
  cobro: Cobro
  gratis: PeriodoGratuito | null
  alDarGratis: (gratis: PeriodoGratuito | null) => void
  empieza: string
  alEmpezar: (dia: string) => void
  contrato: string
  alPonerContrato: (contrato: string) => void
}) {
  const parte = { elegido, alCambiar, plan }
  return (
    <div className="space-y-5">
      <h3 data-inicio tabIndex={-1} className="sr-only">
        Pago
      </h3>
      <CampoDePeriodo elegido={elegido} alCambiar={alCambiar} cobro={cobro} />
      <CampoDePeriodoGratuito valor={gratis} alCambiar={alDarGratis} desde={empieza} />
      <SeccionPlegable
        titulo="Precio acordado, inicio y contrato"
        detalle={`Opcional. ${elegido.acordado === null ? 'Paga el precio de lista' : `Paga ${pesos(elegido.acordado)} al mes`} y empieza ${empieza === hoyEnColombia() ? 'hoy' : `el ${fechaCorta(empieza)}`}.`}
        abiertaAlInicio={elegido.acordado !== null}
      >
        <div className="space-y-4">
          <CampoDePrecioAcordado {...parte} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Empieza el" ayuda={gratis ? 'Desde ese día corre su periodo gratuito.' : 'Desde ese día corre su primer pago.'}>
              <Entrada type="date" value={empieza} onChange={(e) => alEmpezar(e.target.value || hoyEnColombia())} />
            </Campo>
            <Campo etiqueta="Número de contrato">
              <Entrada value={contrato} onChange={(e) => alPonerContrato(e.target.value)} maxLength={60} autoComplete="off" />
            </Campo>
          </div>
        </div>
      </SeccionPlegable>
    </div>
  )
}
