import RoleShell from '@/components/layout/RoleShell'
import VentanillaClient from './VentanillaClient'

export const metadata = { title: 'Turnos por servicio' }

export default function VentanillaPage() {
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion="/operador/turnos-por-servicio"
      title="Turnos por servicio"
      description="Llama, repite y cierra los turnos de un servicio por orden de llegada."
    >
      <VentanillaClient />
    </RoleShell>
  )
}
