import RoleShell from '@/components/layout/RoleShell'
import { SECCION_PLANES } from '@/lib/permissions/rutas'
import PlanesClient from './PlanesClient'

export const metadata = { title: 'Planes' }

/** Los planes y sus precios: solo aqui, nunca en la pagina publica (SPEC-67). */
export default function Pagina() {
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_PLANES} title="Planes" description="Lo que cobras: los planes, los descuentos y las sedes. Solo lo ves tú.">
      <PlanesClient />
    </RoleShell>
  )
}
