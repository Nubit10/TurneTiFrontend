'use client'

/** Todos los clientes en una tabla (SPEC-67): plan, vencimiento, televisores, cuentas y lo que pagan. */
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Buildings, CaretRight, Plus } from '@phosphor-icons/react'
import { Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { EtiquetaDeEstado, Falla } from '@/components/plataforma/piezas'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import { consulta, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, type Cliente, type EstadoDelCliente } from '@/lib/contratos/plataforma'
import { useValorConRetraso } from '@/lib/hooks'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import { pesos } from '@/lib/plataforma/precios'
import { cuandoVence, cuantos, ESTADO_DEL_CLIENTE, ESTADOS_DEL_CLIENTE, fechaCorta, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'
import ClienteNuevo from './ClienteNuevo'

const COLUMNAS = ['Institución', 'Estado', 'Plan', 'Vence', 'Televisores', 'Cuentas', 'Al mes']

function Fila({ cliente }: { cliente: Cliente }) {
  const router = useRouter()
  const destino = `${SECCION_CLIENTES}/${cliente.id}`
  const vinculados = cliente.sites.reduce((n, s) => n + s.linkedScreens, 0)
  // Una sede apagada no se cobra: su cupo no cuenta.
  const cupo = cliente.plan ? cliente.sites.reduce((n, s) => n + (s.isActive ? (s.totalScreens ?? 0) : 0), 0) : null
  const municipios = [...new Set(cliente.sites.map((s) => s.city).filter(Boolean))]
  return (
    <tr onClick={() => router.push(destino)} className="cursor-pointer">
      <td className="px-4 py-3">
        <Link href={destino} onClick={(e) => e.stopPropagation()} className="font-semibold text-slate-900 hover:underline">
          {cliente.name}
        </Link>
        <span className="mt-0.5 block text-xs text-slate-500">{[cuantos(cliente.sites.length, 'sede', 'sedes'), municipios.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</span>
      </td>
      <td className="px-4 py-3">
        <EtiquetaDeEstado estado={cliente.status} />
      </td>
      <td className="px-4 py-3 text-slate-700">
        {cliente.plan ? (
          <>
            {cliente.plan.name}
            <span className="block text-xs text-slate-500">{NOMBRE_DEL_PERIODO[cliente.period]}</span>
          </>
        ) : (
          <span className="text-slate-400">Sin plan</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
        {cliente.awaitingFirstPayment ? (
          <span>
            Sin pagos
            <span className="block text-xs text-slate-500">Falta el primero</span>
          </span>
        ) : cliente.expiresOn ? (
          <>
            {fechaCorta(cliente.expiresOn)}
            <span className="block text-xs text-slate-500">{cuandoVence(cliente.daysLeft, cliente.isTrial)}</span>
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="px-4 py-3 tabular-nums text-slate-700">
        {cupo === null ? vinculados : `${vinculados} de ${cupo}`}
      </td>
      <td className="px-4 py-3 tabular-nums text-slate-700">
        {cliente.users.active} de {cliente.users.total}
      </td>
      <td className="px-4 py-3 font-semibold tabular-nums text-slate-900">{cliente.quote ? pesos(cliente.quote.monthly) : <span className="font-normal text-slate-400">—</span>}</td>
    </tr>
  )
}

/** En el celular y la tableta: lo que hace falta para elegir uno, sin siete rotulos por cliente. */
function Renglon({ cliente }: { cliente: Cliente }) {
  const plan = cliente.plan ? `${cliente.plan.name}, ${NOMBRE_DEL_PERIODO[cliente.period].toLowerCase()}` : null
  const vencimiento = cliente.awaitingFirstPayment ? 'Falta el primer pago' : cliente.expiresOn ? cuandoVence(cliente.daysLeft, cliente.isTrial) : null
  return (
    <li>
      <Link href={`${SECCION_CLIENTES}/${cliente.id}`} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-sm font-semibold text-slate-900">{cliente.name}</span>
            <EtiquetaDeEstado estado={cliente.status} />
          </span>
          {plan ? <span className="mt-1 block text-[13px] leading-5 text-slate-500">{[plan, vencimiento].filter(Boolean).join(' · ')}</span> : null}
          <span className="block text-[13px] leading-5 text-slate-500">
            {[cuantos(cliente.sites.length, 'sede', 'sedes'), cuantos(cliente.users.active, 'cuenta encendida', 'cuentas encendidas')].join(' · ')}
          </span>
        </span>
        {cliente.quote ? (
          <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900">
            {pesos(cliente.quote.monthly)}
            <span className="block text-xs font-normal text-slate-500">al mes</span>
          </span>
        ) : null}
        <CaretRight size={14} weight="bold" aria-hidden="true" className="shrink-0 text-slate-400" />
      </Link>
    </li>
  )
}

export default function ClientesClient() {
  const router = useRouter()
  const pedido = useSearchParams().get('estado') as EstadoDelCliente | null
  const estado = pedido && pedido in ESTADO_DEL_CLIENTE ? pedido : ''
  const [busqueda, setBusqueda] = useState('')
  const q = useValorConRetraso(busqueda.trim(), 300)
  const { datos, error, releer } = useLectura<{ total: number; clients: Cliente[] }>(RUTA_CLIENTES + consulta({ q, status: estado }))
  const [creando, setCreando] = useState(false)
  const clientes = datos?.clients ?? []
  const pagina = usePaginacion(clientes, [q, estado])
  const conFiltro = Boolean(q || estado)

  const limpiar = () => {
    setBusqueda('')
    router.replace(SECCION_CLIENTES)
  }

  let contenido
  if (error && !datos) contenido = <Falla icono={Buildings} titulo="No se pudieron cargar los clientes" error={error} alReintentar={() => void releer()} />
  else if (!datos) contenido = <TablaSkeleton columnas={COLUMNAS} filas={5} />
  else if (!clientes.length)
    contenido = (
      <div className="p-5">
        <EmptyState
          icon={Buildings}
          title={conFiltro ? 'Ningún cliente coincide' : 'Todavía no hay clientes'}
          description={conFiltro ? 'Prueba con otro nombre, municipio o estado.' : 'Crea el primero con su dueño, su plan y sus sedes.'}
          action={
            conFiltro ? (
              <Button variant="secondary" onClick={limpiar}>
                Quitar los filtros
              </Button>
            ) : (
              <Button onClick={() => setCreando(true)}>
                <Plus size={17} weight="bold" />
                Nuevo cliente
              </Button>
            )
          }
        />
      </div>
    )
  else
    contenido = (
      <>
        <div className="hidden xl:block">
          <Tabla columnas={COLUMNAS}>
            {pagina.visibles.map((c) => (
              <Fila key={c.id} cliente={c} />
            ))}
          </Tabla>
        </div>
        <ul className="divide-y divide-slate-100 xl:hidden">
          {pagina.visibles.map((c) => (
            <Renglon key={c.id} cliente={c} />
          ))}
        </ul>
        <Paginacion {...pagina} />
      </>
    )

  return (
    <>
      <Card padded={false}>
        <CardHeader className="px-5">
          <div className="min-w-0">
            <CardTitle>Clientes{datos ? ` (${datos.total})` : ''}</CardTitle>
            <CardDescription>Toca uno para ver su plan, sus sedes y sus pagos</CardDescription>
          </div>
          <Button onClick={() => setCreando(true)}>
            <Plus size={17} weight="bold" />
            Nuevo cliente
          </Button>
        </CardHeader>
        <div className="grid gap-3 border-b border-slate-200 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
          <EntradaDeBusqueda value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, NIT, sede o municipio" aria-label="Buscar cliente" />
          <Seleccion value={estado} aria-label="Estado" onChange={(e) => router.replace(SECCION_CLIENTES + consulta({ estado: e.target.value }), { scroll: false })}>
            <option value="">Todos los estados</option>
            {ESTADOS_DEL_CLIENTE.map((e) => (
              <option key={e} value={e}>
                {ESTADO_DEL_CLIENTE[e].nombre}
              </option>
            ))}
          </Seleccion>
        </div>
        <CardContent padded={false}>{contenido}</CardContent>
      </Card>

      {creando ? <ClienteNuevo onClose={() => setCreando(false)} onCreado={() => void releer()} /> : null}
    </>
  )
}
