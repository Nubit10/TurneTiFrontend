'use client'

/**
 * Lo que se hace sobre un grupo desde su fila: cambiar el PIN, activarlo o
 * desactivarlo, y cual confirmacion esta abierta. Aparte de la fila para que
 * sus piezas (cabecera, PIN, confirmaciones) sean solo de pintar.
 */
import { useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDelGrupo, rutaDelPinDelGrupo } from '@/lib/contratos/grupos-de-televisores'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

export type ConfirmacionDelGrupo = 'pin' | 'desactivar' | null

interface Titulos {
  exito: string
  fallo: string
}

interface Recargas {
  alCambiar: () => Promise<void>
  /** Cambiar el PIN puede dejar sin uso el PIN general cedido: se recarga tambien el PIN general. */
  alCambiarPin: () => Promise<void>
}

export function useAccionesDelGrupo(grupo: GrupoDelPanel, { alCambiar, alCambiarPin }: Recargas) {
  const [verPin, setVerPin] = useState(false)
  const [confirmando, setConfirmando] = useState<ConfirmacionDelGrupo>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(accion: () => Promise<unknown>, titulos: Titulos, recargar = alCambiar) {
    setEnviando(true)
    try {
      await accion()
      toast.info(titulos.exito, grupo.nombre)
      setConfirmando(null)
      await recargar()
    } catch (error) {
      toast.error(titulos.fallo, mensajeDeError(error))
    } finally {
      setEnviando(false)
    }
  }

  const cambiarPin = () =>
    enviar(
      async () => {
        await pedir(rutaDelPinDelGrupo(grupo.id), { method: 'POST' })
        setVerPin(true)
      },
      { exito: 'PIN del grupo cambiado', fallo: 'No se pudo cambiar el PIN del grupo' },
      alCambiarPin,
    )

  const cambiarActivo = (activo: boolean) =>
    enviar(() => pedir(rutaDelGrupo(grupo.id), { method: 'PATCH', body: JSON.stringify({ isActive: activo }) }), {
      exito: activo ? 'Grupo activado' : 'Grupo desactivado',
      fallo: activo ? 'No se pudo activar el grupo' : 'No se pudo desactivar el grupo',
    })

  return { verPin, setVerPin, confirmando, setConfirmando, enviando, cambiarPin, cambiarActivo }
}

export type AccionesDelGrupo = ReturnType<typeof useAccionesDelGrupo>
