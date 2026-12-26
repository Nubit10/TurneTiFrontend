/**
 * Muestra de la pestaña Salas y televisores con datos de mentira, solo en desarrollo
 * (en produccion no existe: 404). Sirve para recorrer el modulo (SPEC-35,
 * T-35.7) sin sesion ni Backend: vincular, editar, diseño, subir y reutilizar.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraTelevisores from './MuestraTelevisores'

export default function MuestraDeTelevisores() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Salas y televisores" description="Muestra con datos de mentira.">
      <MuestraTelevisores />
    </AppShell>
  )
}
