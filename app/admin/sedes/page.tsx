import RoleShell from '@/components/layout/RoleShell'
import { codigoDeLaDireccion } from '@/lib/pantallas/vinculacion'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import InicioDeLasSedes from './InicioDeLasSedes'

export const metadata = { title: 'Inicio' }

/**
 * A donde llega quien administra varias sedes (SPEC-79): como va cada una y
 * cual abrir. Con `?vincular=` viene del QR de un televisor y elige en cual esta.
 */
export default async function Pagina({ searchParams }: { searchParams: Promise<{ vincular?: string | string[] }> }) {
  const { vincular } = await searchParams
  return (
    <RoleShell rol="ADMINISTRADOR" seccion={SECCION_MIS_SEDES} title="Inicio" description="Cómo va cada sede hoy. Abre cualquiera sin cerrar tu sesión.">
      <InicioDeLasSedes vinculando={vincular === undefined ? null : { codigo: codigoDeLaDireccion(vincular) }} />
    </RoleShell>
  )
}
