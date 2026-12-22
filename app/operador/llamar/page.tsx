import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { SECCION_ADMISIONES, puedeVerSeccion } from '@/lib/permissions/rutas'
import LlamarClient from './LlamarClient'

export const metadata = { title: 'Admisiones' }

export default async function LlamarPage() {
  const usuario = (await auth())?.user
  const veCitas = Boolean(usuario && puedeVerSeccion(usuario.rol, usuario.secciones, '/admin/citas', usuario.demostracion))
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion={SECCION_ADMISIONES}
      title="Admisiones"
      description="Llama desde tu ventanilla a quien llega sin cita y envíalo a su consultorio."
    >
      <LlamarClient veCitas={veCitas} />
    </RoleShell>
  )
}
