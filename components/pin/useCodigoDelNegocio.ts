'use client'

/**
 * El codigo del negocio en las entradas con PIN (medico y televisor): el que
 * recuerda el equipo o, si no hay, el que trae el sistema
 * (`TURNOS_CODIGO_DEL_NEGOCIO`).
 */
import { useEffect, useState } from 'react'

/** Donde el equipo recuerda el codigo del hospital. */
const LLAVE_DEL_CODIGO = 'turnos_codigo_del_negocio'

export function useCodigoDelNegocio(codigoPorDefecto: string) {
  const [codigo, setCodigo] = useState(codigoPorDefecto)
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(LLAVE_DEL_CODIGO)
      if (guardado) setCodigo(guardado)
    } catch {
      // Sin almacenamiento se usa el del sistema.
    }
  }, [])
  return { codigo, setCodigo }
}

export function recordarCodigo(valor: string) {
  try {
    window.localStorage.setItem(LLAVE_DEL_CODIGO, valor)
  } catch {
    // Si no se puede recordar, la proxima vez se escribe otra vez.
  }
}
