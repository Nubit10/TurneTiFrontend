import RoleShell from '@/components/layout/RoleShell'
import HistorialClient from './HistorialClient'

export const metadata = { title: 'Historial de turnos' }

export default function HistorialPage() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/historial"
      title="Historial de turnos"
      description="Lo de días anteriores en un solo lugar: las citas con su llegada y su llamado, y lo que trabajo cada médico cada día. Solo consulta."
    >
      <HistorialClient />
    </RoleShell>
  )
}
