'use client'

import { useCallback, useEffect, useState } from 'react'
import { funcionesDelNegocioDesdeBackend, type FuncionDelNegocio } from '@/lib/admisiones/funciones'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_FUNCIONES_DE_VENTANILLA, rutaDeLaFuncion } from '@/lib/contratos/admisiones'

export interface CatalogoDeFunciones {
  /** null = cargando, o no se pudieron leer (`error`). */
  lista: FuncionDelNegocio[] | null
  error: string | null
  recargar: () => Promise<void>
  /** Crea la función y la devuelve; si no se puede, lanza el error de la API. */
  crear: (nombre: string) => Promise<FuncionDelNegocio>
  renombrar: (id: string, nombre: string) => Promise<void>
  eliminar: (id: string) => Promise<void>
}

/** Las funciones que creó el administrador (SPEC-75). */
export function useFunciones(): CatalogoDeFunciones {
  const [lista, setLista] = useState<FuncionDelNegocio[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      setLista(funcionesDelNegocioDesdeBackend(await pedir<unknown>(RUTA_FUNCIONES_DE_VENTANILLA)))
      setError(null)
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No hubo respuesta del servidor.')
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const crear = useCallback(
    async (nombre: string) => {
      const [creada] = funcionesDelNegocioDesdeBackend([await pedir<unknown>(RUTA_FUNCIONES_DE_VENTANILLA, { method: 'POST', body: JSON.stringify({ name: nombre.trim() }) })])
      if (!creada) throw new Error('El servidor respondió algo que no se entiende. Intenta de nuevo.')
      await recargar()
      return creada
    },
    [recargar],
  )

  const renombrar = useCallback(
    async (id: string, nombre: string) => {
      await pedir<unknown>(rutaDeLaFuncion(id), { method: 'PATCH', body: JSON.stringify({ name: nombre.trim() }) })
      await recargar()
    },
    [recargar],
  )

  const eliminar = useCallback(
    async (id: string) => {
      await pedir<unknown>(rutaDeLaFuncion(id), { method: 'DELETE' })
      await recargar()
    },
    [recargar],
  )

  return { lista, error, recargar, crear, renombrar, eliminar }
}
