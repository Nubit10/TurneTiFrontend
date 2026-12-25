'use client'

/** Los planes y precios de Turnetix (SPEC-67): se ven, se cambian, se cotizan y se bajan en PDF para el cliente. */
import { useState } from 'react'
import { Calculator, Check, FilePdf, PencilSimple, Plus, Tag } from '@phosphor-icons/react'
import { Tabla } from '@/components/admin/Campos'
import { CargandoPanel, Dato, Falla } from '@/components/plataforma/piezas'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { PanelDePestana, Pestanas } from '@/components/ui/Pestanas'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { useLectura } from '@/lib/api/plataforma'
import { RUTA_PLANES, type Plan, type PlanesYCobro } from '@/lib/contratos/plataforma'
import { cotizar, descuentoDe, MESES_DEL_PERIODO, PERIODOS, pesos } from '@/lib/plataforma/precios'
import { cuantos, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import Cotizador from './Cotizador'
import { EditarCobro, EditarPlanDeVenta } from './VentanasDePlanes'

const PARTES = [
  { id: 'planes', etiqueta: 'Planes y precios', icono: Tag },
  { id: 'cotizar', etiqueta: 'Cotizar', icono: Calculator },
] as const
type Parte = (typeof PARTES)[number]['id']

function TarjetaDelPlan({ plan, alEditar }: { plan: Plan; alEditar: () => void }) {
  return (
    <Card padded={false} className={cn('flex flex-col', !plan.isActive && 'bg-slate-50')}>
      <CardHeader className="px-5">
        <div className="min-w-0">
          <CardTitle>
            <span className="inline-flex flex-wrap items-center gap-2">
              {plan.name}
              <Badge tone={plan.integration ? 'blue' : 'slate'}>{plan.integration ? 'Con integración' : 'Sin integración'}</Badge>
              {plan.isActive ? null : <Badge tone="amber">No se ofrece</Badge>}
            </span>
          </CardTitle>
          <CardDescription>{cuantos(plan.clients, 'cliente lo tiene', 'clientes lo tienen')}</CardDescription>
        </div>
        <Button size="sm" variant="secondary" onClick={alEditar} aria-label={`Editar el plan ${plan.name}`}>
          <PencilSimple size={15} aria-hidden="true" />
          Editar
        </Button>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col p-5">
        <p className="text-3xl font-semibold tracking-[-0.03em] tabular-nums text-slate-900">
          {pesos(plan.monthlyPrice)}
          <span className="ml-1.5 text-sm font-normal tracking-normal text-slate-500">al mes, con un televisor</span>
        </p>
        {plan.description ? <p className="mt-2 text-sm leading-6 text-slate-600">{plan.description}</p> : null}
        <ul className="mt-4 flex-1 space-y-2">
          {plan.features.map((f) => (
            <li key={f} className="flex gap-2.5 text-sm leading-5 text-slate-700">
              <Check size={16} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0 text-brand-600" />
              {f}
            </li>
          ))}
        </ul>
        <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
          <Dato etiqueta="Televisor adicional">{pesos(plan.extraScreenPrice)} al mes</Dato>
          <Dato etiqueta="Máximo por sede">{cuantos(plan.maxScreens, 'televisor', 'televisores')}</Dato>
          <Dato etiqueta="Publicidad">{plan.adsPrice ? `${pesos(plan.adsPrice)} al mes` : 'Incluida'}</Dato>
          <Dato etiqueta="Puesta en marcha">{pesos(plan.setupPrice)}</Dato>
          <Dato etiqueta="Sede adicional">{pesos(plan.extraSitePrice)} al mes</Dato>
          <Dato etiqueta="Puesta en marcha de otra sede">{pesos(plan.siteSetupPrice)}</Dato>
          <Dato etiqueta="No bajar de">{plan.minimumMonthlyPrice ? `${pesos(plan.minimumMonthlyPrice)} al mes` : 'Sin mínimo'}</Dato>
        </dl>
      </CardContent>
    </Card>
  )
}

export default function PlanesClient() {
  const { datos, setDatos, error, releer } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const [editando, setEditando] = useState<Plan | 'nuevo' | 'cobro' | null>(null)
  const [bajando, setBajando] = useState(false)
  const [parte, setParte] = useState<Parte>('planes')

  if (error && !datos) return <Falla icono={Tag} titulo="No se pudieron cargar los planes" error={error} alReintentar={() => void releer()} />
  if (!datos) return <CargandoPanel cifras={0} />

  const { settings } = datos
  const planes = [...datos.plans].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.monthlyPrice - b.monthlyPrice)
  const ofrecidos = planes.filter((p) => p.isActive)
  const guardado = (nuevos: PlanesYCobro) => {
    setDatos(nuevos)
    setEditando(null)
  }

  async function bajar() {
    if (!datos) return
    setBajando(true)
    try {
      // jsPDF pesa: solo se trae al pedir el PDF.
      const { descargarPdfDePlanes } = await import('@/lib/plataforma/pdf-de-planes')
      await descargarPdfDePlanes(datos)
      toast.success('PDF descargado', 'Con los precios que ves aquí.')
    } catch (falla) {
      toast.error('No se pudo armar el PDF', mensajeDeError(falla))
    } finally {
      setBajando(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pestanas idBase="planes" etiqueta="Planes" pestanas={PARTES} activa={parte} alCambiar={setParte} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setEditando('nuevo')}>
            <Plus size={16} weight="bold" aria-hidden="true" />
            Nuevo plan
          </Button>
          <Button onClick={() => void bajar()} loading={bajando} disabled={!ofrecidos.length}>
            <FilePdf size={18} aria-hidden="true" />
            PDF para el cliente
          </Button>
        </div>
      </div>

      <PanelDePestana idBase="planes" id="cotizar" activa={parte}>
        {ofrecidos.length ? <Cotizador planes={ofrecidos} cobro={settings} /> : <p className="text-sm text-slate-600">Primero ofrece un plan en «Planes y precios».</p>}
      </PanelDePestana>

      <PanelDePestana idBase="planes" id="planes" activa={parte}>
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            {planes.map((p) => (
              <TarjetaDelPlan key={p.id} plan={p} alEditar={() => setEditando(p)} />
            ))}
          </div>

          <Card padded={false}>
            <CardHeader className="px-5">
              <div className="min-w-0">
                <CardTitle>Pago por periodo</CardTitle>
                <CardDescription>
                  Con un televisor. Después de vencer, el plazo es de {cuantos(settings.privateGraceDays, 'día', 'días')} para una IPS privada y {settings.publicGraceDays} para un hospital público.
                </CardDescription>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditando('cobro')}>
                <PencilSimple size={15} aria-hidden="true" />
                Descuentos y plazos
              </Button>
            </CardHeader>
            <CardContent padded={false}>
              <Tabla columnas={['Periodo', 'Descuento', ...ofrecidos.map((p) => p.name)]}>
                {PERIODOS.map((periodo) => {
                  const descuento = descuentoDe(periodo, settings)
                  return (
                    <tr key={periodo}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {NOMBRE_DEL_PERIODO[periodo]}
                        <span className="block text-xs font-normal text-slate-500">{cuantos(MESES_DEL_PERIODO[periodo], 'mes', 'meses')}</span>
                      </td>
                      <td className="px-4 py-3">{descuento ? <Badge tone="green">{`${descuento} %`}</Badge> : <span className="text-slate-500">Sin descuento</span>}</td>
                      {ofrecidos.map((p) => {
                        const cuenta = cotizar(p, { televisores: [1], publicidad: false, periodo }, settings)
                        return (
                          <td key={p.id} className="px-4 py-3 font-semibold tabular-nums text-slate-900">
                            {pesos(cuenta.total)}
                            {cuenta.discount ? <span className="block text-xs font-normal text-slate-500">Ahorra {pesos(cuenta.discount)}</span> : null}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </Tabla>
            </CardContent>
          </Card>
          <p className="text-[13px] leading-5 text-slate-500">
            Estos precios solo los ves tú: no salen en la página pública. Si los cambias, cambian la cotización, el PDF y el próximo pago de quienes no tienen un precio acordado.
          </p>
        </div>
      </PanelDePestana>

      {editando === 'cobro' ? <EditarCobro cobro={settings} onClose={() => setEditando(null)} onGuardado={guardado} /> : null}
      {editando && editando !== 'cobro' ? <EditarPlanDeVenta plan={editando === 'nuevo' ? null : editando} onClose={() => setEditando(null)} onGuardado={guardado} /> : null}
    </div>
  )
}
