import RoleShell from '@/components/layout/RoleShell'
import { configuracionDeLaPeticion } from '@/lib/backend/configuracion'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'
import ProfesionalesClient from './ProfesionalesClient'

export const metadata = { title: 'Profesionales' }

export default async function Pagina() {
  // El horario de cada pestaña sale de la misma configuracion que la agenda.
  // Si no se puede leer, las pestañas salen sin horario: no es motivo para
  // dejar sin pantalla al administrador.
  const jornadas = rangosDeLasJornadas(await configuracionDeLaPeticion())
  return (
    <RoleShell
      rol="ADMINISTRADOR" seccion="/admin/profesionales"
      title="Profesionales"
      // La de antes describia "Enlaces de consultorio", que es otra pantalla:
      // esta no genera ningun enlace, muestra quien atiende cada dia.
      description="Quien atiende el dia que elijas, con su jornada, su horario y su consultorio. Los doctores entran solos con la carga del reporte; aqui se corrige su ficha."
    >
      <ProfesionalesClient jornadas={jornadas} />
    </RoleShell>
  )
}
