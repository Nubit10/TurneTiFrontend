/**
 * Muestra de Admisiones (SPEC-39) con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sin sesion ni Backend.
 *
 * `?vista=llamar` (por defecto), `registrar`, `usuarios` o `salas`.
 * `&libre=1`: la admisionista puede llamar en cualquier orden.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraAdmisiones, { type VistaDeLaMuestra } from './MuestraAdmisiones'

const VISTAS: readonly VistaDeLaMuestra[] = ['llamar', 'registrar', 'usuarios', 'salas']

export default async function MuestraDeAdmisiones({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { vista } = await searchParams
  const elegida = VISTAS.find((v) => v === vista) ?? 'llamar'
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Admisionista de prueba" title="Admisiones" description="Muestra con datos de mentira.">
      <MuestraAdmisiones vista={elegida} />
    </AppShell>
  )
}
