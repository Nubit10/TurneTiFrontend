/**
 * Muestra de Integraciones con «Traer la agenda» (SPEC-42), solo en
 * desarrollo (en produccion: 404). Respuestas simuladas en el navegador: sin
 * sesion ni Backend.
 */
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraIntegraciones, { SimuladorDelBackend } from './MuestraIntegraciones'

export default function MuestraDeIntegraciones() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <>
      <SimuladorDelBackend />
      <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Integraciones" description="Muestra con datos de mentira.">
      <Suspense>
        <MuestraIntegraciones />
      </Suspense>
      </AppShell>
    </>
  )
}
