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
      description="Los navegadores de medico y los televisores que se bloquearon por escribir mal el PIN 4 veces seguidas, y los que se equivocaron sin llegar a bloquearse. Se desbloquean solos a los 5 minutos; aqui puedes desbloquearlos antes y ver de que equipo vinieron."
    >
      <EquiposBloqueadosClient pestanaInicial={pestanaInicial} />
    </RoleShell>
  )
}
