'use client'

import { useEffect, useState } from 'react'
import PantallasClient from '@/app/admin/pantallas/PantallasClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalarBackendDePrueba()

/** La pestaña Salas y televisores con el Backend simulado (se instala antes de montarla). */
export default function MuestraTelevisores() {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarBackendDePrueba()
    setListo(true)
  }, [])
  return listo ? <PantallasClient codigoDelNegocio="hospital-chinu" /> : null
}
