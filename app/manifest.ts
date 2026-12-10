import type { MetadataRoute } from 'next'
import { LOGO_DE_FABRICA } from '@/lib/marca/tamanos-logo'

/**
 * La app instalable ("Agregar a pantalla de inicio" / "Instalar").
 *
 * UNA SOLA APP para todos: administrador, operador y medicos. Arranca en `/`,
 * que lleva a cada quien a lo suyo: con sesion, a su pantalla de trabajo; en
 * un equipo autorizado para medicos, a la entrada con PIN (`/medico`); y si
 * no, al inicio de sesion. Asi en el computador del consultorio basta tocar el
 * icono y escribir el PIN, sin escribir nunca una direccion.
 *
 * EL ICONO ES EL LOGO DE FABRICA (la marca Turnetix): el manifiesto se pide
 * sin sesion y no se sabe de que negocio es (SPEC-29, fuera de alcance).
 */
export default function manifest(): MetadataRoute.Manifest {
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
      { src: LOGO_DE_FABRICA, sizes: 'any', type: 'image/png', purpose: 'any' },
    ],
  }
}
