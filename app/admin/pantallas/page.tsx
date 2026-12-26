import { redirect } from 'next/navigation'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { destinoEnAjustes, primeraRutaPermitida } from '@/lib/permissions/rutas'

export const metadata = { title: 'Salas y televisores' }

/**
 * Los televisores se administran desde oct. 2026 en la ventana "Pantallas y
 * salas de espera" de Ajustes (pestana Salas y televisores). Esta direccion se queda
 * para que los marcadores y enlaces viejos no den 404: lleva alli. La seccion
 * es solo del administrador, que siempre entra a Ajustes; a cualquier otro se
 * le manda a su primera seccion, como hacia `RoleShell` antes.
 */
export default async function PantallasPage() {
  const usuario = (await sesionAlDia())?.user
  if (!usuario) redirect('/auth/login')
  redirect(destinoEnAjustes(usuario, '/admin/pantallas') ?? primeraRutaPermitida(usuario.rol, usuario.secciones))
}
