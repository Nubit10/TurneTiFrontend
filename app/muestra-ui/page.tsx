/**
 * Muestra de los componentes de interfaz, solo en desarrollo (en produccion
 * no existe: 404). Sirve para revisar el aspecto de botones, campos, listas,
 * calendario y tablas sin entrar a ninguna pantalla ni tocar datos.
 *
 * Uso: /muestra-ui  ·  /muestra-ui?abrir=select|fecha|hora|modal
 *      /muestra-ui?marco=1  (dentro del cascaron del panel, sin sesion)
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraCliente from './MuestraCliente'

export default async function MuestraDeInterfaz({ searchParams }: { searchParams: Promise<{ abrir?: string; marco?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { abrir, marco } = await searchParams
  const muestra = <MuestraCliente abrir={abrir ?? ''} />
  if (!marco) return muestra
  return (
    <AppShell rol="ADMINISTRADOR" nombreUsuario="Administrador de prueba" title="Turnos en curso" description="Muestra del cascaron del panel.">
      {muestra}
    </AppShell>
  )
}
