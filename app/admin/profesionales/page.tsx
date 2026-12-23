import RoleShell from '@/components/layout/RoleShell'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import ProfesionalesClient from './ProfesionalesClient'

export const metadata = { title: 'Profesionales' }

export default async function Pagina({ searchParams }: { searchParams: Promise<{ ficha?: string | string[] }> }) {
  // `?ficha=<id>`: el enlace a la ficha de un medico (resultado de la carga, SPEC-58).
  const { ficha } = await searchParams
  // El horario de cada pestaña sale de la misma configuracion que la agenda.
  // Si no se puede leer, las pestañas salen sin horario: no es motivo para
  // dejar sin pantalla al administrador.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell
      rol="ADMINISTRADOR" seccion="/admin/profesionales"
      title="Profesionales"
      description="Quién atiende hoy, en qué jornada y en qué consultorio. Los profesionales entran solos al cargar la agenda; aquí se corrige su ficha."
    >
      <ProfesionalesClient jornadas={jornadas} fichaPedida={typeof ficha === 'string' ? ficha : null} />
    </RoleShell>
  )
}
