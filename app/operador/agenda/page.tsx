import RoleShell from '@/components/layout/RoleShell'
import AgendaCitasClient from '@/components/citas/AgendaCitasClient'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { ACCION_CAMBIAR_PROFESIONAL, puedeCambiarConsultorioHabitual, puedeHacerAccion, puedeVerSeccion } from '@/lib/permissions/rutas'

export const metadata = { title: 'Agenda de citas' }

export default async function AgendaPage() {
  // Solo decide si se ofrece el boton; el servidor vuelve a exigir la llave.
  const session = await sesionAlDia()
  const puedeCambiarProfesional = session?.user ? puedeHacerAccion(session.user, ACCION_CAMBIAR_PROFESIONAL) : false
  const puedeCambiarHabitual = session?.user ? puedeCambiarConsultorioHabitual(session.user) : false
  const usuario = session?.user
  const veProfesionales = Boolean(usuario && puedeVerSeccion(usuario.rol, usuario.secciones, '/admin/profesionales'))
  // La purga es solo del rol ADMIN (SPEC-15); el Backend vuelve a exigirlo.
  const puedePurgar = session?.user?.rol === 'ADMINISTRADOR'
  return (
    <RoleShell
      rol="ADMISIONISTA"
      seccion="/operador/agenda"
      title="Agenda de citas"
      description="Registra al paciente y asígnale un profesional. La cita se convierte en turno cuando el paciente llega."
    >
      <AgendaCitasClient
        puedeCambiarProfesional={puedeCambiarProfesional}
        puedeCambiarConsultorioHabitual={puedeCambiarHabitual}
        puedePurgar={puedePurgar}
        veProfesionales={veProfesionales}
      />
    </RoleShell>
  )
}
