import RoleShell from '@/components/layout/RoleShell'
import EntregarTurnoClient from './EntregarTurnoClient'

export const metadata = { title: 'Entregar turno' }

export default function EntregarTurnoPage() {
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion="/operador/entregar-turno"
      title="Entregar turno"
      description="Entrega un turno sin cita para caja, facturación y demás ventanillas, y lo imprime."
    >
      <EntregarTurnoClient />
    </RoleShell>
  )
}
