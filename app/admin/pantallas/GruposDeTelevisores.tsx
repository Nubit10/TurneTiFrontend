'use client'

/**
 * Los grupos de televisores: cada grupo tiene su PIN y muestra solo los
 * servicios, programas y especialidades elegidos. Un televisor sin grupo sigue
 * mostrando todo. El PIN general puede pasar a un grupo (ver `BotonPinGeneral`).
 */
import { useState } from 'react'
import { Plus, WarningCircle } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import type { AvisoDelPanel } from '@/lib/contratos/grupos-de-televisores'
import type { CatalogoDelPanel, PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import EditorDeGrupo from './EditorDeGrupo'
import FilaDeGrupo from './FilaDeGrupo'
import type { EstadoDeGrupos, GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  estado: EstadoDeGrupos
  recargar: () => Promise<void>
  /** El PIN general del panel: para ofrecer pasarlo a un grupo y avisar si un grupo lo tiene. */
  pinGeneral: PinGeneralDelPanel | null
  /** Tras pasar el PIN general: recargar el PIN general y los grupos. */
  alCederPin: () => Promise<void>
}

/** `undefined`: editor cerrado; `null`: grupo nuevo. */
type Edicion = GrupoDelPanel | null | undefined

export default function GruposDeTelevisores(props: Props) {
  const { estado, recargar } = props
  const [edicion, setEdicion] = useState<Edicion>(undefined)
  const listo = estado.tipo === 'listo' ? estado.datos : null

  return (
    <Card padded={false}>
      <CardHeader>
        <CardTitle>Grupos de televisores</CardTitle>
        <Button size="sm" onClick={() => setEdicion(null)} disabled={!listo}>
          <Plus size={16} weight="bold" />
          Nuevo grupo
        </Button>
      </CardHeader>
      <CardContent padded={false}>
        <p className="px-4 py-3 text-sm leading-6 text-slate-600">
          Cada grupo tiene su propio PIN y sus televisores muestran solo los servicios, programas y especialidades elegidos. Los
          televisores sin grupo muestran todo. Puedes pasar el PIN general a un grupo: los televisores nuevos que lo usen entran a ese
          grupo y los ya vinculados no cambian.
        </p>
        {listo ? <AvisoDeMedicosFuera aviso={listo.aviso} catalogo={listo.catalogo} /> : null}
        <ContenidoDeGrupos {...props} onEditar={setEdicion} />
      </CardContent>
      {listo && edicion !== undefined ? (
        <EditorDeGrupo grupo={edicion} catalogo={listo.catalogo} onClose={() => setEdicion(undefined)} alGuardar={recargar} />
      ) : null}
    </Card>
  )
}

function ContenidoDeGrupos({ estado, recargar, onEditar, pinGeneral, alCederPin }: Props & { onEditar: (grupo: GrupoDelPanel) => void }) {
  const [reintentando, setReintentando] = useState(false)

  if (estado.tipo === 'cargando') {
    return <p role="status" className="px-4 py-6 text-sm text-slate-500">Cargando los grupos...</p>
  }
  if (estado.tipo === 'error') {
    const reintentar = async () => {
      setReintentando(true)
      await recargar()
      setReintentando(false)
    }
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-2 px-4 py-6">
        <span className="text-sm text-slate-600">No se pudieron cargar los grupos. El PIN general y los televisores siguen funcionando.</span>
        <Button size="sm" variant="secondary" loading={reintentando} onClick={() => void reintentar()}>
          Reintentar
        </Button>
      </div>
    )
  }
  if (estado.datos.grupos.length === 0) {
    return <p className="px-4 py-6 text-sm text-slate-500">Aun no hay grupos. Sin grupos, todos los televisores muestran todo.</p>
  }
  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100">
      {estado.datos.grupos.map((grupo) => (
        <FilaDeGrupo
          key={grupo.id}
          grupo={grupo}
          catalogo={estado.datos.catalogo}
          onEditar={() => onEditar(grupo)}
          alCambiar={recargar}
          pinGeneral={pinGeneral}
          alCederPin={alCederPin}
        />
      ))}
    </ul>
  )
}

function AvisoDeMedicosFuera({ aviso, catalogo }: { aviso: AvisoDelPanel; catalogo: CatalogoDelPanel }) {
  if (!aviso.aplica || aviso.medicos.length === 0) return null
  const servicioDe = new Map(catalogo.servicios.map((s) => [s.id, s.nombre]))

  return (
    <div role="alert" className="mx-4 mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="flex items-center gap-2 font-semibold">
        <WarningCircle size={18} weight="bold" aria-hidden="true" />
        Estos medicos no salen en ningun televisor de grupo
      </p>
      <p className="mt-1">Sus pacientes solo los ven en los televisores sin grupo. Agregalos a la cobertura de algun grupo si deben salir.</p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5">
        {aviso.medicos.map((medico) => (
          <li key={medico.id}>
            {medico.nombre}
            {servicioDe.has(medico.servicioId) ? ` (${servicioDe.get(medico.servicioId)})` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
