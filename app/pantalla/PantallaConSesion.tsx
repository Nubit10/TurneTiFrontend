'use client'

/**
 * La cartelera con la sesion del funcionario. Si la sesion se cierra mientras
 * esta abierta, la pagina se recarga: el servidor la manda entonces a `/tv`.
 */
import { useCallback } from 'react'
import { RUTA_EVENTOS_EN_VIVO } from '@/lib/realtime/canal'
import PantallaEnVivo from './PantallaEnVivo'

export default function PantallaConSesion() {
  const alQuedarSinSesion = useCallback(() => window.location.reload(), [])
  return (
    <PantallaEnVivo rutaEstado="/api/turnos/pantalla" rutaCanal={RUTA_EVENTOS_EN_VIVO} alQuedarSinSesion={alQuedarSinSesion} />
  )
}
