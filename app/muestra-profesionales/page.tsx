/**
 * Muestra de Profesionales con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sirve para probar la lista y la ficha
 * del profesional (SPEC-07, T-07.10) sin sesion ni Backend. `?ficha=med-1`
 * abre la de ese medico, como el enlace del resultado de la carga (SPEC-58).
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraProfesionales from './MuestraProfesionales'

export default async function MuestraDeProfesionales({ searchParams }: { searchParams: Promise<{ ficha?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { ficha } = await searchParams
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Profesionales" description="Muestra con datos de mentira.">
      <MuestraProfesionales ficha={ficha ?? null} />
    </AppShell>
  )
}
