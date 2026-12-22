import RoleShell from '@/components/layout/RoleShell'
import VentanillaClient from './VentanillaClient'

export const metadata = { title: 'Turnos por servicio' }

export default function VentanillaPage() {
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion="/operador/ventanilla"
      title="Turnos por servicio"
      description="Llama, repite y cierra los turnos de la fila de tu ventanilla."
    >
      <VentanillaClient />
    </RoleShell>
  )
}
