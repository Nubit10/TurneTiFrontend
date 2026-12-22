/**
 * Muestra de la Ventanilla con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sirve para ver el llamado (SPEC-32, T-32.6) sin
 * sesion ni Backend: llamar, repetir, atendido y no se presento. Con
 * `?parte=entregar`, Entregar turno (SPEC-48): nombre, apellido y servicio.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraVentanilla from './MuestraVentanilla'

export default async function MuestraDeVentanilla({ searchParams }: { searchParams: Promise<{ parte?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const entregar = (await searchParams).parte === 'entregar'
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Admisionista de prueba" title={entregar ? 'Entregar turno' : 'Turnos por servicio'} description="Muestra con datos de mentira.">
      <MuestraVentanilla entregar={entregar} />
    </AppShell>
  )
}
