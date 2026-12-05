'use client'

/**
 * Los programas vigentes de cada medico (PYM, Cronicos...), leidos UNA vez al
 * abrir la agenda y repartidos por contexto a las tarjetas, sin una peticion
 * por medico. El programa es del medico: no viaja en la cita.
 *
 * No se vuelve a pedir con el canal en vivo: los programas solo cambian en
 * Servicios y Profesionales, no por lo que pasa en la agenda.
 */
import { createContext, useContext, useEffect, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import type { Programa } from '@/lib/programas/repository'

type NombresPorMedico = Record<string, string[]>

const Contexto = createContext<NombresPorMedico>({})
const NINGUNO: string[] = []

/** Los nombres de sus programas vigentes; vacio = consulta general. */
export function useProgramasDelMedico(profesionalId: string): string[] {
  return useContext(Contexto)[profesionalId] ?? NINGUNO
}

export function ProveedorDeProgramas({ children }: { children: React.ReactNode }) {
  const [nombres, setNombres] = useState<NombresPorMedico>({})

  // Si falla (o aun no hay programas) las tarjetas quedan como siempre.
  useEffect(() => {
    let vigente = true
    pedir<{ programas: Record<string, Programa[]> }>('/api/turnos/programas/por-profesional')
      .then((respuesta) => vigente && setNombres(soloNombres(respuesta.programas)))
      .catch(() => vigente && setNombres({}))
    return () => {
      vigente = false
    }
  }, [])

  return <Contexto.Provider value={nombres}>{children}</Contexto.Provider>
}

function soloNombres(programas: Record<string, Programa[]>): NombresPorMedico {
  return Object.fromEntries(Object.entries(programas).map(([id, lista]) => [id, lista.map((p) => p.nombre)]))
}
