'use client'

/** El PIN del grupo, oculto hasta pedirlo (como el PIN general), y cambiarlo o usar el general. */
import { ArrowsClockwise, Eye, EyeSlash } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { pinGeneralParaCeder, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import BotonPinGeneral from './BotonPinGeneral'
import { NumeroDePin } from './compartido'
import type { AccionesDelGrupo } from './useAccionesDelGrupo'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  grupo: GrupoDelPanel
  acciones: AccionesDelGrupo
  /** El PIN general del panel, o null si no hay. */
  pinGeneral: PinGeneralDelPanel | null
  alCederPin: () => Promise<void>
}

export default function PinDeGrupo({ grupo, acciones, pinGeneral, alCederPin }: Props) {
  const { verPin, setVerPin, enviando, confirmando, setConfirmando } = acciones
  const paraCeder = pinGeneralParaCeder(pinGeneral)
  return (
    <div className="flex flex-wrap items-center gap-4">
      <NumeroDePin texto={verPin ? (grupo.pin ?? 'ilegible') : '•••'} />
      <button
        type="button"
        onClick={() => setVerPin((actual) => !actual)}
        className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
        aria-label={verPin ? `Ocultar el PIN de ${grupo.nombre}` : `Ver el PIN de ${grupo.nombre}`}
      >
        {verPin ? <EyeSlash size={20} /> : <Eye size={20} />}
      </button>
      <Button variant="secondary" loading={enviando && confirmando === 'pin'} disabled={enviando} onClick={() => setConfirmando('pin')}>
        <ArrowsClockwise size={16} weight="bold" />
        Cambiar PIN
      </Button>
      {paraCeder && grupo.activo ? <BotonPinGeneral grupo={grupo} pin={paraCeder} deshabilitado={enviando} alCeder={alCederPin} /> : null}
    </div>
  )
}
