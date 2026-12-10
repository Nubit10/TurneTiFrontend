'use client'

/**
 * Los datos de la seccion de grupos de televisores (SPEC-25): los grupos con su
 * PIN, el aviso de medicos que no salen en ningun televisor de grupo y el
 * catalogo (servicios, programas y especialidades) para resumir y editar la
 * cobertura. El grupo de cada televisor viene en la lista de televisores
 * (`groupId` de `GET /screens`).
 *
 * Igual que la lista de televisores: se pide al abrir y tras cada accion,
 * nunca sola. Si falla, solo la seccion de grupos lo dice; el PIN general y la
 * lista de televisores siguen como antes.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import { elementosDesdeBackend, serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { RUTA_ESPECIALIDADES, RUTA_PROGRAMAS, RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { RUTA_GRUPOS_DE_TELEVISORES, RUTA_MEDICOS_SIN_TELEVISOR } from '@/lib/contratos/grupos-de-televisores'
import { avisoDesdeElBackend, gruposDesdeElBackend, type AvisoDelPanel, type GrupoDelPanel } from '@/lib/pantallas/grupos-del-backend'
import type { CatalogoDelPanel } from '@/lib/pantallas/grupos/panel'

export type { GrupoDelPanel }

export interface DatosDeGrupos {
  grupos: GrupoDelPanel[]
  aviso: AvisoDelPanel
  catalogo: CatalogoDelPanel
}

export type EstadoDeGrupos = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; datos: DatosDeGrupos }

/** El aviso es un extra: si falla, los grupos se ven igual. */
const SIN_AVISO: AvisoDelPanel = { aplica: false, medicos: [] }

async function leerGrupos(): Promise<DatosDeGrupos> {
  const [grupos, aviso, servicios, programas, especialidades] = await Promise.all([
    pedir<unknown>(RUTA_GRUPOS_DE_TELEVISORES),
    pedir<unknown>(RUTA_MEDICOS_SIN_TELEVISOR).catch(() => null),
    pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
    pedir<unknown>(RUTA_PROGRAMAS),
    pedir<unknown>(RUTA_ESPECIALIDADES),
  ])
  return {
    grupos: gruposDesdeElBackend(grupos),
    aviso: aviso === null ? SIN_AVISO : avisoDesdeElBackend(aviso),
    catalogo: {
      servicios: serviciosDesdeBackend(servicios),
      programas: elementosDesdeBackend(programas),
      especialidades: elementosDesdeBackend(especialidades),
    },
  }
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
