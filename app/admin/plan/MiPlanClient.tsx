'use client'

/** El plan de la institucion, lo que incluye y lo que ya usa (SPEC-72). Nunca lleva precios: el Backend no los manda. */
import { useRouter } from 'next/navigation'
import { CalendarCheck, Headset, SealCheck } from '@phosphor-icons/react'
import { LoQueIncluye } from '@/components/plataforma/LoQueIncluye'
import { CargandoPanel, Dato, Falla, Medidor } from '@/components/plataforma/piezas'
import { useSedesDelMarco } from '@/components/sedes/useSedesDeLaCuenta'
import { PAGINA_DE_SOPORTE, SOPORTE_DESDE_INICIO } from '@/components/soporte/useSoporteEnElMarco'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'
import { useLectura } from '@/lib/api/plataforma'
import { RUTA_MI_PLAN, type MiPlan } from '@/lib/contratos/plataforma'
import { cuantos, fechaCorta, loQueRecibe, vigenciaDeMiPlan } from '@/lib/plataforma/textos'

function EscribirASoporte() {
  const enInicio = useSedesDelMarco() !== null
  const router = useRouter()
  return (
    <Button variant="secondary" onClick={() => router.push(enInicio ? SOPORTE_DESDE_INICIO : PAGINA_DE_SOPORTE)}>
      <Headset size={17} aria-hidden="true" />
      Escribir a soporte
    </Button>
  )
}

function Sede({ sede, esLaAbierta }: { sede: MiPlan['sites'][number]; esLaAbierta: boolean }) {
  return (
    <li className="grid items-center gap-x-8 gap-y-3 px-5 py-4 sm:grid-cols-2">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-words text-sm font-semibold text-slate-900">{sede.name}</span>
          {esLaAbierta ? <Badge tone="blue">Estás aquí</Badge> : null}
        </p>
        <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{[sede.city, cuantos(sede.activeUsers, 'usuario activo', 'usuarios activos')].filter(Boolean).join(' · ')}</p>
      </div>
      {sede.totalScreens === null ? (
        <p className="text-[13px] leading-5 text-slate-600">{cuantos(sede.linkedScreens, 'televisor vinculado', 'televisores vinculados')}</p>
      ) : (
        <Medidor etiqueta="Televisores vinculados" valor={sede.linkedScreens} total={sede.totalScreens} />
      )}
    </li>
  )
}

/** `conSoporte`: la cuenta puede escribir tickets. El dueño, no. */
export default function MiPlanClient({ conSoporte }: { conSoporte: boolean }) {
  // Desde Inicio no se esta dentro de ninguna sede.
  const enInicio = useSedesDelMarco() !== null
  const { datos, error, releer } = useLectura<MiPlan>(RUTA_MI_PLAN)

  if (error && !datos) return <Falla icono={SealCheck} titulo="No se pudo cargar tu plan" error={error} alReintentar={() => void releer()} />
  if (!datos) return <CargandoPanel cifras={0} />

  const { plan } = datos
  if (!plan)
    return (
      <Card>
        <EmptyState
          icon={SealCheck}
          title="Tu institución todavía no tiene un plan asignado"
          description={conSoporte ? 'Turnetix te sigue funcionando. Escríbenos por Soporte técnico y te lo asignamos.' : 'Turnetix te sigue funcionando. Cuando te asignemos uno, lo verás aquí.'}
          action={conSoporte ? <EscribirASoporte /> : undefined}
        />
      </Card>
    )

  const vigencia = vigenciaDeMiPlan(datos)
  return (
    <div className="space-y-5">
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <SealCheck size={26} weight="duotone" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="break-words text-[13px] font-medium leading-5 text-slate-500">{datos.institution}</p>
              <h2 className="text-2xl font-semibold leading-8 tracking-[-0.02em] text-slate-900">Plan {plan.name}</h2>
              {plan.description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">{plan.description}</p> : null}
            </div>
          </div>
          <div className="shrink-0 rounded-2xl bg-slate-50 px-4 py-3.5 lg:min-w-64">
            <Badge tone={vigencia.tono}>{vigencia.estado}</Badge>
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarCheck size={18} aria-hidden="true" className="shrink-0 text-slate-500" />
              {vigencia.titulo}
            </p>
            <p className="mt-0.5 text-[13px] leading-5 text-slate-600">{vigencia.detalle}</p>
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card padded={false}>
          <CardHeader className="px-5">
            <CardTitle>Lo que incluye</CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <LoQueIncluye puntos={loQueRecibe(plan)} className="grid gap-x-8 gap-y-3 space-y-0 sm:grid-cols-2" />
            {plan.base?.features.length ? (
              <div className="mt-5 border-t border-slate-100 pt-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Y todo lo del plan {plan.base.name}</h3>
                <LoQueIncluye puntos={plan.base.features} className="grid gap-x-8 gap-y-3 space-y-0 sm:grid-cols-2" />
              </div>
            ) : null}
          </CardContent>
        </Card>
        <Card padded={false}>
          <CardHeader className="px-5">
            <CardTitle>Detalles</CardTitle>
          </CardHeader>
          <CardContent className="px-5 py-2">
            <dl className="divide-y divide-slate-100">
              <Dato etiqueta="Conexión con tu sistema">{plan.integration ? 'Incluida' : 'No incluida'}</Dato>
              <Dato etiqueta="Televisores">{plan.includedScreens} en la sede principal y {plan.siteIncludedScreens} en cada sede adicional</Dato>
              {datos.startsOn ? <Dato etiqueta="Empezó">{fechaCorta(datos.startsOn)}</Dato> : null}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card padded={false}>
        <CardHeader className="px-5">
          <div className="min-w-0">
            <CardTitle>Lo que estás usando</CardTitle>
            <CardDescription>{conSoporte ? '¿Necesitas otro televisor, otra sede o cambiar de plan? Escríbenos y lo activamos.' : 'Los usuarios y los televisores de cada sede.'}</CardDescription>
          </div>
          {conSoporte ? <EscribirASoporte /> : null}
        </CardHeader>
        <ul className="divide-y divide-slate-100">
          {datos.sites.map((sede) => (
            <Sede key={sede.id} sede={sede} esLaAbierta={sede.isCurrent && !enInicio && datos.sites.length > 1} />
          ))}
        </ul>
      </Card>
    </div>
  )
}
