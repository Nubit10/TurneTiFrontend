import { redirect } from 'next/navigation'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { rutaInicialPorRol } from '@/lib/auth-routing'

export default async function AuthRedirectPage() {
  const session = await sesionAlDia()
  redirect(rutaInicialPorRol(session?.user?.rol, session?.user?.secciones))
}
