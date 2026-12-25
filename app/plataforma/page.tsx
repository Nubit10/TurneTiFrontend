import RoleShell from '@/components/layout/RoleShell'
import { SECCION_RESUMEN } from '@/lib/permissions/rutas'
import ResumenClient from './ResumenClient'

export const metadata = { title: 'Resumen' }

/** La entrada del super administrador, el dueño de Turnetix (SPEC-67). */
export default function Pagina() {
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_RESUMEN} title="Resumen" description="Cómo va Turnetix hoy: ingresos, clientes por atender, usuarios y soporte.">
      <ResumenClient />
    </RoleShell>
  )
}
