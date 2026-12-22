import RoleShell from '@/components/layout/RoleShell'
import { SECCION_REGISTRAR_PERSONA } from '@/lib/permissions/rutas'
import RegistrarClient from './RegistrarClient'

export const metadata = { title: 'Registrar persona' }

export default function RegistrarPage() {
  return (
    <RoleShell
      rol="PORTERO"
      seccion={SECCION_REGISTRAR_PERSONA}
      title="Registrar persona"
      description="Registra con nombre y apellido a quien llega sin cita y mándalo a un módulo de admisiones."
    >
      <RegistrarClient />
    </RoleShell>
  )
}
