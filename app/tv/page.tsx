/**
 * La pantalla de la app del televisor (Android TV).
 *
 * La app es un navegador a pantalla completa que abre esta pagina (ver
 * `android-pantalla/`). Aqui se decide que mostrar: la cartelera si el
 * televisor esta vinculado, o el codigo de vinculacion con su QR si no (SPEC-40).
 */
import type { Metadata, Viewport } from 'next'
import TvCliente from './TvCliente'

export const metadata: Metadata = {
  title: { absolute: 'Turnetix TV' },
  // «Instalar» desde aqui instala la cartelera y no el panel, que es lo que hace
  // el manifiesto del resto del sistema (`app/manifest.ts`). SPEC-60.
  manifest: '/televisor.webmanifest',
}

/**
 * SE DIBUJA SIEMPRE A 1920 DE ANCHO, como en el PC por HDMI.
 *
 * El navegador de un televisor 1080p se presenta como una pantalla de unos
 * 960x540 (escala 2x). La cartelera se adapta al tamaño, y a ese alto escondia
 * el pie con el mensaje y los avisos de la cabecera: el televisor no se veia
 * como la pantalla que aprobo el hospital. Con un ancho fijo de 1920, la app
 * (que usa `useWideViewPort` y `loadWithOverviewMode`) la escala entera a su
 * pantalla y se ve identica.
 */
export const viewport: Viewport = { width: 1920 }

export const dynamic = 'force-dynamic'

export default function TvPage() {
  return <TvCliente />
}
