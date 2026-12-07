import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { puedeEditarServicios } from '@/lib/catalogo-del-medico/backend'
import ServiciosClient from './ServiciosClient'

export const metadata = { title: 'Servicios' }

export default async function Pagina() {
  const session = await auth()
  // Crear, editar y borrar piden la seccion `services` del Backend; sin ella la
  // pantalla queda de solo lectura (SPEC-07).
  const puedeEditar = session?.user ? puedeEditarServicios({ rol: session.user.rol, secciones: session.user.secciones }) : false

  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/servicios" title="Servicios" description="Crea y edita los servicios de atencion, su prefijo de turno y si atienden por ventanilla o por cita.">
      <ServiciosClient puedeEditar={puedeEditar} />
    </RoleShell>
  )
}
