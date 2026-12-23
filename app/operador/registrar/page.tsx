import RoleShell from '@/components/layout/RoleShell'
import { SECCION_REGISTRAR_PERSONA } from '@/lib/permissions/rutas'
import RegistrarClient from './RegistrarClient'

export const metadata = { title: 'Admisión' }

export default function RegistrarPage() {
  return (
    <RoleShell
      rol="PORTERO"
      seccion={SECCION_REGISTRAR_PERSONA}
      title="Admisión"
      description="Registra con nombre y apellido a quien llega sin cita y elige a qué sala va."
    >
      <RegistrarClient />
    </RoleShell>
  )
}
