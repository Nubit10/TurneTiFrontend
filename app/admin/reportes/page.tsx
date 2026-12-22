import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import ReportesClient from './ReportesClient'

export const metadata = { title: 'Reportes' }

export default async function Pagina() {
  const negocio = (await auth())?.user?.negocio ?? ''
  return (
    <RoleShell
      rol="ADMINISTRADOR" seccion="/admin/reportes"
      title="Reportes"
      description="Elige un periodo, revisa el resumen y descarga el reporte en PDF para el hospital."
    >
      <ReportesClient negocio={negocio} />
    </RoleShell>
  )
}
