/**
 * Muestra de Consultorios con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sirve para probar la lista y la ventana
 * del consultorio (SPEC-07, T-07.14) sin sesion ni Backend.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraConsultorios from './MuestraConsultorios'

export default function MuestraDeConsultorios() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Consultorios" description="Muestra con datos de mentira.">
      <MuestraConsultorios />
    </AppShell>
  )
}
