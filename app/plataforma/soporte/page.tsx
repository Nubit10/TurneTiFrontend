import { redirect } from 'next/navigation'
import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { SECCION_SOPORTE } from '@/lib/permissions/rutas'
import BandejaDeSoporte from './BandejaDeSoporte'

export const metadata = { title: 'Soporte' }

/** La bandeja del super administrador (SPEC-66). Sin sesion, al login y de vuelta: aqui trae el aviso del celular. */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ ticket?: string | string[] }> }) {
  if (!(await auth())?.user) {
    const { ticket } = await searchParams
    const aqui = typeof ticket === 'string' ? `${SECCION_SOPORTE}?ticket=${encodeURIComponent(ticket)}` : SECCION_SOPORTE
    redirect(`/auth/login?volverA=${encodeURIComponent(aqui)}`)
  }
  return (
    <RoleShell rol="PLATAFORMA" seccion={SECCION_SOPORTE} title="Soporte" description="Los tickets de todas las instituciones.">
      <BandejaDeSoporte />
    </RoleShell>
  )
}
