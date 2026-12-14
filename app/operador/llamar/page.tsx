import RoleShell from '@/components/layout/RoleShell'
import { SECCION_ADMISIONES } from '@/lib/permissions/rutas'
import LlamarClient from './LlamarClient'

export const metadata = { title: 'Admisiones' }

export default function LlamarPage() {
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion={SECCION_ADMISIONES}
      title="Admisiones"
      description="Llama desde tu puesto a las personas que llegan sin cita."
    >
      <LlamarClient />
    </RoleShell>
  )
}
