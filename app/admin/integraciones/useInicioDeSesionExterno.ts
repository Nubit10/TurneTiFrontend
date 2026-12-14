'use client'

/**
 * El inicio de sesión con el sistema del negocio (SPEC-44) contra
 * `/api/identity-provider`. Uno por negocio.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedir, mensajeDeError } from '@/lib/api/cliente'
import {
  RUTA_DEL_PROVEEDOR_DE_INGRESO,
  type CuerpoDelProveedor,
  type ProveedorDeIngreso,
  type ResultadoDeLaPruebaDeIngreso,
} from '@/lib/contratos/inicio-de-sesion-externo'
import { proveedorDeLaRespuesta } from '@/lib/integraciones/inicio-de-sesion'

const json = (cuerpo: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

/** Solo lee: para Usuarios y Mi cuenta (el nombre del sistema y si hay uno). */
export function useProveedorDeIngreso() {
  /** `undefined` mientras carga; `null` = sin configurar; `false` = no se pudo leer (p. ej. 403). */
  const [proveedor, setProveedor] = useState<ProveedorDeIngreso | null | false | undefined>(undefined)
  useEffect(() => {
    let vivo = true
    pedir<unknown>(RUTA_DEL_PROVEEDOR_DE_INGRESO)
      .then((r) => vivo && setProveedor(proveedorDeLaRespuesta(r)))
      .catch(() => vivo && setProveedor(false))
    return () => {
      vivo = false
    }
  }, [])
  return proveedor
}

export function useInicioDeSesionExterno() {
  /** `undefined` mientras carga; `null` = el negocio no lo tiene configurado. */
  const [proveedor, setProveedor] = useState<ProveedorDeIngreso | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      setProveedor(proveedorDeLaRespuesta(await pedir<unknown>(RUTA_DEL_PROVEEDOR_DE_INGRESO)))
      setError(null)
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo completar.')
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const guardar = useCallback(async (cuerpo: CuerpoDelProveedor) => {
    const leido = proveedorDeLaRespuesta(await pedir<unknown>(RUTA_DEL_PROVEEDOR_DE_INGRESO, { method: 'PUT', ...json(cuerpo) }))
    if (!leido) throw new Error('El servidor guardó, pero su respuesta no se entiende. Recarga la página.')
    setProveedor(leido)
    return leido
  }, [])

  const probar = useCallback(
    (username: string, password: string) =>
      pedir<ResultadoDeLaPruebaDeIngreso>(`${RUTA_DEL_PROVEEDOR_DE_INGRESO}/test`, { method: 'POST', ...json({ username, password }) }),
    [],
  )

  return { proveedor, error, recargar, guardar, probar }
}
