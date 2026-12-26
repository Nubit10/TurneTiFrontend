import { Suspense } from 'react'
import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import AjustesClient from './AjustesClient'

export const metadata = { title: 'Ajustes' }

/**
 * La seccion abierta va en la direccion (`?seccion=…&parte=…`) y la lee
 * `AjustesClient` (SPEC-27). Las direcciones viejas `?abrir=pantallas&pestana=…`
 * (de `/admin/pantalla` y `/admin/pantallas`) siguen abriendo la sala.
 */
export default async function Pagina() {
  const usuario = (await sesionAlDia())?.user
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/ajustes"
      title="Ajustes"
      description="La configuración general: sala de espera, sonido, televisores, horarios de atención y el sistema."
    >
      <Suspense>
        <AjustesClient esDemostracion={usuario?.demostracion === true} negocio={usuario?.negocio ?? 'Tu negocio'} codigoDelNegocio={process.env.TURNOS_CODIGO_DEL_NEGOCIO?.trim() ?? ''} />
      </Suspense>
    </RoleShell>
  )
}
