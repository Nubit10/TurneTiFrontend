import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import SoporteDelPersonalClient from './SoporteDelPersonalClient'

export const metadata = { title: 'Soporte técnico' }

/** Tickets con el equipo de Turnetix (SPEC-66): la ven todas las cuentas de una institucion. */
export default async function Pagina() {
  const sesion = await auth()
  return (
    <RoleShell rol="ADMINISTRADOR" paraTodaLaInstitucion title="Soporte técnico" description="Pide ayuda al equipo de Turnetix y sigue la conversación.">
      <SoporteDelPersonalClient veTodaLaInstitucion={sesion?.user?.rol === 'ADMINISTRADOR'} />
    </RoleShell>
  )
}
