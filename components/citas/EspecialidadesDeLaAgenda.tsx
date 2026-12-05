'use client'

/**
 * Las especialidades vigentes de cada medico (Pediatria, Ginecologia...),
 * leidas UNA vez al abrir la agenda y repartidas por contexto a las tarjetas.
 * Calcado de `ProgramasDeLaAgenda.tsx`: no se vuelve a pedir con el canal en
 * vivo, porque solo cambian en Servicios y Profesionales.
 */
import { createContext, useContext, useEffect, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import type { Especialidad } from '@/lib/especialidades/repository'

type NombresPorMedico = Record<string, string[]>

const Contexto = createContext<NombresPorMedico>({})
const NINGUNA: string[] = []

/** Los nombres de sus especialidades vigentes; vacio = sin especialidad. */
export function useEspecialidadesDelMedico(profesionalId: string): string[] {
  return useContext(Contexto)[profesionalId] ?? NINGUNA
}

export function ProveedorDeEspecialidades({ children }: { children: React.ReactNode }) {
  const [nombres, setNombres] = useState<NombresPorMedico>({})

  // Si falla (o aun no hay especialidades) las tarjetas quedan como siempre.
  useEffect(() => {
    let vigente = true
    pedir<{ especialidades: Record<string, Especialidad[]> }>('/api/turnos/especialidades/por-profesional')
      .then((respuesta) => vigente && setNombres(soloNombres(respuesta.especialidades)))
      .catch(() => vigente && setNombres({}))
    return () => {
      vigente = false
    }
  }, [])

  return <Contexto.Provider value={nombres}>{children}</Contexto.Provider>
}

function soloNombres(especialidades: Record<string, Especialidad[]>): NombresPorMedico {
  return Object.fromEntries(Object.entries(especialidades).map(([id, lista]) => [id, lista.map((e) => e.nombre)]))
}
