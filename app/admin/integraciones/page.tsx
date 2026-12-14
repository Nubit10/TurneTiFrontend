import { Suspense } from 'react'
import RoleShell from '@/components/layout/RoleShell'
import IntegracionesClient from './IntegracionesClient'

export const metadata = { title: 'Integraciones' }

/** Las conexiones con el sistema del negocio (SPEC-37). Solo el administrador. */
export default function Pagina() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/integraciones"
      title="Integraciones"
      description="Conecta DigiTurno con el sistema de tu negocio: llaves, permisos y webhooks."
    >
      <Suspense>
        <IntegracionesClient />
      </Suspense>
    </RoleShell>
  )
}
