'use client'

/** Cambiar un plan, los descuentos y los plazos (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada, InterruptorConAyuda } from '@/components/admin/Campos'
import { CampoDePesos, ErrorDelFormulario, OpcionesEnTarjetas, useGuardar, Ventana } from '@/components/plataforma/formularios'
import { SeccionDeVentana } from '@/components/ui/PasosDeVentana'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { enviar } from '@/lib/api/plataforma'
import { RUTA_COBRO, RUTA_PLANES, rutaDelPlan, type Cobro, type Plan, type PlanesYCobro } from '@/lib/contratos/plataforma'
import { cuantos } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'

type Precios = Pick<Plan, 'monthlyPrice' | 'extraScreenPrice' | 'extraSitePrice' | 'minimumMonthlyPrice'>

const VACIO = { monthlyPrice: 0, extraScreenPrice: 50_000, extraSitePrice: 250_000, minimumMonthlyPrice: 0 }

export function EditarPlanDeVenta({ plan, onClose, onGuardado }: { plan: Plan | null; onClose: () => void; onGuardado: (datos: PlanesYCobro) => void }) {
  const [nombre, setNombre] = useState(plan?.name ?? '')
  const [descripcion, setDescripcion] = useState(plan?.description ?? '')
  const [integracion, setIntegracion] = useState(plan?.integration ?? false)
  const [precios, setPrecios] = useState<Precios>(plan ?? VACIO)
  const [incluidos, setIncluidos] = useState(String(plan?.includedScreens ?? 3))
  const [deLaAdicional, setDeLaAdicional] = useState(String(plan?.siteIncludedScreens ?? 2))
  const [incluye, setIncluye] = useState((plan?.features ?? []).join('\n'))
  const [seOfrece, setSeOfrece] = useState(plan?.isActive ?? true)
  const { guardando, error, guardar } = useGuardar('No se pudo guardar el plan.')
  const lineas = incluye.split('\n').map((l) => l.trim()).filter(Boolean)
  const precio = (campo: keyof Precios) => ({ valor: precios[campo], alCambiar: (valor: number | null) => setPrecios((p) => ({ ...p, [campo]: valor ?? 0 })) })

  async function guardarPlan() {
    const datos = await enviar<PlanesYCobro>(plan ? rutaDelPlan(plan.id) : RUTA_PLANES, plan ? 'PATCH' : 'POST', {
      name: nombre.trim(),
      description: descripcion.trim(),
      integration: integracion,
      monthlyPrice: precios.monthlyPrice,
      extraScreenPrice: precios.extraScreenPrice,
      extraSitePrice: precios.extraSitePrice,
      minimumMonthlyPrice: precios.minimumMonthlyPrice,
      includedScreens: Number(incluidos),
      siteIncludedScreens: Number(deLaAdicional),
      features: lineas,
      isActive: seOfrece,
    })
    toast.success(plan ? 'Plan guardado' : 'Plan creado', nombre.trim())
    onGuardado(datos)
  }

  return (
    <Ventana titulo={plan ? `Plan ${plan.name}` : 'Nuevo plan'} descripcion={plan?.clients ? `${cuantos(plan.clients, 'cliente lo tiene', 'clientes lo tienen')}. El cambio les llega en su próximo pago, menos a los que tienen un precio acordado.` : undefined} formulario="plan-de-venta" textoGuardar={plan ? 'Guardar cambios' : 'Crear plan'} guardando={guardando} size="xl" onClose={onClose}>
      <form id="plan-de-venta" onSubmit={(e) => void guardar(e, guardarPlan)} className="space-y-6">
        <SeccionDeVentana titulo="Qué es" descripcion="Como lo lee el cliente en el PDF.">
          <div className="space-y-4">
            <Campo etiqueta="Nombre">
              <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={40} autoComplete="off" />
            </Campo>
            <OpcionesEnTarjetas
              etiqueta="Integración"
              opciones={[
                { valor: 'no', titulo: 'Sin integración', detalle: 'La agenda se llena a mano o con un archivo' },
                { valor: 'si', titulo: 'Con integración', detalle: 'La agenda entra sola desde su sistema' },
              ]}
              valor={integracion ? 'si' : 'no'}
              alElegir={(v) => setIntegracion(v === 'si')}
            />
            <Campo etiqueta="Para quién es">
              <Entrada value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={200} autoComplete="off" />
            </Campo>
            <Campo etiqueta="Qué incluye" ayuda={`Una cosa por renglón, hasta 12. Llevas ${lineas.length}. Los televisores salen solos, no los escribas.`}>
              <textarea value={incluye} onChange={(e) => setIncluye(e.target.value)} rows={6} className={cn(CONTROL, 'h-auto min-h-32 resize-y py-2.5 leading-6')} />
            </Campo>
          </div>
        </SeccionDeVentana>
        <SeccionDeVentana titulo="El plan, cada mes" descripcion="Con la sede principal y sus televisores incluidos.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Valor del plan">
              <CampoDePesos {...precio('monthlyPrice')} required />
            </Campo>
            <Campo etiqueta="Televisores incluidos" ayuda="En la sede principal, dentro de ese valor.">
              <Entrada type="number" min={1} max={100} value={incluidos} onChange={(e) => setIncluidos(e.target.value)} required />
            </Campo>
            <Campo etiqueta="Sede adicional" ayuda="Lo que suma cada una.">
              <CampoDePesos {...precio('extraSitePrice')} />
            </Campo>
            <Campo etiqueta="Televisores de la sede adicional" ayuda="Ya van dentro de su valor.">
              <Entrada type="number" min={1} max={100} value={deLaAdicional} onChange={(e) => setDeLaAdicional(e.target.value)} required />
            </Campo>
            <Campo etiqueta="Televisor adicional" ayuda="Cada uno por encima de los incluidos, en cualquier sede.">
              <CampoDePesos {...precio('extraScreenPrice')} />
            </Campo>
            <Campo etiqueta="No bajar de" ayuda="Te avisa al acordar un precio menor. El cliente no lo ve.">
              <CampoDePesos {...precio('minimumMonthlyPrice')} />
            </Campo>
          </div>
        </SeccionDeVentana>
        {plan ? <InterruptorConAyuda titulo="Ofrecer este plan" ayuda="Apagado, no se le asigna a nadie nuevo ni sale en el PDF. Quien ya lo tiene, lo conserva." etiqueta="Ofrecer este plan" activo={seOfrece} onChange={setSeOfrece} /> : null}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

const DESCUENTOS: { campo: keyof Cobro; etiqueta: string }[] = [
  { campo: 'quarterlyDiscount', etiqueta: 'Trimestral (%)' },
  { campo: 'semiannualDiscount', etiqueta: 'Semestral (%)' },
  { campo: 'annualDiscount', etiqueta: 'Anual (%)' },
]
const PLAZOS: { campo: keyof Cobro; etiqueta: string }[] = [
  { campo: 'privateGraceDays', etiqueta: 'IPS privada (días)' },
  { campo: 'publicGraceDays', etiqueta: 'Hospital público (días)' },
]

export function EditarCobro({ cobro, onClose, onGuardado }: { cobro: Cobro; onClose: () => void; onGuardado: (datos: PlanesYCobro) => void }) {
  const [valores, setValores] = useState<Record<keyof Cobro, string>>({
    quarterlyDiscount: String(cobro.quarterlyDiscount),
    semiannualDiscount: String(cobro.semiannualDiscount),
    annualDiscount: String(cobro.annualDiscount),
    privateGraceDays: String(cobro.privateGraceDays),
    publicGraceDays: String(cobro.publicGraceDays),
  })
  const { guardando, error, guardar } = useGuardar('No se pudieron guardar los descuentos.')
  const campo = ({ campo: c, etiqueta }: { campo: keyof Cobro; etiqueta: string }, max: number) => (
    <Campo key={c} etiqueta={etiqueta}>
      <Entrada type="number" min={0} max={max} step={1} value={valores[c]} onChange={(e) => setValores({ ...valores, [c]: e.target.value })} required />
    </Campo>
  )

  async function cambiar() {
    const datos = await enviar<PlanesYCobro>(RUTA_COBRO, 'PUT', Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, Number(v)])))
    toast.success('Descuentos y plazos guardados')
    onGuardado(datos)
  }

  return (
    <Ventana titulo="Descuentos y plazos" formulario="cobro" textoGuardar="Guardar cambios" guardando={guardando} onClose={onClose}>
      <form id="cobro" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-6">
        <SeccionDeVentana titulo="Descuento por pagar adelantado" descripcion="El pago mensual no lleva descuento.">
          <div className="grid gap-4 sm:grid-cols-3">{DESCUENTOS.map((d) => campo(d, 50))}</div>
        </SeccionDeVentana>
        <SeccionDeVentana titulo="Plazo después de vencer" descripcion="En esos días todo le funciona. Cuando se acaban, no puede crear usuarios, consultorios ni televisores.">
          <div className="grid gap-4 sm:grid-cols-2">{PLAZOS.map((d) => campo(d, 180))}</div>
        </SeccionDeVentana>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
