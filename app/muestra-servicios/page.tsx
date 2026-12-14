/**
 * Muestra de Servicios con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sirve para probar programas y especialidades
 * del servicio (SPEC-07, T-07.8) sin sesion ni Backend.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraServicios from './MuestraServicios'

export default function MuestraDeServicios() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Servicios" description="Muestra con datos de mentira.">
      <MuestraServicios />
    </AppShell>
  )
}
