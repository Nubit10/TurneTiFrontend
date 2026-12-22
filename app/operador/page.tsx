import RoleShell from '@/components/layout/RoleShell'
import OperadorClient from './OperadorClient'

export const metadata = { title: 'Llamado de turnos' }

export default function OperadorPage() {
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion="/operador"
      title="Llamado de turnos"
      description="Selecciona el servicio y el módulo desde el que atiendes, llama el siguiente turno y registra el resultado de la atención."
    >
      <OperadorClient />
    </RoleShell>
  )
}
