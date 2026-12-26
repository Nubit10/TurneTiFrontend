import RoleShell from '@/components/layout/RoleShell'
import { SECCION_VENTANILLAS } from '@/lib/permissions/rutas'
import VentanillasClient from './VentanillasClient'

export const metadata = { title: 'Ventanillas' }

export default function Pagina() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion={SECCION_VENTANILLAS}
      title="Ventanillas"
      description="Desde dónde llama cada admisionista: las salas, sus ventanillas y quién atiende cada una."
    >
      <VentanillasClient />
    </RoleShell>
  )
}
