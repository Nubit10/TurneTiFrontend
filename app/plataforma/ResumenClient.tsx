'use client'

/** El resumen del dueño de Turnetix (SPEC-67): lo que entra, a quien hay que atender y como se usa el sistema. */
import { useState } from 'react'
import Link from 'next/link'
import { Buildings, CaretRight, ChatsCircle, CheckCircle, HandCoins, Lightning, TrendUp, Wallet, WarningCircle } from '@phosphor-icons/react'
import { CargandoPanel, EtiquetaDeEstado, Falla, Medidor } from '@/components/plataforma/piezas'
import RegistrarPago from '@/components/plataforma/RegistrarPago'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import { useLectura } from '@/lib/api/plataforma'
import { RUTA_RESUMEN, type PendienteDelResumen, type ResumenDeLaPlataforma } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES, SECCION_CUENTAS, SECCION_PAGOS, SECCION_SOPORTE } from '@/lib/permissions/rutas'
import { pesos } from '@/lib/plataforma/precios'
import { cuantos, ESTADO_DEL_CLIENTE, ESTADOS_DEL_CLIENTE, situacionDelCliente } from '@/lib/plataforma/textos'

const ENLACE = 'inline-flex shrink-0 items-center gap-1 rounded text-[13px] font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40'

function VerMas({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={ENLACE}>
      {children}
      <CaretRight size={12} weight="bold" aria-hidden="true" />
    </Link>
  )
}

function Pendiente({ cliente, alPagar }: { cliente: PendienteDelResumen; alPagar: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:flex-nowrap">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link href={`${SECCION_CLIENTES}/${cliente.id}`} className="min-w-0 text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline">
            {cliente.name}
          </Link>
          <EtiquetaDeEstado estado={cliente.status} />
        </div>
        <p className="mt-1 text-[13px] leading-5 text-slate-600">{situacionDelCliente(cliente)}</p>
      </div>
      {cliente.amount !== null ? (
        <div className="text-left sm:text-right">
          <p className="text-sm font-semibold tabular-nums text-slate-900">{pesos(cliente.amount)}</p>
          <p className="text-xs text-slate-500">{cliente.planName}</p>
        </div>
      ) : null}
      <Button size="sm" variant="secondary" onClick={alPagar} aria-label={`Registrar pago de ${cliente.name}`} className="ml-auto sm:ml-0">
        <HandCoins size={16} aria-hidden="true" />
        Registrar pago
      </Button>
    </li>
  )
}

export default function ResumenClient() {
  const { datos, error, releer } = useLectura<ResumenDeLaPlataforma>(RUTA_RESUMEN)
  const [pagando, setPagando] = useState<string | null>(null)

  if (error && !datos) return <Falla icono={WarningCircle} titulo="No se pudo cargar el resumen" error={error} alReintentar={() => void releer()} />
  if (!datos) return <CargandoPanel />

  const { clients, attention, income, users, screens, support } = datos
  const gratis = clients.byStatus.TRIAL
  const conPlan = clients.byPlan.reduce((n, p) => n + p.clients, 0) - gratis
  const pagosDelMes = [income.advance && cuantos(income.advance, 'anticipado', 'anticipados'), income.onTime && `${income.onTime} a tiempo`, income.late && cuantos(income.late, 'atrasado', 'atrasados')].filter(Boolean)
  const estados = ESTADOS_DEL_CLIENTE.filter((e) => clients.byStatus[e] > 0)

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador icono={TrendUp} etiqueta="Ingreso mensual" valor={pesos(income.monthly)} detalle={gratis ? `${cuantos(conPlan, 'paga', 'pagan')} · ${gratis} gratis` : `De ${cuantos(conPlan, 'cliente con plan', 'clientes con plan')}`} tono={TONOS_INDICADOR.acento} />
        <TarjetaIndicador icono={Wallet} etiqueta="Recibido este mes" valor={pesos(income.receivedThisMonth)} detalle={pagosDelMes.join(', ') || 'Todavía no hay pagos este mes'} tono={TONOS_INDICADOR.verde} />
        <TarjetaIndicador
          icono={HandCoins}
          etiqueta="Por cobrar"
          valor={pesos(income.overdue)}
          detalle={income.overdueClients ? cuantos(income.overdueClients, 'cliente vencido', 'clientes vencidos') : 'Nadie está atrasado'}
          tono={income.overdueClients ? TONOS_INDICADOR.rojo : TONOS_INDICADOR.pizarra}
        />
        <TarjetaIndicador icono={Buildings} etiqueta="Clientes" valor={clients.total} detalle={`${cuantos(clients.sites, 'sede', 'sedes')} · ${clients.byStatus.ACTIVE} al día`} tono={TONOS_INDICADOR.pizarra} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card padded={false}>
            <CardHeader className="px-5">
              <div className="min-w-0">
                <CardTitle>Por atender{attention.length ? ` (${attention.length})` : ''}</CardTitle>
                <CardDescription>Planes y periodos gratuitos vencidos o por vencer, lo más urgente primero</CardDescription>
              </div>
              <VerMas href={SECCION_CLIENTES}>Ver clientes</VerMas>
            </CardHeader>
            {attention.length ? (
              <ul className="divide-y divide-slate-100">
                {attention.map((c) => (
                  <Pendiente key={c.id} cliente={c} alPagar={() => setPagando(c.id)} />
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-600">
                <CheckCircle size={22} weight="duotone" className="shrink-0 text-emerald-600" aria-hidden="true" />
                Todos tus clientes están al día. Aquí saldrán los que estén por vencer.
              </div>
            )}
          </Card>

          <div className="grid items-start gap-5 md:grid-cols-2">
            <Card padded={false}>
              <CardHeader className="px-5">
                <CardTitle>Clientes por estado</CardTitle>
              </CardHeader>
              <ul className="p-2.5">
                {estados.map((estado) => (
                  <li key={estado}>
                    <Link
                      href={`${SECCION_CLIENTES}?estado=${estado}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <EtiquetaDeEstado estado={estado} />
                        <span className="hidden text-[13px] leading-5 text-slate-500 lg:block">{ESTADO_DEL_CLIENTE[estado].ayuda}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-slate-900">{clients.byStatus[estado]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
            <Card padded={false}>
              <CardHeader className="px-5">
                <CardTitle>Clientes por plan</CardTitle>
                <VerMas href={SECCION_PAGOS}>Ver pagos</VerMas>
              </CardHeader>
              <CardContent className="space-y-4 p-5">
                {clients.byPlan.map((p) => (
                  <Medidor key={p.name} etiqueta={p.name} valor={p.clients} total={clients.total} />
                ))}
                {clients.byStatus.NO_PLAN ? <p className="text-[13px] text-slate-500">{cuantos(clients.byStatus.NO_PLAN, 'cliente no tiene', 'clientes no tienen')} plan todavía.</p> : null}
                {!clients.total ? <p className="text-sm text-slate-500">Crea tu primer cliente en Clientes.</p> : null}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="space-y-5">
          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Soporte</CardTitle>
              <VerMas href={SECCION_SOPORTE}>Ver tickets</VerMas>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              <p className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200">
                  <ChatsCircle size={18} weight="duotone" />
                </span>
                <span className="text-sm text-slate-600">
                  <strong className="font-semibold text-slate-900">{support.open ? cuantos(support.open, 'ticket abierto', 'tickets abiertos') : 'Sin tickets abiertos'}</strong>
                  {support.open ? <span className="block text-[13px]">{support.unread ? `${support.unread} sin leer` : 'Todo leído'}</span> : null}
                </span>
              </p>
              {support.priority ? (
                <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-950">
                  <Lightning size={15} weight="fill" aria-hidden="true" className="text-amber-600" />
                  {cuantos(support.priority, 'es prioritario', 'son prioritarios')}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Usuarios y televisores</CardTitle>
              <VerMas href={SECCION_CUENTAS}>Ver usuarios</VerMas>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <Medidor etiqueta="Cuentas encendidas" valor={users.active} total={users.total} ayuda="De todas las credenciales creadas" />
              <Medidor etiqueta="Entraron en los últimos 30 días" valor={users.recent} total={users.active} ayuda="De las cuentas encendidas" />
              <Medidor etiqueta="Televisores vinculados" valor={screens.linked} total={screens.contracted} ayuda={screens.linked ? `${cuantos(screens.connected, 'conectado', 'conectados')} ahora` : 'De los contratados'} />
            </CardContent>
          </Card>
        </div>
      </div>

      {pagando ? (
        <RegistrarPago
          clienteId={pagando}
          onClose={() => setPagando(null)}
          onGuardado={() => {
            setPagando(null)
            void releer()
          }}
        />
      ) : null}
    </div>
  )
}
