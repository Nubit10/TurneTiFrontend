'use client'

import { useEffect, useState } from 'react'
import ServiciosClient from '@/app/admin/servicios/ServiciosClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalarBackendDePrueba()

/** Servicios con el Backend simulado (se instala antes de montarla). */
export default function MuestraServicios() {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarBackendDePrueba()
    setListo(true)
  }, [])
  return listo ? <ServiciosClient puedeEditar /> : null
}
