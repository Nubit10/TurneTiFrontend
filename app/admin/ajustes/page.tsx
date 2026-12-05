import { z } from 'zod'
import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import AjustesClient from './AjustesClient'

export const metadata = { title: 'Ajustes' }

/**
 * `?abrir=pantallas&pestana=...` abre la ventana de pantallas al entrar: es a
 * donde llevan las direcciones viejas `/admin/pantalla` y `/admin/pantallas`
 * (ver `destinoEnAjustes`). Un valor que no se reconoce no abre nada.
 */
const consultaSchema = z.object({
  abrir: z.literal('pantallas').optional().catch(undefined),
  pestana: z.enum(['sala', 'televisores']).optional().catch(undefined),
})

type PaginaProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function Pagina({ searchParams }: PaginaProps) {
  const consulta = consultaSchema.parse(await searchParams)
  const esDemostracion = (await auth())?.user?.demostracion === true
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/ajustes"
      title="Ajustes"
      description="La configuracion general: cartelera, sonido, horarios de atencion y las pantallas de la sala de espera."
    >
      <AjustesClient
        pantallasAbiertas={consulta.abrir === 'pantallas'}
        pestanaDePantallas={consulta.pestana ?? 'sala'}
        esDemostracion={esDemostracion}
      />
    </RoleShell>
  )
}
