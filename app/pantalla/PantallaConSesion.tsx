'use client'

/**
 * La cartelera con la sesion del funcionario: la foto del Backend
 * (`/api/tickets/board`) y su canal en vivo (`/api/realtime/stream`), ver
 * SPEC-22. Si la sesion se cierra mientras esta abierta, la pagina se recarga:
 * el servidor la manda entonces a `/tv`.
 */
import { useCallback } from 'react'
import { RUTA_FOTO_DE_LA_CARTELERA } from '@/lib/contratos/cartelera'
import { RUTA_CANAL_DEL_PERSONAL } from '@/lib/contratos/canal-en-vivo'
import { rutaAudioDeLaCartelera } from '@/lib/contratos/voz-del-llamado'
import PantallaEnVivo from './PantallaEnVivo'
import { leerFotoDelBackend } from './leer-foto'

export default function PantallaConSesion() {
  const alQuedarSinSesion = useCallback(() => window.location.reload(), [])
  return (
    <PantallaEnVivo
      rutaEstado={RUTA_FOTO_DE_LA_CARTELERA}
      rutaCanal={RUTA_CANAL_DEL_PERSONAL}
      leerFoto={leerFotoDelBackend}
      canalDelBackend
      alQuedarSinSesion={alQuedarSinSesion}
      rutaDelAudio={rutaAudioDeLaCartelera}
    />
  )
}
