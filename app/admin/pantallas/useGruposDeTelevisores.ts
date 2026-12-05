'use client'

/**
 * Los datos de la seccion de grupos de televisores: los grupos con su PIN, el
 * grupo de cada televisor, el aviso de medicos que no salen en ningun televisor
 * de grupo y el catalogo (servicios, programas y especialidades) para resumir y editar la
 * cobertura.
 *
 * Igual que la lista de televisores: se pide al abrir y tras cada accion,
 * nunca sola. Si falla, solo la seccion de grupos lo dice; el PIN general y la
 * lista de televisores siguen como antes.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import type { AvisoDelPanel, GruposParaElPanel } from '@/lib/contratos/grupos-de-televisores'
import type { CatalogoDelPanel } from '@/lib/pantallas/grupos/panel'
import type { Especialidad } from '@/lib/especialidades/repository'
import type { Programa } from '@/lib/programas/repository'
import type { Servicio } from '@/lib/turnos/types'

export type GrupoDelPanel = GruposParaElPanel['grupos'][number]

export interface DatosDeGrupos extends GruposParaElPanel {
  aviso: AvisoDelPanel
  catalogo: CatalogoDelPanel
}

export type EstadoDeGrupos = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; datos: DatosDeGrupos }

async function leerGrupos(): Promise<DatosDeGrupos> {
  const [grupos, aviso, { servicios }, { programas }, { especialidades }] = await Promise.all([
    pedir<GruposParaElPanel>('/api/pantallas/grupos'),
    pedir<AvisoDelPanel>('/api/pantallas/grupos/aviso'),
    pedir<{ servicios: Servicio[] }>('/api/turnos/servicios?todos=1'),
    pedir<{ programas: Programa[] }>('/api/turnos/programas'),
    pedir<{ especialidades: Especialidad[] }>('/api/turnos/especialidades'),
  ])
  return { ...grupos, aviso, catalogo: { servicios, programas, especialidades } }
}

export function useGruposDeTelevisores() {
  const [estado, setEstado] = useState<EstadoDeGrupos>({ tipo: 'cargando' })

  const recargar = useCallback(async () => {
    try {
      setEstado({ tipo: 'listo', datos: await leerGrupos() })
    } catch {
      setEstado({ tipo: 'error' })
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  return { estado, recargar }
}
