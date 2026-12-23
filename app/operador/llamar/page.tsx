import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { SECCION_ADMISIONES } from '@/lib/permissions/rutas'
import LlamarClient from './LlamarClient'

export const metadata = { title: 'Admisiones' }

export default async function LlamarPage() {
  const sesion = await auth()
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion={SECCION_ADMISIONES}
      title="Admisiones"
      description="Llama desde tu ventanilla a quien llega sin cita y envíalo a su consultorio."
    >
      <LlamarClient ingreso={sesion?.ingreso ?? 0} />
    </RoleShell>
  )
}
