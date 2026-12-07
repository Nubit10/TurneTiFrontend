'use client'

/**
 * Los ajustes del negocio contra el Backend (`GET/PUT /api/settings`), para
 * Ajustes y para la pantalla "Pantalla" del operador (solo volumen).
 *
 * Cada PUT lleva la `version` del ultimo GET/PUT y adopta la nueva. Si otro
 * administrador guardo entretanto (409), se muestra su mensaje y se recarga:
 * quien guardaba vuelve a abrir la ventana con lo que hay ahora.
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import {
  URL_AJUSTES,
  ajustesDesdeElBackend,
  cuerpoDeAjustes,
  type AjustesDelBackend,
  type AjustesDelNegocio,
} from '@/lib/ajustes-del-negocio/backend'
import type { ConfiguracionSistema } from '@/lib/turnos/types'

/** `conflicto`: otro guardo antes; ya se aviso y se recargo. Otros errores se lanzan. */
export type ResultadoDeGuardar = AjustesDelNegocio | 'conflicto'

export function useAjustesDelNegocio() {
  const [ajustes, setAjustes] = useState<AjustesDelNegocio | null>(null)

  const recargar = useCallback(async () => {
    setAjustes(ajustesDesdeElBackend(await pedir<AjustesDelBackend>(URL_AJUSTES)))
  }, [])

  useEffect(() => {
    recargar().catch((error) => toast.error('No se pudo cargar la configuracion', mensajeDeError(error)))
  }, [recargar])

  const guardar = useCallback(
    async (cambios: Partial<ConfiguracionSistema>): Promise<ResultadoDeGuardar> => {
      if (!ajustes) throw new Error('Vuelve a cargar la pantalla de configuración antes de guardar.')
      try {
        const guardados = ajustesDesdeElBackend(
          await pedir<AjustesDelBackend>(URL_AJUSTES, { method: 'PUT', body: JSON.stringify(cuerpoDeAjustes(cambios, ajustes.version)) }),
        )
        setAjustes(guardados)
        return guardados
      } catch (error) {
        if (!(error instanceof ErrorApi && error.status === 409)) throw error
        toast.error('Alguien más cambió la configuración', mensajeDeError(error))
        await recargar().catch(() => {})
        return 'conflicto'
      }
    },
    [ajustes, recargar],
  )

  return { ajustes, adoptar: setAjustes, guardar }
}
