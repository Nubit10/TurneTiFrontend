'use client'

/** Todo lo de un cliente en una pagina (SPEC-67): su situacion, sus sedes, sus pagos, su plan y sus cuentas. */
import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Buildings, HandCoins, MapPin, PencilSimple, Plus, Prohibit, Receipt, Television, UserCircle, UserPlus } from '@phosphor-icons/react'
import AnularPago from '@/components/plataforma/AnularPago'
import RegistrarPago from '@/components/plataforma/RegistrarPago'
import { PagosEnRenglones } from '@/components/plataforma/TablaDePagos'
import { CrearCuenta } from '@/components/plataforma/VentanasDeCuentas'
import { CargandoPanel, Dato, EtiquetaDeEstado, Falla, Medidor } from '@/components/plataforma/piezas'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { consulta, enviar, useLectura } from '@/lib/api/plataforma'
import { rutaDelCliente, rutaReactivar, rutaSuspender, type ClienteConPagos, type DuenoDelCliente, type Pago, type SedeDelCliente } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES, SECCION_CUENTAS } from '@/lib/permissions/rutas'
import { pesos } from '@/lib/plataforma/precios'
import { CADA_CUANTO, cuandoVence, cuantos, enLista, fechaCorta, lugar, NOMBRE_DEL_PERIODO, situacionDelCliente, televisoresDeLaSede, TIPO_DE_CLIENTE, ultimoIngreso } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { EditarDatos, EditarPlan, VentanaDeSede } from './VentanasDelCliente'

type Abierta = 'datos' | 'plan' | 'pago' | 'cuenta' | 'dueno' | 'estado' | { sede: SedeDelCliente | null; proponer?: number } | { anular: Pago } | null

const ingresoDe = (c: DuenoDelCliente) => `${c.username} · ${c.isActive ? `Último ingreso: ${ultimoIngreso(c.lastLoginAt).toLowerCase()}` : 'Cuenta apagada'}`

function Sede({ sede, administran, alEditar }: { sede: SedeDelCliente; /** Los nombres de quienes la llevan. */ administran: string[]; alEditar: (proponer?: number) => void }) {
  // Vinculados antes de cambiar de plan: funcionan, pero no estan en su cuenta.
  const deMas = sede.totalScreens === null ? 0 : Math.max(0, sede.linkedScreens - sede.totalScreens)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:flex-nowrap">
      <span aria-hidden="true" className={cn('hidden size-10 shrink-0 place-items-center rounded-xl ring-1 sm:grid', sede.isActive ? 'bg-brand-50 text-brand-600 ring-brand-200' : 'bg-slate-50 text-slate-400 ring-slate-200')}>
        <Buildings size={20} weight="duotone" />
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-900">
          {sede.name}
          {sede.isMain ? <Badge tone="blue">Principal</Badge> : null}
          {sede.isActive ? null : <Badge tone="slate">Apagada</Badge>}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin size={14} aria-hidden="true" className="text-slate-400" />
            {lugar(sede) || 'Sin municipio'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Television size={14} aria-hidden="true" className="text-slate-400" />
            {sede.includedScreens === null ? cuantos(sede.linkedScreens, 'televisor vinculado', 'televisores vinculados') : `Televisores: ${televisoresDeLaSede(sede.includedScreens, sede.extraScreens)}`}
            {sede.linkedScreens ? ` · ${cuantos(sede.connectedScreens, 'conectado', 'conectados')}` : ''}
          </span>
          <span className="inline-flex items-center gap-1">
            <UserCircle size={14} aria-hidden="true" className="text-slate-400" />
            {administran.length ? `La ${administran.length === 1 ? 'administra' : 'administran'} ${enLista(administran)}` : 'Sin administrador'}
          </span>
          {sede.activeUsers ? <span>{cuantos(sede.activeUsers, 'cuenta encendida', 'cuentas encendidas')}</span> : null}
        </p>
        {deMas ? (
          <p className="mt-1.5 text-[13px] leading-5 text-amber-800">
            Tiene {cuantos(sede.linkedScreens, 'vinculado', 'vinculados')} y su cuenta es de {sede.totalScreens}.{' '}
            <button type="button" onClick={() => alEditar(deMas)} className="rounded font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
              Agregar {cuantos(deMas, 'adicional', 'adicionales')}
            </button>
          </p>
        ) : null}
      </div>
      {sede.monthlyPrice !== null && sede.isActive ? (
        <p className="text-sm font-semibold tabular-nums text-slate-900 sm:text-right">
          {pesos(sede.monthlyPrice)}
          <span className="ml-1 text-xs font-normal text-slate-500 sm:ml-0 sm:block">al mes</span>
        </p>
      ) : null}
      <Button size="sm" variant="secondary" onClick={() => alEditar()} aria-label={`Editar ${sede.name}`} className="ml-auto sm:ml-0">
        Editar
      </Button>
    </li>
  )
}

export default function FichaDelCliente({ id }: { id: string }) {
  const { datos: cliente, error, releer } = useLectura<ClienteConPagos>(rutaDelCliente(id))
  const [abierta, setAbierta] = useState<Abierta>(null)
  const [cambiandoEstado, setCambiandoEstado] = useState(false)

  const volver = (
    <Link href={SECCION_CLIENTES} className="inline-flex items-center gap-1.5 rounded text-[13px] font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
      <ArrowLeft size={14} weight="bold" aria-hidden="true" />
      Todos los clientes
    </Link>
  )

  if (error && !cliente)
    return (
      <div className="space-y-4">
        {volver}
        <Card padded={false}>
          <Falla icono={Buildings} titulo="No se pudo abrir este cliente" error={error} alReintentar={() => void releer()} />
        </Card>
      </div>
    )
  if (!cliente) return <CargandoPanel cifras={2} />

  const suspendido = cliente.status === 'SUSPENDED'
  const cerrar = () => setAbierta(null)
  const guardado = () => {
    setAbierta(null)
    void releer()
  }

  async function cambiarEstado() {
    setCambiandoEstado(true)
    try {
      await enviar(suspendido ? rutaReactivar(id) : rutaSuspender(id), 'POST')
      toast.success(suspendido ? 'Cliente reactivado' : 'Cliente suspendido', suspendido ? 'Su personal ya puede entrar.' : 'Nadie de la institución puede entrar.')
      guardado()
    } catch (falla) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(falla))
    } finally {
      setCambiandoEstado(false)
    }
  }

  const { quote } = cliente
  return (
    <div className="space-y-5">
      {volver}

      <Card padded={false}>
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 className="min-w-0 text-xl font-semibold tracking-[-0.02em] text-slate-900">{cliente.name}</h2>
              <EtiquetaDeEstado estado={cliente.status} />
            </div>
            <p className="mt-1 text-[13px] text-slate-500">
              {[TIPO_DE_CLIENTE[cliente.kind], cliente.taxId ? `NIT ${cliente.taxId}` : null, `Cliente desde el ${fechaCorta(cliente.createdAt)}`].filter(Boolean).join(' · ')}
            </p>
            <p className={cn('mt-3 text-sm', cliente.status === 'OVERDUE' || cliente.status === 'RESTRICTED' ? 'font-medium text-red-700' : 'text-slate-700')}>{situacionDelCliente(cliente)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant={suspendido ? 'primary' : 'secondary'} onClick={() => setAbierta('estado')}>
              {suspendido ? null : <Prohibit size={17} aria-hidden="true" />}
              {suspendido ? 'Reactivar' : 'Suspender'}
            </Button>
            {cliente.plan ? (
              <Button variant={suspendido ? 'secondary' : 'primary'} onClick={() => setAbierta('pago')}>
                <HandCoins size={17} aria-hidden="true" />
                Registrar pago
              </Button>
            ) : (
              <Button onClick={() => setAbierta('plan')}>Asignar un plan</Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Sedes ({cliente.sites.length})</CardTitle>
              <Button size="sm" variant="secondary" onClick={() => setAbierta({ sede: null })}>
                <Plus size={15} weight="bold" aria-hidden="true" />
                Agregar sede
              </Button>
            </CardHeader>
            <ul className="divide-y divide-slate-100">
              {cliente.sites.map((s) => (
                <Sede
                  key={s.id}
                  sede={s}
                  administran={cliente.admins.filter((a) => a.isActive && (a.allSites || a.siteIds.includes(s.id))).map((a) => a.fullName)}
                  alEditar={(proponer) => setAbierta({ sede: s, proponer })}
                />
              ))}
            </ul>
          </Card>

          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Pagos{cliente.payments.length ? ` (${cliente.payments.length})` : ''}</CardTitle>
            </CardHeader>
            <CardContent padded={false}>
              {cliente.payments.length ? (
                <PagosEnRenglones pagos={cliente.payments} alAnular={(pago) => setAbierta({ anular: pago })} />
              ) : (
                <div className="p-5">
                  <EmptyState icon={Receipt} title="Todavía no hay pagos" description="Cuando registres uno, su fecha de vencimiento se corre sola." />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Plan</CardTitle>
              <Button size="sm" variant="secondary" onClick={() => setAbierta('plan')}>
                {cliente.plan ? 'Cambiar' : 'Asignar'}
              </Button>
            </CardHeader>
            <CardContent className="p-5">
              {cliente.plan && quote ? (
                <>
                  <p className="text-sm font-semibold text-slate-900">
                    {cliente.plan.name} <span className="font-normal text-slate-500">· {cliente.plan.integration ? 'con integración' : 'sin integración'}</span>
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums text-slate-900">
                    {pesos(quote.total)} <span className="text-sm font-normal tracking-normal text-slate-500">{CADA_CUANTO[cliente.period]}</span>
                  </p>
                  <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
                    <Dato etiqueta={cliente.isTrial ? 'Gratis hasta' : 'Vencimiento'}>
                      {cliente.awaitingFirstPayment ? (
                        'Falta el primer pago'
                      ) : (
                        <>
                          {fechaCorta(cliente.expiresOn)}
                          <span className="block text-xs font-normal text-slate-500">{cuandoVence(cliente.daysLeft, cliente.isTrial)}</span>
                        </>
                      )}
                    </Dato>
                    <Dato etiqueta="Paga">{NOMBRE_DEL_PERIODO[cliente.period]}</Dato>
                    <Dato etiqueta="Valor al mes">
                      {pesos(quote.monthly)}
                      {cliente.agreedMonthlyPrice !== null ? <span className="block text-xs font-normal text-slate-500">Acordado. De lista: {pesos(quote.listMonthly)}</span> : null}
                    </Dato>
                    {quote.discount ? <Dato etiqueta={`Descuento (${quote.discountPercent} %)`}>−{pesos(quote.discount)}</Dato> : null}
                    <Dato etiqueta="Contrato">{cliente.contractNumber}</Dato>
                  </dl>
                </>
              ) : (
                <p className="text-sm leading-6 text-slate-600">Sin un plan no se lleva su vencimiento ni se registran mensualidades. Mientras tanto, todo le funciona.</p>
              )}
            </CardContent>
          </Card>

          <Card padded={false}>
            <CardHeader className="px-5">
              <div>
                <CardTitle>Cuentas</CardTitle>
                <CardDescription>Credenciales creadas y quién las usa</CardDescription>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setAbierta('cuenta')}>
                <UserPlus size={15} aria-hidden="true" />
                Crear
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <Medidor etiqueta="Encendidas" valor={cliente.users.active} total={cliente.users.total} />
              <Medidor etiqueta="Entraron en los últimos 30 días" valor={cliente.users.recent} total={cliente.users.active} />
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">{cliente.owners.length > 1 ? 'Dueños' : 'Dueño'}</p>
                {cliente.owners.map((o) => (
                  <p key={o.id} className="mt-1.5 text-sm font-medium text-slate-900">
                    {o.fullName}
                    <span className="block text-xs font-normal leading-5 text-slate-500">{ingresoDe(o)}</span>
                  </p>
                ))}
                {cliente.owners.length ? null : (
                  <p className="mt-1 text-[13px] leading-5 text-slate-600">
                    Todavía no tiene cuenta.{' '}
                    <button type="button" onClick={() => setAbierta('dueno')} className="rounded font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
                      Crear su cuenta
                    </button>
                  </p>
                )}
              </div>
              {cliente.admins.length ? (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium text-slate-500">{cliente.admins.length === 1 ? 'Administrador' : 'Administradores'}</p>
                  {cliente.admins.map((o) => (
                    <p key={o.id} className="mt-1.5 text-sm font-medium text-slate-900">
                      {o.fullName}
                      {cliente.sites.length > 1 ? (
                        <span className="block text-xs font-medium leading-5 text-slate-700">
                          {o.allSites ? 'Todas las sedes' : enLista(cliente.sites.filter((s) => o.siteIds.includes(s.id)).map((s) => s.name))}
                        </span>
                      ) : null}
                      <span className="block text-xs font-normal text-slate-500">{ingresoDe(o)}</span>
                    </p>
                  ))}
                </div>
              ) : null}
              <Link href={SECCION_CUENTAS + consulta({ cliente: cliente.id })} className="inline-block rounded text-[13px] font-semibold text-brand-700 hover:underline">
                Ver todas sus cuentas
              </Link>
            </CardContent>
          </Card>

          <Card padded={false}>
            <CardHeader className="px-5">
              <CardTitle>Contacto</CardTitle>
              <Button size="sm" variant="secondary" onClick={() => setAbierta('datos')}>
                <PencilSimple size={15} aria-hidden="true" />
                Editar datos
              </Button>
            </CardHeader>
            <CardContent className="px-5 py-2">
              <dl className="divide-y divide-slate-100">
                <Dato etiqueta="Persona">{cliente.contactName}</Dato>
                <Dato etiqueta="Teléfono">{cliente.contactPhone}</Dato>
                <Dato etiqueta="Correo">{cliente.contactEmail}</Dato>
              </dl>
              {cliente.notes ? <p className="whitespace-pre-line border-t border-slate-100 py-3 text-[13px] leading-5 text-slate-600">{cliente.notes}</p> : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {abierta === 'datos' ? <EditarDatos cliente={cliente} onClose={cerrar} onGuardado={guardado} /> : null}
      {abierta === 'plan' ? <EditarPlan cliente={cliente} onClose={cerrar} onGuardado={guardado} /> : null}
      {abierta === 'pago' ? <RegistrarPago clienteId={cliente.id} onClose={cerrar} onGuardado={guardado} /> : null}
      {abierta === 'cuenta' || abierta === 'dueno' ? <CrearCuenta clientes={[cliente]} clienteId={cliente.id} rolInicial={abierta === 'dueno' ? 'OWNER' : 'ADMIN'} onClose={cerrar} onGuardada={guardado} /> : null}
      {abierta && typeof abierta === 'object' && 'sede' in abierta ? <VentanaDeSede cliente={cliente} sede={abierta.sede} proponer={abierta.proponer} onClose={cerrar} onGuardado={guardado} /> : null}
      {abierta && typeof abierta === 'object' && 'anular' in abierta ? <AnularPago pago={abierta.anular} onClose={cerrar} onAnulado={guardado} /> : null}
      <ConfirmModal
        open={abierta === 'estado'}
        onClose={cerrar}
        onConfirm={() => void cambiarEstado()}
        loading={cambiandoEstado}
        danger={!suspendido}
        title={suspendido ? '¿Reactivar a este cliente?' : '¿Suspender a este cliente?'}
        description={
          suspendido
            ? `El personal de ${cliente.name} podrá entrar otra vez.`
            : `Nadie de ${cliente.name} podrá entrar y sus televisores dejarán de mostrar llamados. Sus datos se conservan y puedes reactivarlo cuando quieras.`
        }
        confirmLabel={suspendido ? 'Reactivar' : 'Suspender'}
      />
    </div>
  )
}
