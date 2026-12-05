'use client'

/** Lo que se confirma antes de tocar un grupo: cambiar su PIN o desactivarlo. */
import ConfirmModal from '@/components/ui/ConfirmModal'
import { confirmacionDeCambiarPinDeGrupo, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import type { AccionesDelGrupo } from './useAccionesDelGrupo'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  grupo: GrupoDelPanel
  acciones: AccionesDelGrupo
  pinGeneral: PinGeneralDelPanel | null
}

export default function ConfirmacionesDeGrupo({ grupo, acciones, pinGeneral }: Props) {
  const { confirmando, setConfirmando, enviando, cambiarPin, cambiarActivo } = acciones
  const cambioDePin = confirmacionDeCambiarPinDeGrupo(grupo, pinGeneral)
  return (
    <>
      <ConfirmModal
        open={confirmando === 'pin'}
        onClose={() => setConfirmando(null)}
        onConfirm={() => void cambiarPin()}
        loading={enviando}
        title={cambioDePin.titulo}
        description={cambioDePin.descripcion}
        confirmLabel="Cambiar PIN"
      />
      <ConfirmModal
        open={confirmando === 'desactivar'}
        onClose={() => setConfirmando(null)}
        onConfirm={() => void cambiarActivo(false)}
        loading={enviando}
        title={`Desactivar ${grupo.nombre}`}
        description="Su PIN deja de servir para vincular televisores. Solo se puede desactivar un grupo sin televisores: si tiene, muevelos a otro grupo o desvinculalos primero."
        confirmLabel="Desactivar"
        danger
      />
    </>
  )
}
