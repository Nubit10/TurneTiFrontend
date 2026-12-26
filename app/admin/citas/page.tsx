import RoleShell from '@/components/layout/RoleShell'
import AgendaCitasClient from '@/components/citas/AgendaCitasClient'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { ACCION_CAMBIAR_PROFESIONAL, puedeCambiarConsultorioHabitual, puedeHacerAccion, puedeVerSeccion } from '@/lib/permissions/rutas'

export const metadata = { title: 'Citas' }

export default async function CitasPage() {
  // Solo decide si se ofrece el boton; el servidor vuelve a exigir la llave.
  const session = await sesionAlDia()
  const puedeCambiarProfesional = session?.user ? puedeHacerAccion(session.user, ACCION_CAMBIAR_PROFESIONAL) : false
  const puedeCambiarHabitual = session?.user ? puedeCambiarConsultorioHabitual(session.user) : false
  // La purga es solo del rol ADMIN (SPEC-15); el Backend vuelve a exigirlo.
  const usuario = session?.user
  const veProfesionales = Boolean(usuario && puedeVerSeccion(usuario.rol, usuario.secciones, '/admin/profesionales'))
  const puedePurgar = session?.user?.rol === 'ADMINISTRADOR'
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/citas"
      title="Citas"
      description="Quién tiene cita, con qué médico y a qué hora. Aquí se agendan las citas y se registra la llegada de cada paciente."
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
