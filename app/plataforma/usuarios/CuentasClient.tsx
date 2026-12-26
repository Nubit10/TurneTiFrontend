'use client'

/** Las cuentas de todos los clientes (SPEC-67): credenciales creadas contra las que de verdad entran. */
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Key, SignIn, UserCheck, UserPlus, Users } from '@phosphor-icons/react'
import { Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import CambiarMiContrasena from '@/components/plataforma/CambiarMiContrasena'
import { CrearCuenta, EditarCuenta } from '@/components/plataforma/VentanasDeCuentas'
import { Falla } from '@/components/plataforma/piezas'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacionDelServidor } from '@/components/ui/Paginacion'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import { consulta, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_USUARIOS_DE_LA_PLATAFORMA, type Cliente, type CuentaDeLaPlataforma, type EstadoDeLaCuenta, type ListaDeCuentas, type RolDeLaCuenta } from '@/lib/contratos/plataforma'
import { useValorConRetraso } from '@/lib/hooks'
import { SECCION_CUENTAS } from '@/lib/permissions/rutas'
import { cuantos, lugar, ROL_DE_LA_CUENTA, ultimoIngreso } from '@/lib/plataforma/textos'
import ClienteNuevo from '../clientes/ClienteNuevo'

const COLUMNAS = ['Persona', 'Rol', 'Institución', 'Último ingreso', 'Cuenta', '']
type FiltroDeRol = RolDeLaCuenta | 'VARIAS' | ''
const ESTADOS: Record<EstadoDeLaCuenta, string> = { in: 'Entraron hace poco', out: 'Sin entrar en 30 días', off: 'Apagadas' }

/** «Todas las sedes» o «3 sedes»; nada si es de una sola. */
const sedesDeLaCuenta = (u: CuentaDeLaPlataforma) => (u.allSites ? 'Todas las sedes' : u.sites.length > 1 ? cuantos(u.sites.length, 'sede', 'sedes') : null)

export default function CuentasClient() {
  const router = useRouter()
  const cliente = useSearchParams().get('cliente') ?? ''
  const [busqueda, setBusqueda] = useState('')
  const q = useValorConRetraso(busqueda.trim(), 300)
  const [rol, setRol] = useState<FiltroDeRol>('')
  const [estado, setEstado] = useState<EstadoDeLaCuenta | ''>('')
  const pagina = usePaginacionDelServidor([q, cliente, rol, estado])
  const { datos, error, releer } = useLectura<ListaDeCuentas>(
    RUTA_USUARIOS_DE_LA_PLATAFORMA +
      consulta({ q, clientId: cliente, role: rol === 'VARIAS' ? '' : rol, severalSites: rol === 'VARIAS', state: estado, limit: pagina.limit, offset: pagina.offset }),
  )
  const { datos: clientes, releer: releerClientes } = useLectura<{ clients: Cliente[] }>(RUTA_CLIENTES)
  const [creando, setCreando] = useState<'cuenta' | 'cliente' | null>(null)
  const [editando, setEditando] = useState<CuentaDeLaPlataforma | null>(null)
  const [conContrasena, setConContrasena] = useState(false)

  const elegirCliente = (id: string) => router.replace(SECCION_CUENTAS + consulta({ cliente: id }), { scroll: false })
  const limpiar = () => {
    setBusqueda('')
    setRol('')
    setEstado('')
    elegirCliente('')
  }

  let contenido
  if (error && !datos) contenido = <Falla icono={Users} titulo="No se pudieron cargar los usuarios" error={error} alReintentar={() => void releer()} />
  else if (!datos) contenido = <TablaSkeleton columnas={COLUMNAS} filas={6} />
  else if (!datos.users.length)
    contenido = (
      <div className="p-5">
        <EmptyState
          icon={Users}
          title="Ninguna cuenta coincide"
          description="Prueba con otro nombre o quita los filtros."
          action={
            <Button variant="secondary" onClick={limpiar}>
              Quitar los filtros
            </Button>
          }
        />
      </div>
    )
  else
    contenido = (
      <>
        <div className="hidden xl:block">
          <Tabla columnas={COLUMNAS}>
            {datos.users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-900">{u.fullName}</span>
                  <span className="block text-xs text-slate-500">{u.username}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {ROL_DE_LA_CUENTA[u.role]}
                  {sedesDeLaCuenta(u) ? <span className="block text-xs font-medium text-brand-700">{sedesDeLaCuenta(u)}</span> : null}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {u.client?.name ?? u.site.name}
                  <span className="block text-xs text-slate-500">{(u.role === 'OWNER' ? ['Toda la institución'] : [u.client && u.client.name !== u.site.name ? u.site.name : null, lugar(u.site)]).filter(Boolean).join(' · ')}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{ultimoIngreso(u.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  <Badge tone={u.isActive ? 'green' : 'slate'}>{u.isActive ? 'Encendida' : 'Apagada'}</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="secondary" onClick={() => setEditando(u)} aria-label={`Editar la cuenta de ${u.fullName}`}>
                    Editar
                  </Button>
                </td>
              </tr>
            ))}
          </Tabla>
        </div>
        <ul className="divide-y divide-slate-100 xl:hidden">
          {datos.users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-slate-900">
                  {u.fullName}
                  {u.isActive ? null : <Badge tone="slate">Apagada</Badge>}
                </p>
                <p className="mt-0.5 text-[13px] leading-5 text-slate-500">
                  {u.username} · {ROL_DE_LA_CUENTA[u.role]}
                  {sedesDeLaCuenta(u) ? `, ${sedesDeLaCuenta(u)?.toLowerCase()}` : ''}
                </p>
                <p className="text-[13px] leading-5 text-slate-500">
                  {u.client?.name ?? u.site.name} · Último ingreso: {ultimoIngreso(u.lastLoginAt).toLowerCase()}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditando(u)} aria-label={`Editar la cuenta de ${u.fullName}`}>
                Editar
              </Button>
            </li>
          ))}
        </ul>
        <Paginacion {...pagina.barra(datos.total)} />
      </>
    )

  const cuentas = datos?.counts
  const guardada = () => {
    setCreando(null)
    setEditando(null)
    void releer()
  }
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <TarjetaIndicador icono={Users} etiqueta="Credenciales creadas" valor={cuentas?.total ?? '—'} detalle="Todas las cuentas" tono={TONOS_INDICADOR.pizarra} />
        <TarjetaIndicador icono={UserCheck} etiqueta="Cuentas encendidas" valor={cuentas?.active ?? '—'} detalle="Las que pueden entrar" tono={TONOS_INDICADOR.acento} />
        <TarjetaIndicador icono={SignIn} etiqueta="Usuarios activos" valor={cuentas?.recent ?? '—'} detalle="Entraron en los últimos 30 días" tono={TONOS_INDICADOR.verde} />
      </div>

      <Card padded={false}>
        <CardHeader className="px-5">
          <div className="min-w-0">
            <CardTitle>Usuarios{datos ? ` (${datos.total})` : ''}</CardTitle>
            <CardDescription>Aquí creas las credenciales y cambias las que se olvidan</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setConContrasena(true)}>
              <Key size={17} aria-hidden="true" />
              Mi contraseña
            </Button>
            <Button onClick={() => setCreando('cuenta')} disabled={!clientes}>
              <UserPlus size={17} aria-hidden="true" />
              Nueva cuenta
            </Button>
          </div>
        </CardHeader>
        <div className="grid gap-3 border-b border-slate-200 px-5 py-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
          <EntradaDeBusqueda value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, usuario o sede" aria-label="Buscar usuario" />
          <Seleccion value={cliente} aria-label="Cliente" onChange={(e) => elegirCliente(e.target.value)}>
            <option value="">Todos los clientes</option>
            {clientes?.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Seleccion>
          <Seleccion value={rol} aria-label="Rol" onChange={(e) => setRol(e.target.value as FiltroDeRol)}>
            <option value="">Todos los roles</option>
            <option value="VARIAS">Administran varias sedes</option>
            {(Object.keys(ROL_DE_LA_CUENTA) as RolDeLaCuenta[]).map((r) => (
              <option key={r} value={r}>
                {ROL_DE_LA_CUENTA[r]}
              </option>
            ))}
          </Seleccion>
          <Seleccion value={estado} aria-label="Uso de la cuenta" onChange={(e) => setEstado(e.target.value as EstadoDeLaCuenta | '')}>
            <option value="">Todas las cuentas</option>
            {(Object.keys(ESTADOS) as EstadoDeLaCuenta[]).map((e) => (
              <option key={e} value={e}>
                {ESTADOS[e]}
              </option>
            ))}
          </Seleccion>
        </div>
        <CardContent padded={false}>{contenido}</CardContent>
      </Card>

      {creando === 'cuenta' && clientes ? (
        <CrearCuenta clientes={clientes.clients} onClose={() => setCreando(null)} onGuardada={guardada} alCrearCliente={() => setCreando('cliente')} />
      ) : null}
      {creando === 'cliente' ? (
        <ClienteNuevo
          onClose={() => setCreando(null)}
          onCreado={() => {
            void releer()
            void releerClientes()
          }}
        />
      ) : null}
      {editando ? <EditarCuenta cuenta={editando} sedes={clientes?.clients.find((c) => c.id === editando.client?.id)?.sites ?? []} onClose={() => setEditando(null)} onGuardada={guardada} /> : null}
      {conContrasena ? <CambiarMiContrasena onClose={() => setConContrasena(false)} /> : null}
    </div>
  )
}
