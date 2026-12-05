'use client'

import { useEffect, useState } from 'react'
import { muestraCodigoDeTurno } from '@/lib/turnos/nombre-abreviado'
import type { ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { pedir } from './cliente'

/**
 * Si el codigo de turno NO se maneja, para las pantallas con sesion
 * (admisiones, simulacion, reportes): la cartelera no tiene activa la columna
 * "Turno" (ver `muestraCodigoDeTurno`), asi que el codigo no se muestra en
 * ninguna parte y al paciente se le reconoce por su nombre.
 *
 * Lo lee de la misma ruta que el televisor (y de la del mundo de la sesion:
 * la cuenta de demostracion ve la configuracion de su hospital de prueba).
 * Mientras no responde, `true`: es preferible no enseñar un codigo un instante
 * que enseñarlo y quitarlo.
 *
 * El consultorio NO lo usa: su enlace solo viaja a `/api/consultorio`, que ya
 * trae el dato en su propia respuesta.
 */
export function useSinCodigoDeTurno(): boolean {
  const [sinCodigo, setSinCodigo] = useState(true)

  useEffect(() => {
    let vigente = true
    pedir<{ configuracion?: { columnasCartelera?: ColumnaCartelera[] } }>('/api/turnos/pantalla')
      .then((estado) => {
        if (vigente) setSinCodigo(!muestraCodigoDeTurno(estado.configuracion))
      })
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [])

  return sinCodigo
}
