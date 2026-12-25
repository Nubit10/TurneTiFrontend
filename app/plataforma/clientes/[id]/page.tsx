import RoleShell from '@/components/layout/RoleShell'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import FichaDelCliente from './FichaDelCliente'

export const metadata = { title: 'Cliente' }

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_CLIENTES} title="Clientes" description="El plan, las sedes, los pagos y las cuentas de este cliente.">
      <FichaDelCliente id={id} />
    </RoleShell>
  )
}
