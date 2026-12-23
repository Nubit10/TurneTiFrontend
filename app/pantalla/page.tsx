/**
 * La cartelera de la sala para FUNCIONARIOS con sesion: la vista previa del
 * administrador, el panel de simulacion de la cuenta de demostracion y "Abrir
 * pantalla" del operador.
 *
 * YA NO ES PUBLICA. Los televisores de la sala usan la app, que abre `/tv` y
 * entra con su PIN; ya no hay PC por HDMI. Como la cartelera lleva el nombre
 * del paciente, sin sesion esta direccion manda a `/tv`, y sus datos salen de
 * rutas que exigen sesion (`/api/tickets/board` y `/api/realtime/stream`, SPEC-22).
 */
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import PantallaConSesion from './PantallaConSesion'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Pantalla de la sala' }

export default async function PantallaDeFuncionariosPage() {
  const sesion = await auth()
  if (!sesion?.user?.id) redirect('/tv')
  return <PantallaConSesion />
}
