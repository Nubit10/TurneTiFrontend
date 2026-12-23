import RoleShell from '@/components/layout/RoleShell'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import ModulosDeAdmisionesClient from './ModulosDeAdmisionesClient'

export const metadata = { title: 'Ventanillas' }

export default function Pagina() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion={SECCION_MODULOS_DE_ADMISIONES}
      title="Ventanillas"
      description="Desde dónde llama cada admisionista: las salas, sus ventanillas y quién atiende cada una."
    >
      <ModulosDeAdmisionesClient />
    </RoleShell>
  )
}
