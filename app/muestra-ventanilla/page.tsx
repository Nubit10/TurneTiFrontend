/**
 * Muestra de la Ventanilla con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sirve para ver el llamado (SPEC-32, T-32.6) sin
 * sesion ni Backend: llamar, repetir, atendido y no se presento.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraVentanilla from './MuestraVentanilla'

export default function MuestraDeVentanilla() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Admisionista de prueba" title="Turnos por servicio" description="Muestra con datos de mentira.">
      <MuestraVentanilla />
    </AppShell>
  )
}
