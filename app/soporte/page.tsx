import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import SoporteDelPersonalClient from './SoporteDelPersonalClient'

export const metadata = { title: 'Soporte técnico' }

/** Tickets con el equipo de Turnetix (SPEC-66): la ven todas las cuentas de una institucion. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ desde?: string | string[] }> }) {
  const { desde } = await searchParams
  const sesion = await sesionAlDia()
  return (
    <RoleShell rol="ADMINISTRADOR" paraTodaLaInstitucion deTodasLasSedes={desde === 'inicio'} title="Soporte técnico" description="Pide ayuda al equipo de Turnetix y sigue la conversación.">
      <SoporteDelPersonalClient veTodaLaInstitucion={sesion?.user?.rol === 'ADMINISTRADOR'} />
    </RoleShell>
  )
}
