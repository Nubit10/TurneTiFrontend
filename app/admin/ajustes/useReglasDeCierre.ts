'use client'

/**
 * Lo que pide y guarda la ventana "Cierre automatico de turnos" de Ajustes,
 * contra el Backend (`GET/PUT /api/settings/close-rules`, solo la seccion
 * `settings`). La validacion de verdad la hace el Backend; su mensaje se
 * muestra tal cual.
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { ReglasDeCierre } from '@/lib/turnos/cierre-fin-de-jornada'
import {
  URL_REGLAS_DE_CIERRE,
  reglasDesdeElBackend,
  reglasParaElBackend,
  type ReglasDeCierreDelBackend,
} from '@/lib/ajustes-del-negocio/backend'

/** Lo que muestra la ventana. `faltaMigrar` era del monolito: el Backend siempre guarda. */
type LecturaDeReglasDeCierre = { reglas: ReglasDeCierre; faltaMigrar: boolean }

export function useReglasDeCierre(abierta: boolean) {
  const [lectura, setLectura] = useState<LecturaDeReglasDeCierre | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setFallo(null)
    try {
      const reglas = reglasDesdeElBackend(await pedir<ReglasDeCierreDelBackend>(URL_REGLAS_DE_CIERRE))
      setLectura({ reglas, faltaMigrar: false })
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
      const guardadas = await pedir<ReglasDeCierreDelBackend>(URL_REGLAS_DE_CIERRE, {
        method: 'PUT',
        body: JSON.stringify(reglasParaElBackend(reglas)),
      })
      setLectura({ reglas: reglasDesdeElBackend(guardadas), faltaMigrar: false })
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
