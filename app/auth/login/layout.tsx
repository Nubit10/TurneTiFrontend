import { redirect } from 'next/navigation'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { rutaInicialPorRol } from '@/lib/auth-routing'
import { ErrorDelBackend, pedirAlBackend } from '@/lib/backend/servidor'
import { RUTA_RENOVAR_BACKEND } from '@/lib/contratos/autenticacion'

/**
 * Si el Backend ya no acepta la sesion (le cambiaron la contrasena o le
 * apagaron la cuenta), la cookie sigue viva: mandarlo a su pantalla la haria
 * recibir 401 y volver aqui, sin salir nunca (SPEC-53).
 */
async function rechazadaPorElBackend(): Promise<boolean> {
  try {
    await pedirAlBackend<unknown>(RUTA_RENOVAR_BACKEND)
    return false
  } catch (error) {
    return error instanceof ErrorDelBackend && error.status === 401
  }
}

export default async function LoginLayout({ children }: { children: React.ReactNode }) {
  const session = await sesionAlDia()
  const destino = rutaInicialPorRol(session?.user?.rol, session?.user?.secciones, session?.user?.llevaVariasSedes)

  if (destino !== '/auth/login' && !(await rechazadaPorElBackend())) {
    redirect(destino)
  }

  return children
}
