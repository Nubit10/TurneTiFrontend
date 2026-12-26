import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import ReportesClient from './ReportesClient'

export const metadata = { title: 'Reportes' }

export default async function Pagina() {
  const negocio = (await sesionAlDia())?.user?.negocio ?? ''
  return (
    <RoleShell
      rol="ADMINISTRADOR" seccion="/admin/reportes"
      title="Reportes"
      description="Elige un periodo, revisa el resumen y descarga el reporte en PDF."
    >
      <ReportesClient negocio={negocio} />
    </RoleShell>
  )
}
