'use client'

/** El nombre del grupo, su estado, cuantos televisores tiene, activarlo y editarlo. */
import { PencilSimple } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Interruptor } from '@/components/admin/Campos'
import { cuantosTelevisores } from '@/lib/pantallas/grupos/panel'
import type { AccionesDelGrupo } from './useAccionesDelGrupo'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  grupo: GrupoDelPanel
  acciones: AccionesDelGrupo
  onEditar: () => void
}

export default function CabeceraDeGrupo({ grupo, acciones, onEditar }: Props) {
  const { enviando, cambiarActivo, setConfirmando } = acciones
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 basis-40 font-semibold text-slate-900">{grupo.nombre}</p>
      <Badge tone={grupo.activo ? 'green' : 'slate'}>{grupo.activo ? 'Activo' : 'Desactivado'}</Badge>
      <span className="text-xs font-medium text-slate-500">{cuantosTelevisores(grupo.televisores)}</span>
      <Interruptor
        activo={grupo.activo}
        disabled={enviando}
        onChange={(activo) => (activo ? cambiarActivo(true) : setConfirmando('desactivar'))}
        etiqueta={`${grupo.activo ? 'Desactivar' : 'Activar'} el grupo ${grupo.nombre}`}
      />
      <Button size="sm" variant="secondary" onClick={onEditar} disabled={enviando} aria-label={`Editar el grupo ${grupo.nombre}`}>
        <PencilSimple size={16} weight="bold" />
        Editar
      </Button>
    </div>
  )
}
