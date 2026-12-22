import RoleShell from '@/components/layout/RoleShell'
import NegociosClient from './NegociosClient'

export const metadata = { title: 'Negocios' }

/** La unica pantalla del super administrador (SPEC-49). */
export default function Pagina() {
  return (
    <RoleShell
      rol="PLATAFORMA"
      seccion="/plataforma/negocios"
      title="Negocios"
      description="Las instituciones que usan el sistema. Cada una tiene sus propias cuentas, médicos y pacientes."
    >
      <NegociosClient />
    </RoleShell>
  )
}
