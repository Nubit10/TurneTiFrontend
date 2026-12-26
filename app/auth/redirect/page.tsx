import { redirect } from 'next/navigation'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { destinoDeLaCuenta } from '@/lib/auth-routing'

export default async function AuthRedirectPage({ searchParams }: { searchParams: Promise<{ volverA?: string | string[] }> }) {
  const session = await sesionAlDia()
  const { volverA } = await searchParams
  redirect(destinoDeLaCuenta(session?.user, typeof volverA === 'string' ? volverA : null))
}
