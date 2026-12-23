'use client'

/** Los programas y especialidades del negocio, para sus abreviaturas y la vista previa de la cartelera (SPEC-59). */
import { useEffect, useState } from 'react'
import { pedirEspecialidades, pedirProgramas } from '@/lib/api/catalogos-del-backend'
import type { DatoQueSeAbrevia } from '@/lib/cartelera/datos-de-la-tarjeta'

export interface NombresDelNegocio {
  programas: string[]
  especialidades: string[]
  /** Alguna lista no se pudo leer. */
  fallo: boolean
}

const nombresDe = (lista: { nombre: string }[]) => [...new Set(lista.map((elemento) => elemento.nombre.trim()).filter(Boolean))]

/** `null` mientras cargan. Cada lista por separado: si una falla, la otra sirve igual. */
export function useNombresDelNegocio(): NombresDelNegocio | null {
  const [nombres, setNombres] = useState<NombresDelNegocio | null>(null)
  useEffect(() => {
    let vigente = true
    void Promise.allSettled([pedirProgramas(), pedirEspecialidades()]).then(([programas, especialidades]) => {
      if (!vigente) return
      setNombres({
        programas: programas.status === 'fulfilled' ? nombresDe(programas.value) : [],
        especialidades: especialidades.status === 'fulfilled' ? nombresDe(especialidades.value) : [],
        fallo: programas.status === 'rejected' || especialidades.status === 'rejected',
      })
    })
    return () => {
      vigente = false
    }
  }, [])
  return nombres
}

/** Los nombres de cada dato que hoy se muestra y se puede abreviar. */
export function nombresPorAbreviar(nombres: NombresDelNegocio, datos: readonly DatoQueSeAbrevia[]): Partial<Record<DatoQueSeAbrevia, string[]>> {
  return {
    ...(datos.includes('especialidadMedico') ? { especialidadMedico: nombres.especialidades } : null),
    ...(datos.includes('programa') ? { programa: nombres.programas } : null),
  }
}
