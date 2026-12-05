import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { ACCION_GESTIONAR_PINES, puedeHacerAccion } from '@/lib/permissions/rutas'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import PinesClient from './PinesClient'

export const metadata = { title: 'PIN de médicos' }

export default async function PinesPage() {
  // Solo decide que botones se ofrecen; el servidor vuelve a exigir la llave.
  const session = await auth()
  const puedeGestionar = session?.user ? puedeHacerAccion(session.user, ACCION_GESTIONAR_PINES) : false
  // Si la configuracion no se puede leer, las pestañas salen sin horario.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/pines"
      title="PIN de médicos"
      description="El PIN de 6 digitos con que cada medico entra a su consultorio, sin enlaces. Lo sortea el sistema o lo escribes tu, lo entregas tu, y lo puedes cambiar o desactivar cuando quieras."
    >
      <PinesClient puedeGestionar={puedeGestionar} jornadas={jornadas} />
    </RoleShell>
  )
}
