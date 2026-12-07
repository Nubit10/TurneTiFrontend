import type { MetadataRoute } from 'next'
import { versionDelLogo } from '@/lib/backend/marca'

/**
 * La app instalable ("Agregar a pantalla de inicio" / "Instalar").
 *
 * UNA SOLA APP para todos: administrador, operador y medicos. Arranca en `/`,
 * que lleva a cada quien a lo suyo: con sesion, a su pantalla de trabajo; en
 * un equipo autorizado para medicos, a la entrada con PIN (`/medico`); y si
 * no, al inicio de sesion. Asi en el computador del consultorio basta tocar el
 * icono y escribir el PIN, sin escribir nunca una direccion.
 *
 * LOS ICONOS SON EL LOGO DE AJUSTES (`/api/marca/logo` del Backend). Llevan la
 * version del logo en la direccion: al cambiar el logo cambia el manifiesto, y
 * asi Chrome y Android se enteran y actualizan el icono de la app ya instalada.
 */
export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const version = await versionDelLogo()
  const icono = (para: string, tam: number) => `/api/marca/logo?para=${para}&tam=${tam}&v=${version}`
  return {
    name: 'Turnos · ESE Hospital San Rafael de Chinu',
    short_name: 'Turnos',
    description: 'Sistema de turnos de la ESE Hospital San Rafael de Chinu.',
    lang: 'es',
    // La pagina publica vive en '/'; la app instalada abre directo en su pantalla.
    start_url: '/auth/redirect',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#ffffff',
    theme_color: '#0a2634',
    icons: [
      { src: icono('icono', 192), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icono('icono', 512), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icono('adaptable', 512), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
