'use client'

import { useEffect, useState } from 'react'
import AjustesClient from '@/app/admin/ajustes/AjustesClient'
import AdmisionesClient from '@/app/operador/admisiones/AdmisionesClient'
import AgendaCitasClient from '@/components/citas/AgendaCitasClient'
import { instalarCitasDePrueba } from './citas-de-prueba'

export type VistaDeCitas = 'agenda' | 'llegada' | 'formatos'

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalarCitasDePrueba()

export default function MuestraCitas({ vista, esAdmin }: { vista: VistaDeCitas; esAdmin: boolean }) {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarCitasDePrueba()
    setListo(true)
  }, [])
  if (!listo) return null
  if (vista === 'llegada') return <AdmisionesClient />
  if (vista === 'formatos') return <AjustesClient esDemostracion={false} negocio="ESE Hospital San Rafael de Chinú" codigoDelNegocio="prueba" />
  return <AgendaCitasClient puedeCambiarProfesional puedeCambiarConsultorioHabitual puedePurgar={esAdmin} veProfesionales={esAdmin} />
}
