'use client'

import { useEffect, useState } from 'react'
import ProfesionalesClient from '@/app/admin/profesionales/ProfesionalesClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalarBackendDePrueba()

/** Profesionales con el Backend simulado (se instala antes de montarla). */
export default function MuestraProfesionales({ ficha }: { ficha: string | null }) {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarBackendDePrueba()
    setListo(true)
  }, [])
  return listo ? <ProfesionalesClient jornadas={rangosDeLasJornadas(null)} fichaPedida={ficha} /> : null
}
