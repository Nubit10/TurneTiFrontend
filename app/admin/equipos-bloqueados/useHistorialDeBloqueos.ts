'use client'

/**
 * El historial de "Equipos bloqueados" (SPEC-20):
 * `GET /blocked-devices/history?hours=&limit=100`. Se relee al cambiar el
 * rango, cada 20 s y despues de desbloquear (`recargar`).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { MS_RELECTURA_BLOQUEOS } from '@/lib/hooks'
import { rutaDelHistorialDeBloqueos, type HistorialDeBloqueos } from '@/lib/contratos/seguridad'
import { historialDesdeBackend } from '@/lib/seguridad/equipos-bloqueados'
import { SIN_ACCESO } from '@/components/seguridad/useBloqueosActivos'

export function useHistorialDeBloqueos(horas: number) {
  const [historial, setHistorial] = useState<HistorialDeBloqueos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const horasRef = useRef(horas)

  const leer = useCallback(async () => {
    const pedidas = horasRef.current
    try {
      const leido = historialDesdeBackend(await pedir<unknown>(rutaDelHistorialDeBloqueos(pedidas)))
      if (pedidas !== horasRef.current) return
      setHistorial(leido)
      setError(null)
    } catch (falla) {
      if (pedidas !== horasRef.current) return
      setError(falla instanceof ErrorApi && falla.status === 403 ? SIN_ACCESO : (mensajeDeError(falla) ?? 'No se pudo leer el historial.'))
    }
  }, [])

  useEffect(() => {
    horasRef.current = horas
    void leer()
    const id = setInterval(() => void leer(), MS_RELECTURA_BLOQUEOS)
    return () => clearInterval(id)
  }, [horas, leer])

  return { historial, error, recargar: leer }
}
