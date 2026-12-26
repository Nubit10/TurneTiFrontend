import RoleShell from '@/components/layout/RoleShell'
import TurnosEnCursoClient from './TurnosEnCursoClient'
import AvisoCierresSinRegistrar from './AvisoCierresSinRegistrar'
import PrimerosPasos from './PrimerosPasos'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'

export const metadata = { title: 'Turnos en curso' }

export default async function Pagina() {
  // Los pasos llevan a pantallas que solo son del administrador.
  const session = await sesionAlDia()
  const esAdministrador = session?.user?.rol === 'ADMINISTRADOR'
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/turnos" title="Turnos en curso" description="Estado de la operación en vivo: quién está siendo atendido en cada punto y cuántos esperan por servicio.">
      {/* Fuera del tablero: el aviso sale aunque el tablero siga cargando o falle (SPEC-20). */}
      <div className="space-y-6">
        <AvisoCierresSinRegistrar />
        {esAdministrador ? <PrimerosPasos /> : null}
        <TurnosEnCursoClient />
      </div>
    </RoleShell>
  )
}
