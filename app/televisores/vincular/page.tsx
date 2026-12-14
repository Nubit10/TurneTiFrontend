import { redirect } from 'next/navigation'
import RoleShell from '@/components/layout/RoleShell'
import { auth } from '@/lib/auth'
import { codigoDeLaDireccion, RUTA_VINCULAR_EN_EL_PANEL } from '@/lib/pantallas/vinculacion'
import VincularDesdeElQr from './VincularDesdeElQr'

export const metadata = { title: 'Vincular televisor' }
export const dynamic = 'force-dynamic'

/**
 * A donde lleva el QR del televisor (SPEC-40): `/televisores/vincular?codigo=482193`.
 *
 * Sin sesion, al login y de vuelta aqui con el codigo (`volverA`). Con
 * sesion, el codigo ya puesto: solo se elige sala + nombre, o un televisor
 * que ya existe para «Cambiar aparato». Es del administrador, como Ajustes.
 */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const codigo = codigoDeLaDireccion((await searchParams).codigo)
  if (!(await auth())?.user) {
    const aqui = codigo ? `${RUTA_VINCULAR_EN_EL_PANEL}?codigo=${codigo}` : RUTA_VINCULAR_EN_EL_PANEL
    redirect(`/auth/login?volverA=${encodeURIComponent(aqui)}`)
  }
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/ajustes" title="Vincular televisor" description="Conecta el televisor con el código que muestra.">
      <VincularDesdeElQr codigoInicial={codigo ?? ''} />
    </RoleShell>
  )
}
