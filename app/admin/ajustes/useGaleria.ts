'use client'

/**
 * La galeria del negocio (SPEC-30): `GET /api/media`, subir con avance
 * (`POST /api/media`, `file`) y borrar (`DELETE /api/media/:id`). Los errores
 * se lanzan con el `message` del Backend tal cual.
 */
import { useCallback, useEffect, useState } from 'react'
import { mensajeDeError, pedir, subirConProgreso } from '@/lib/api/cliente'
import { RUTA_GALERIA, rutaDelMedio } from '@/lib/contratos/galeria'
import { elementoDesde, galeriaDesde, type ElementoDeGaleria, type Galeria } from '@/lib/galeria/backend'

export function useGaleria() {
  const [galeria, setGaleria] = useState<Galeria | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      setGaleria(galeriaDesde(await pedir<unknown>(RUTA_GALERIA)))
      setError(null)
    } catch (fallo) {
      setError(mensajeDeError(fallo) ?? 'No se pudo leer la galería. Intenta de nuevo.')
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const subir = useCallback(async (archivo: File, alAvanzar: (fraccion: number) => void): Promise<ElementoDeGaleria> => {
    const formulario = new FormData()
    formulario.append('file', archivo)
    const nuevo = elementoDesde(await subirConProgreso<unknown>(RUTA_GALERIA, formulario, { alAvanzar }))
    if (!nuevo) {
      // Subio, pero la respuesta no se entiende: se relee la lista.
      await recargar()
      throw new Error('El archivo se subió, pero no se pudo leer la respuesta. Revisa la galería.')
    }
    setGaleria((actual) => (actual ? { ...actual, elementos: [nuevo, ...actual.elementos.filter((e) => e.id !== nuevo.id)] } : actual))
    return nuevo
  }, [recargar])

  const borrar = useCallback(async (id: string) => {
    await pedir(rutaDelMedio(id), { method: 'DELETE' })
    setGaleria((actual) => (actual ? { ...actual, elementos: actual.elementos.filter((e) => e.id !== id) } : actual))
  }, [])

  return { galeria, error, recargar, subir, borrar }
}
