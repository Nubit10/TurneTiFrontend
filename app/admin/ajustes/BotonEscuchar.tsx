'use client'

/**
 * "Escuchar": la frase de ejemplo de un ala o de un consultorio con la voz elegida, en este
 * navegador y antes de guardar. "Probar en los TV" sigue abajo, en la ventana.
 */
import { useState } from 'react'
import { SpeakerHigh } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import type { VozDelLlamado } from '@/lib/turnos/voz-del-llamado'
import { escucharLaVoz, type EjemploParaEscuchar, type VozEscuchada } from './escuchar-voz'

const AVISO_DE_LO_ESCUCHADO: Record<Exclude<VozEscuchada, 'servidor'>, [string, string]> = {
  equipo: ['Se oyó la voz de este equipo', 'La voz del servidor no está disponible: los TV pueden sonar distinto.'],
  ninguna: ['No hay voz en español aquí', 'Ni el servidor ni este equipo tienen una voz en español para escuchar.'],
}

type BotonEscucharProps = { voz: VozDelLlamado; ejemplo: EjemploParaEscuchar; nombre: string }

export function BotonEscuchar({ voz, ejemplo, nombre }: BotonEscucharProps) {
  const [escuchando, setEscuchando] = useState(false)

  async function escuchar() {
    setEscuchando(true)
    try {
      const escuchada = await escucharLaVoz(voz, ejemplo)
      if (escuchada !== 'servidor') toast.info(...AVISO_DE_LO_ESCUCHADO[escuchada])
    } catch (error) {
      toast.error('No se pudo escuchar la voz', mensajeDeError(error))
    } finally {
      setEscuchando(false)
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={() => void escuchar()} loading={escuchando} aria-label={`Escuchar el ejemplo de ${nombre}`}>
      <SpeakerHigh size={17} weight="bold" />
      Escuchar
    </Button>
  )
}
