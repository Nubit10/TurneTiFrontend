import RoleShell from '@/components/layout/RoleShell'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import ModulosDeAdmisionesClient from './ModulosDeAdmisionesClient'

export const metadata = { title: 'Admisiones' }

export default function Pagina() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion={SECCION_MODULOS_DE_ADMISIONES}
      title="Admisiones"
      description="Los módulos donde se atiende a quien llega sin cita: sus ventanillas y quién atiende cada una."
    >
      <ModulosDeAdmisionesClient />
    </RoleShell>
  )
}
