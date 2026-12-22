'use client'

/**
 * El conector que trae la agenda del sistema del negocio (SPEC-42) contra
 * `/api/integration-connector`. Relee cada 3 s mientras sincroniza y cuando
 * llega `connector.changed` por el canal del personal.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedir, mensajeDeError } from '@/lib/api/cliente'
import { useRecargaEnVivo } from '@/lib/hooks'
import { toast } from '@/components/ui/toast'
import {
  RUTA_DE_ENLACES_DE_MEDICOS,
  RUTA_DEL_CONECTOR,
  type Conector,
  type CuerpoDelConector,
  type ResultadoDeLaPruebaDelConector,
} from '@/lib/contratos/conector-de-agenda'

const MS_RELECTURA_MIENTRAS_CORRE = 3000

const json = (cuerpo: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

export function useConectorDeAgenda() {
  /** `undefined` mientras carga; `null` = el negocio no tiene conector. */
  const [conector, setConector] = useState<Conector | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      const r = await pedir<{ connector: Conector | null }>(RUTA_DEL_CONECTOR)
      setConector(r.connector ?? null)
      setError(null)
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo completar.')
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const corriendo = conector?.state.running === true
  useEffect(() => {
    if (!corriendo) return
    const id = setInterval(() => void recargar(), MS_RELECTURA_MIENTRAS_CORRE)
    return () => clearInterval(id)
  }, [corriendo, recargar])

  useRecargaEnVivo(() => void recargar(), {
    interesa: (evento) => evento.tipo === 'conector.cambiado',
    alEvento: (evento) => {
      if (evento.tipo !== 'conector.cambiado') return
      if (evento.status === 'ok') toast.success('La agenda volvió a llegar', 'El conector funciona otra vez.')
      else if (evento.status === 'stopped') toast.error('Se detuvo la agenda', evento.message ?? 'La respuesta borraría más de la mitad de las citas del día: no se cambió nada.')
      else toast.error(`La agenda no llega (${evento.failures} fallos seguidos)`, evento.message ?? undefined)
    },
  })

  const guardar = useCallback(async (cuerpo: CuerpoDelConector) => {
    const r = await pedir<{ connector: Conector }>(RUTA_DEL_CONECTOR, { method: 'PUT', ...json(cuerpo) })
    setConector(r.connector)
    return r.connector
  }, [])

  const probar = useCallback(
    (cuerpo: CuerpoDelConector) => pedir<ResultadoDeLaPruebaDelConector>(`${RUTA_DEL_CONECTOR}/test`, { method: 'POST', ...json(cuerpo) }),
    [],
  )

  const sincronizar = useCallback(async () => {
    const r = await pedir<{ connector: Conector }>(`${RUTA_DEL_CONECTOR}/sync`, { method: 'POST' })
    setConector(r.connector)
    return r.connector
  }, [])

  const borrar = useCallback(async () => {
    await pedir<unknown>(RUTA_DEL_CONECTOR, { method: 'DELETE' })
    setConector(null)
  }, [])

  /** SPEC-46: enlaza (o con `null` desenlaza) un médico de Salud Plus con uno de DigiTurno. */
  const enlazar = useCallback(async (externalUserId: string, professionalId: string | null) => {
    const r = await pedir<{ connector: Conector }>(RUTA_DE_ENLACES_DE_MEDICOS, { method: 'PUT', ...json({ externalUserId, professionalId }) })
    setConector(r.connector)
    return r.connector
  }, [])

  return { conector, error, recargar, guardar, probar, sincronizar, borrar, enlazar }
}
