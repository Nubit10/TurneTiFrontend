'use client'

/**
 * Las conexiones del negocio contra `/api/integrations` (SPEC-37). Los
 * secretos que devuelven crear y rotar se entregan a quien llama y no se
 * guardan aqui.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedir, mensajeDeError } from '@/lib/api/cliente'
import {
  RUTA_DE_INTEGRACIONES,
  type CuerpoDeIntegracion,
  type Entrega,
  type EstadoDeEntrega,
  type Integracion,
  type IntegracionCreada,
  type ResultadoDePrueba,
} from '@/lib/contratos/integraciones'

const json = (cuerpo: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

const ruta = (id: string, resto = '') => `${RUTA_DE_INTEGRACIONES}/${encodeURIComponent(id)}${resto}`

export function useIntegraciones() {
  const [conexiones, setConexiones] = useState<Integracion[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      const { integrations } = await pedir<{ integrations: Integracion[] }>(RUTA_DE_INTEGRACIONES)
      setConexiones(integrations ?? [])
      setError(null)
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo completar.')
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  /** Pone la conexion que devolvio el Backend en su lugar (o al final, si es nueva). */
  const poner = useCallback((integracion: Integracion) => {
    setConexiones((actuales) => {
      const lista = actuales ?? []
      return lista.some((c) => c.id === integracion.id) ? lista.map((c) => (c.id === integracion.id ? integracion : c)) : [...lista, integracion]
    })
  }, [])

  const crear = useCallback(
    async (cuerpo: CuerpoDeIntegracion) => {
      const creada = await pedir<IntegracionCreada>(RUTA_DE_INTEGRACIONES, { method: 'POST', ...json(cuerpo) })
      poner(creada.integration)
      return creada
    },
    [poner],
  )

  const cambiar = useCallback(
    async (id: string, cuerpo: CuerpoDeIntegracion) => {
      const { integration } = await pedir<{ integration: Integracion }>(ruta(id), { method: 'PATCH', ...json(cuerpo) })
      poner(integration)
      return integration
    },
    [poner],
  )

  const rotarLlave = useCallback(
    async (id: string) => {
      const r = await pedir<{ integration: Integracion; apiKey: string }>(ruta(id, '/rotate-key'), { method: 'POST' })
      poner(r.integration)
      return r
    },
    [poner],
  )

  const rotarSecreto = useCallback(
    async (id: string, which: 'inbound' | 'webhook') => {
      const r = await pedir<{ integration: Integracion; secret: string }>(ruta(id, '/rotate-secrets'), { method: 'POST', ...json({ which }) })
      poner(r.integration)
      return r
    },
    [poner],
  )

  const probar = useCallback(
    async (id: string) => {
      const r = await pedir<ResultadoDePrueba>(ruta(id, '/test'), { method: 'POST' })
      // Un exito reactiva un webhook apagado: se relee para ver el estado nuevo.
      void recargar()
      return r
    },
    [recargar],
  )

  const borrar = useCallback(async (id: string) => {
    await pedir<{ ok: true }>(ruta(id), { method: 'DELETE' })
    setConexiones((actuales) => (actuales ?? []).filter((c) => c.id !== id))
  }, [])

  return { conexiones, error, recargar, crear, cambiar, rotarLlave, rotarSecreto, probar, borrar }
}

export const ENTREGAS_POR_PAGINA = 50

export function pedirEntregas(id: string, estado: EstadoDeEntrega | null, offset: number) {
  const consulta = new URLSearchParams({ limit: String(ENTREGAS_POR_PAGINA), offset: String(offset) })
  if (estado) consulta.set('status', estado)
  return pedir<{ items: Entrega[]; total: number }>(`${ruta(id, '/deliveries')}?${consulta.toString()}`)
}

export function reintentarEntrega(id: string, entregaId: string) {
  return pedir<unknown>(ruta(id, `/deliveries/${encodeURIComponent(entregaId)}/retry`), { method: 'POST' })
}
