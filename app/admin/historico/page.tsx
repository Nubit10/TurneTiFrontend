import RoleShell from '@/components/layout/RoleShell'
import HistoricoTurnos from '@/components/admin/HistoricoTurnos'

export const metadata = { title: 'Histórico de turnos' }

export default function Pagina() {
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/historico" title="Histórico de turnos" description="Consulta de turnos generados y atendidos, con filtros por fecha, servicio, módulo y estado.">
      <HistoricoTurnos completo />
    </RoleShell>
  )
}
