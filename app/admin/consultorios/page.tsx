import RoleShell from '@/components/layout/RoleShell'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import ConsultoriosClient from './ConsultoriosClient'

export const metadata = { title: 'Consultorios' }

export default async function Pagina() {
  // El horario de cada pestaña sale de la misma configuracion que la agenda.
  // Si no se puede leer, las pestañas salen sin horario: no es motivo para
  // dejar sin pantalla al administrador.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/consultorios" title="Consultorios" description="Dónde se atiende y a qué servicio pertenece cada consultorio.">
      <ConsultoriosClient jornadas={jornadas} />
    </RoleShell>
  )
}
