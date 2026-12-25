import RoleShell from '@/components/layout/RoleShell'
import MiPlanClient from './MiPlanClient'

export const metadata = { title: 'Mi plan' }

/**
 * El administrador ve que plan tiene su institucion y lo que incluye (SPEC-72).
 * No es una seccion del menu: se abre desde el plan que sale arriba, bajo el
 * nombre de la institucion.
 */
export default function Pagina() {
  return (
    <RoleShell rol="ADMINISTRADOR" title="Mi plan" description="El plan de tu institución, lo que incluye y hasta cuándo está pagado.">
      <MiPlanClient />
    </RoleShell>
  )
}
