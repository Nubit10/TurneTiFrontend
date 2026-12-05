'use client'

/**
 * Un grupo de televisores en la lista: su cabecera (nombre, estado,
 * televisores, activar, editar), que muestra, y su PIN. Cambiar el PIN, usar el
 * PIN general y desactivar piden confirmacion. Cada pieza vive en su archivo;
 * las acciones, en `useAccionesDelGrupo`.
 */
import { resumenDeCobertura, type CatalogoDelPanel, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import CabeceraDeGrupo from './CabeceraDeGrupo'
import ConfirmacionesDeGrupo from './ConfirmacionesDeGrupo'
import PinDeGrupo from './PinDeGrupo'
import { useAccionesDelGrupo } from './useAccionesDelGrupo'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  grupo: GrupoDelPanel
  catalogo: CatalogoDelPanel
  onEditar: () => void
  alCambiar: () => Promise<void>
  /** El PIN general del panel, o null si no hay. */
  pinGeneral: PinGeneralDelPanel | null
  alCederPin: () => Promise<void>
}

export default function FilaDeGrupo({ grupo, catalogo, onEditar, alCambiar, pinGeneral, alCederPin }: Props) {
  const acciones = useAccionesDelGrupo(grupo, { alCambiar, alCambiarPin: alCederPin })
  return (
    <li className="space-y-3 px-4 py-4">
      <CabeceraDeGrupo grupo={grupo} acciones={acciones} onEditar={onEditar} />
      <ul className="space-y-0.5 text-sm text-slate-600">
        {resumenDeCobertura(grupo.cobertura, catalogo).map((linea) => (
          <li key={linea}>{linea}</li>
        ))}
      </ul>
      <PinDeGrupo grupo={grupo} acciones={acciones} pinGeneral={pinGeneral} alCederPin={alCederPin} />
      <ConfirmacionesDeGrupo grupo={grupo} acciones={acciones} pinGeneral={pinGeneral} />
    </li>
  )
}
