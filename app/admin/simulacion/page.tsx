import RoleShell from '@/components/layout/RoleShell'
import { SECCION_SIMULACION } from '@/lib/permissions/rutas'
import SimulacionClient from './SimulacionClient'

export const metadata = { title: 'Simulación' }

/** Solo el usuario de prueba (SPEC-62): `RoleShell` saca a los demas, aunque escriban la direccion. */
export default function Pagina() {
  return (
    <RoleShell rol="ADMINISTRADOR" seccion={SECCION_SIMULACION} title="Simulación" description="Mira y oye la pantalla de la sala con llamados de prueba.">
      <SimulacionClient />
    </RoleShell>
  )
}
