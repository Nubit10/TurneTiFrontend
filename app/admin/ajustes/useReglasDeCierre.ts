'use client'

/**
 * Lo que pide y guarda la ventana "Cierre automatico de turnos" de Ajustes.
 * La validacion de verdad la hace el servidor (`/api/turnos/reglas-de-cierre`).
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { ReglasDeCierre } from '@/lib/turnos/cierre-fin-de-jornada'
import type { LecturaDeReglasDeCierre } from '@/lib/turnos/reglas-de-cierre/repository'

const URL_REGLAS = '/api/turnos/reglas-de-cierre'

export function useReglasDeCierre(abierta: boolean) {
  const [lectura, setLectura] = useState<LecturaDeReglasDeCierre | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setFallo(null)
    try {
      setLectura(await pedir<LecturaDeReglasDeCierre>(URL_REGLAS))
    } catch (error) {
      setFallo(mensajeDeError(error) ?? 'Revisa la conexion e intenta de nuevo.')
    }
  }, [])

  useEffect(() => {
    if (abierta) void cargar()
  }, [abierta, cargar])

  const guardar = useCallback(async (reglas: ReglasDeCierre) => {
    setGuardando(true)
    try {
      const { reglas: guardadas } = await pedir<{ reglas: ReglasDeCierre }>(URL_REGLAS, { method: 'PUT', body: JSON.stringify(reglas) })
      setLectura({ reglas: guardadas, faltaMigrar: false })
      toast.success('Cierre automatico guardado', 'El proximo cierre ya usa estas horas.')
      return true
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
      return false
    } finally {
      setGuardando(false)
    }
  }, [])

  return { lectura, fallo, guardando, guardar, reintentar: cargar }
}
