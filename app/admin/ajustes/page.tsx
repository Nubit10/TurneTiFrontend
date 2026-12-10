import { Suspense } from 'react'
import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import AjustesClient from './AjustesClient'

export const metadata = { title: 'Ajustes' }

/**
 * La seccion abierta va en la direccion (`?seccion=…&parte=…`) y la lee
 * `AjustesClient` (SPEC-27). Las direcciones viejas `?abrir=pantallas&pestana=…`
 * (de `/admin/pantalla` y `/admin/pantallas`) siguen abriendo la sala.
 */
export default async function Pagina() {
  const esDemostracion = (await auth())?.user?.demostracion === true
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/ajustes"
      title="Ajustes"
      description="La configuracion general: sala de espera, sonido, televisores, horarios de atencion y el sistema."
    >
      <Suspense>
        <AjustesClient esDemostracion={esDemostracion} codigoDelNegocio={process.env.TURNOS_CODIGO_DEL_NEGOCIO?.trim() ?? ''} />
      </Suspense>
    </RoleShell>
  )
}
