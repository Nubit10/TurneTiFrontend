import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import MiPlanClient from './MiPlanClient'

export const metadata = { title: 'Mi plan' }

/**
 * El administrador y el dueño ven que plan tiene su institucion y lo que incluye (SPEC-72).
 * No es una seccion del menu: se abre desde el plan que sale arriba, bajo el
 * nombre de la institucion. Es la unica pantalla del dueño (SPEC-79).
 */
export default async function Pagina() {
  const esDueno = (await sesionAlDia())?.user?.rol === 'DUENO'
  return (
    <RoleShell rol={esDueno ? 'DUENO' : 'ADMINISTRADOR'} title="Mi plan" description="El plan de tu institución, lo que incluye y hasta cuándo está pagado.">
      <MiPlanClient conSoporte={!esDueno} />
    </RoleShell>
  )
}
