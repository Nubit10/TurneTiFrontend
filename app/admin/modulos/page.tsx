import RoleShell from '@/components/layout/RoleShell'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import ModulosClient from './ModulosClient'

export const metadata = { title: 'Consultorios' }

export default async function Pagina() {
  // El horario de cada pestaña sale de la misma configuracion que la agenda.
  // Si no se puede leer, las pestañas salen sin horario: no es motivo para
  // dejar sin pantalla al administrador.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/modulos" title="Consultorios" description="Consultorios y ventanillas donde se atiende, y a que servicio pertenece cada uno.">
      <ModulosClient jornadas={jornadas} />
    </RoleShell>
  )
}
