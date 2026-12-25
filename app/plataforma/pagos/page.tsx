import RoleShell from '@/components/layout/RoleShell'
import { SECCION_PAGOS } from '@/lib/permissions/rutas'
import PagosClient from './PagosClient'

export const metadata = { title: 'Pagos' }

export default function Pagina() {
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_PAGOS} title="Pagos" description="Lo que han pagado los clientes: a tiempo, anticipado o atrasado.">
      <PagosClient />
    </RoleShell>
  )
}
