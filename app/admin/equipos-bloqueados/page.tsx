import RoleShell from '@/components/layout/RoleShell'
import EquiposBloqueadosClient from './EquiposBloqueadosClient'
import { pestanaSchema } from './pestanas'

export const metadata = { title: 'Equipos bloqueados' }

type PaginaProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function EquiposBloqueadosPage({ searchParams }: PaginaProps) {
  const pestanaInicial = pestanaSchema.parse((await searchParams).pestana)
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/equipos-bloqueados"
      title="Equipos bloqueados"
      description="Los equipos que se bloquearon por escribir mal el PIN de médico 4 veces seguidas, y su historial."
    >
      <EquiposBloqueadosClient pestanaInicial={pestanaInicial} />
    </RoleShell>
  )
}
