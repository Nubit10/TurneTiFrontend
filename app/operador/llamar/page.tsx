import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { SECCION_ADMISIONES } from '@/lib/permissions/rutas'
import LlamarClient from './LlamarClient'

export const metadata = { title: 'Atención' }

export default async function LlamarPage() {
  const sesion = await sesionAlDia()
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion={SECCION_ADMISIONES}
      title="Atención"
      description="Llama desde tu ventanilla a quien llega sin cita y envíalo a su consultorio."
    >
      <LlamarClient ingreso={sesion?.ingreso ?? 0} />
    </RoleShell>
  )
}
