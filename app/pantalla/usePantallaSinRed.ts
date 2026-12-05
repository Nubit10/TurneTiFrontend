'use client'

/**
 * La ultima cartelera guardada en el televisor, para arrancar sin internet
 * (ver `lib/turnos/pantalla-sin-red.ts`). Apagado devuelve funciones que no
 * hacen nada: la demostracion y la pantalla de los funcionarios no guardan.
 */
import { useMemo } from 'react'
import {
  guardarPantallaSinRed,
  leerPantallaSinRed,
  olvidarPantallaSinRed,
  type Almacen,
  type PantallaGuardada,
} from '@/lib/turnos/pantalla-sin-red'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'

export interface PantallaSinRed {
  leer: () => PantallaGuardada | null
  guardar: (foto: { casillas: CasillaPantalla[]; configuracion: ConfiguracionSistema }) => void
  olvidar: () => void
}

const APAGADA: PantallaSinRed = { leer: () => null, guardar: () => {}, olvidar: () => {} }

/** `localStorage`, o null si el navegador no lo deja usar. */
function almacenDelNavegador(): Almacen | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function usePantallaSinRed(activa: boolean): PantallaSinRed {
  return useMemo(() => {
    const almacen = activa ? almacenDelNavegador() : null
    if (!almacen) return APAGADA
    return {
      leer: () => leerPantallaSinRed(almacen),
      guardar: (foto) => guardarPantallaSinRed(almacen, foto),
      olvidar: () => olvidarPantallaSinRed(almacen),
    }
  }, [activa])
}
