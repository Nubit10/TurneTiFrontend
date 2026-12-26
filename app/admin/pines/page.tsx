import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { ACCION_GESTIONAR_PINES, puedeHacerAccion } from '@/lib/permissions/rutas'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import PinesClient from './PinesClient'

export const metadata = { title: 'PIN de médicos' }

export default async function PinesPage() {
  // Solo decide que botones se ofrecen; el servidor vuelve a exigir la llave.
  const session = await sesionAlDia()
  const puedeGestionar = session?.user ? puedeHacerAccion(session.user, ACCION_GESTIONAR_PINES) : false
  // Si la configuracion no se puede leer, las pestañas salen sin horario.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/pines"
      title="PIN de médicos"
      description="El PIN con que cada médico entra a su consultorio. Lo genera el sistema, tú se lo entregas, y lo puedes cambiar o desactivar cuando quieras."
    >
      <PinesClient puedeGestionar={puedeGestionar} jornadas={jornadas} />
    </RoleShell>
  )
}
