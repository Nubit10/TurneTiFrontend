import RoleShell from '@/components/layout/RoleShell'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import MisSedesClient from './MisSedesClient'

export const metadata = { title: 'Mis sedes' }

/** El dueño de la institucion ve como va cada sede y entra a cualquiera (SPEC-68). */
export default function Pagina() {
  return (
    <RoleShell rol="ADMINISTRADOR" seccion={SECCION_MIS_SEDES} title="Mis sedes" description="Cómo va cada sede hoy. Entra a cualquiera sin cerrar tu sesión.">
      <MisSedesClient />
    </RoleShell>
  )
}
