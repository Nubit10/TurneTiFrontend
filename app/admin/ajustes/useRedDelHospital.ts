'use client'

/**
 * Lo que pide y cambia la ventana "Red del hospital" de Ajustes. La IP nunca
 * sale de aqui: el servidor registra la de la peticion, o una que el mismo
 * sugiere. Ver `app/api/seguridad/red-del-hospital`.
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { PanoramaDeRedes } from '@/lib/contratos/seguridad'

const URL_REDES = '/api/seguridad/red-del-hospital'

type Cuerpo = { nombre: string } | { registrarSugerida: string; nombre: string }

export function useRedDelHospital(abierta: boolean) {
  const [panorama, setPanorama] = useState<PanoramaDeRedes | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setPanorama(await pedir<PanoramaDeRedes>(URL_REDES))
    } catch (error) {
      toast.error('No se pudo cargar la red del hospital', mensajeDeError(error))
    }
  }, [])

  useEffect(() => {
    if (abierta) void cargar()
  }, [abierta, cargar])

  const enviar = useCallback(async (metodo: 'POST' | 'DELETE', cuerpo: Cuerpo | { ip: string }, exito: string) => {
    setOcupado(true)
    try {
      setPanorama(await pedir<PanoramaDeRedes>(URL_REDES, { method: metodo, body: JSON.stringify(cuerpo) }))
      toast.success(exito, 'Los próximos bloqueos de PIN ya lo tienen en cuenta.')
      return true
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
      return false
    } finally {
      setOcupado(false)
    }
  }, [])

  const registrar = (cuerpo: Cuerpo) => enviar('POST', cuerpo, 'Red del hospital registrada')
  const quitar = (ip: string) => enviar('DELETE', { ip }, 'Red quitada')

  return { panorama, ocupado, registrar, quitar }
}
