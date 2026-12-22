import RoleShell from '@/components/layout/RoleShell'
import TurnosEnCursoClient from './TurnosEnCursoClient'
import AvisoCierresSinRegistrar from './AvisoCierresSinRegistrar'

export const metadata = { title: 'Turnos en curso' }

export default function Pagina() {
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/turnos" title="Turnos en curso" description="Estado de la operación en vivo: quien esta siendo atendido en cada punto y cuantos esperan por servicio.">
      {/* Fuera del tablero: el aviso sale aunque el tablero siga cargando o falle (SPEC-20). */}
      <div className="space-y-6">
        <AvisoCierresSinRegistrar />
        <TurnosEnCursoClient />
      </div>
    </RoleShell>
  )
}
