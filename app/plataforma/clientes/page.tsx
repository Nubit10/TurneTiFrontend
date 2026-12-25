import RoleShell from '@/components/layout/RoleShell'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import ClientesClient from './ClientesClient'

export const metadata = { title: 'Clientes' }

/** Las instituciones que usan Turnetix, con su plan y sus sedes (SPEC-67; antes, «Negocios»). */
export default function Pagina() {
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_CLIENTES} title="Clientes" description="Las instituciones que usan Turnetix: su plan, su vencimiento, sus sedes y sus cuentas.">
      <ClientesClient />
    </RoleShell>
  )
}
