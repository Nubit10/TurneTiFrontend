import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { puedeEditarServicios } from '@/lib/catalogo-del-medico/backend'
import ServiciosClient from './ServiciosClient'

export const metadata = { title: 'Servicios' }

export default async function Pagina() {
  const session = await sesionAlDia()
  // Crear, editar y borrar piden la seccion `services` del Backend; sin ella la
  // pantalla queda de solo lectura (SPEC-07).
  const puedeEditar = session?.user ? puedeEditarServicios({ rol: session.user.rol, secciones: session.user.secciones }) : false

  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/servicios" title="Servicios" description="Los servicios que atiendes: con médico y cita, o por orden de llegada.">
      <ServiciosClient puedeEditar={puedeEditar} />
    </RoleShell>
  )
}
