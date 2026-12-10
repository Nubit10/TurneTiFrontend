import RoleShell from '@/components/layout/RoleShell'
import AgendaCitasClient from '@/components/citas/AgendaCitasClient'
import { auth } from '@/lib/auth'
import { ACCION_CAMBIAR_PROFESIONAL, puedeCambiarConsultorioHabitual, puedeHacerAccion } from '@/lib/permissions/rutas'

export const metadata = { title: 'Citas' }

export default async function CitasPage() {
  // Solo decide si se ofrece el boton; el servidor vuelve a exigir la llave.
  const session = await auth()
  const puedeCambiarProfesional = session?.user ? puedeHacerAccion(session.user, ACCION_CAMBIAR_PROFESIONAL) : false
  const puedeCambiarHabitual = session?.user ? puedeCambiarConsultorioHabitual(session.user) : false
  // La purga es solo del rol ADMIN (SPEC-15); el Backend vuelve a exigirlo.
  const puedePurgar = session?.user?.rol === 'ADMINISTRADOR'
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/citas"
      title="Citas"
      description="Quien tiene cita, con que doctor y a que hora. Aqui se crean las citas y se les asigna profesional; el turno se genera cuando el paciente llega."
    >
      <AgendaCitasClient
        puedeCambiarProfesional={puedeCambiarProfesional}
        puedeCambiarConsultorioHabitual={puedeCambiarHabitual}
        puedePurgar={puedePurgar}
      />
    </RoleShell>
  )
}
