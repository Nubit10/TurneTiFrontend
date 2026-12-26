import { redirect } from 'next/navigation'
import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { destinoEnAjustes } from '@/lib/permissions/rutas'
import PantallaConfigClient from './PantallaConfigClient'

export const metadata = { title: 'Pantalla' }

/**
 * Quien entra a Ajustes configura la pantalla en la ventana "Pantallas y salas
 * de espera" de Ajustes, y esta direccion lo lleva alli. Se mantiene para el
 * operador al que se le dio esta seccion sin Ajustes (volumen del llamado):
 * redirigirlo a Ajustes lo dejaria sin la pantalla que si tiene permitida.
 */
export default async function Pagina() {
  const usuario = (await sesionAlDia())?.user
  const destino = usuario ? destinoEnAjustes(usuario, '/admin/pantalla') : null
  if (destino) redirect(destino)
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/pantalla"
      title="Pantalla"
      description="Abre la pantalla de la sala de espera y ajusta el volumen del llamado."
    >
      <PantallaConfigClient puedeCambiarFondo={false} />
    </RoleShell>
  )
}
