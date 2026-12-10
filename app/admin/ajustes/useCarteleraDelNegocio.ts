'use client'

/**
 * Ajustes > Cartelera contra el Backend (`GET/PUT /api/settings/board`,
 * SPEC-22): columnas, abreviaturas y fondo. El PUT manda TODO junto con la
 * `version` vista. 409: otro administrador guardo antes; se avisa con su
 * mensaje, se recarga y quien guardaba repite su cambio. 400: el mensaje del
 * Backend tal cual (lo lanza `pedir`).
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_AJUSTES_DE_LA_CARTELERA, type AjustesDeCarteleraDelBackend } from '@/lib/contratos/cartelera'
import {
  ajustesDeCarteleraDesdeElBackend,
  cuerpoDeAjustesDeCartelera,
  type AjustesDeCartelera,
} from '@/lib/cartelera/backend'

/** `conflicto`: otro guardo antes; ya se aviso y se recargo. Otros errores se lanzan. */
export type ResultadoDeGuardarCartelera = AjustesDeCartelera | 'conflicto'

export function useCarteleraDelNegocio() {
  const [cartelera, setCartelera] = useState<AjustesDeCartelera | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    const leidos = ajustesDeCarteleraDesdeElBackend(await pedir<AjustesDeCarteleraDelBackend>(RUTA_AJUSTES_DE_LA_CARTELERA))
    setCartelera(leidos)
    setError(null)
    return leidos
  }, [])

  useEffect(() => {
    recargar().catch((fallo) => setError(mensajeDeError(fallo) ?? 'No se pudo leer la cartelera.'))
  }, [recargar])

  const guardar = useCallback(
    async (cambios: Partial<Omit<AjustesDeCartelera, 'version'>>): Promise<ResultadoDeGuardarCartelera> => {
      if (!cartelera) throw new Error('Vuelve a cargar Ajustes antes de guardar la cartelera.')
      try {
        const guardados = ajustesDeCarteleraDesdeElBackend(
          await pedir<AjustesDeCarteleraDelBackend>(RUTA_AJUSTES_DE_LA_CARTELERA, {
            method: 'PUT',
            body: JSON.stringify(cuerpoDeAjustesDeCartelera({ ...cartelera, ...cambios })),
          }),
        )
        setCartelera(guardados)
        return guardados
      } catch (fallo) {
        if (!(fallo instanceof ErrorApi && fallo.status === 409)) throw fallo
        toast.error('Alguien más cambió la cartelera', mensajeDeError(fallo))
        await recargar().catch(() => {})
        return 'conflicto'
      }
    },
    [cartelera, recargar],
  )

  return { cartelera, error, guardar, recargar }
}
