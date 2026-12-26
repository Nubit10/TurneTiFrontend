import { redirect } from 'next/navigation'
import RoleShell from '@/components/layout/RoleShell'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { codigoDeLaDireccion, RUTA_VINCULAR_EN_EL_PANEL } from '@/lib/pantallas/vinculacion'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import VincularDesdeElQr from './VincularDesdeElQr'

export const metadata = { title: 'Vincular televisor' }
export const dynamic = 'force-dynamic'

/**
 * A donde lleva el QR del televisor (SPEC-40): `/televisores/vincular?codigo=482193`.
 *
 * Sin sesion, al login y de vuelta aqui con el codigo (`volverA`). Con
 * sesion, el codigo ya puesto: solo se elige sala + nombre, o un televisor
 * que ya existe para «Cambiar aparato». Es del administrador, como Ajustes.
 *
 * Quien administra varias sedes elige primero en cual esta el televisor: solo
 * se abre con la sede escrita en la direccion y siendo la de la sesion (SPEC-79).
 */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ codigo?: string | string[]; sede?: string | string[] }> }) {
  const { codigo: escrito, sede } = await searchParams
  const codigo = codigoDeLaDireccion(escrito)
  const usuario = (await sesionAlDia())?.user
  if (!usuario) {
    const aqui = codigo ? `${RUTA_VINCULAR_EN_EL_PANEL}?codigo=${codigo}` : RUTA_VINCULAR_EN_EL_PANEL
    redirect(`/auth/login?volverA=${encodeURIComponent(aqui)}`)
  }
  if (usuario.llevaVariasSedes && sede !== usuario.negocioId) redirect(`${SECCION_MIS_SEDES}?vincular=${codigo ?? ''}`)
  return (
    <RoleShell rol="ADMINISTRADOR" seccion="/admin/ajustes" title="Vincular televisor" description="Conecta el televisor con el código que muestra.">
      <VincularDesdeElQr codigoInicial={codigo ?? ''} />
    </RoleShell>
  )
}
