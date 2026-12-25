import RoleShell from '@/components/layout/RoleShell'
import { SECCION_CUENTAS } from '@/lib/permissions/rutas'
import CuentasClient from './CuentasClient'

export const metadata = { title: 'Usuarios' }

export default function Pagina() {
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_CUENTAS} title="Usuarios" description="Las cuentas de todos los clientes: quién entra, quién no y con qué rol.">
      <CuentasClient />
    </RoleShell>
  )
}
