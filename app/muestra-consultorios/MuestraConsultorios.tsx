'use client'

import { useEffect, useState } from 'react'
import ConsultoriosClient from '@/app/admin/consultorios/ConsultoriosClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'
import { rangosDeLasJornadas } from '@/lib/turnos/pestanas-de-jornada'

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalarBackendDePrueba()

/** Consultorios con el Backend simulado (se instala antes de montarla). */
export default function MuestraConsultorios() {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarBackendDePrueba()
    setListo(true)
  }, [])
  return listo ? <ConsultoriosClient jornadas={rangosDeLasJornadas(null)} /> : null
}
