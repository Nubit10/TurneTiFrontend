import type { Metadata } from 'next'
import GuiaParaDesarrolladores from '@/components/desarrolladores/GuiaParaDesarrolladores'

/**
 * Guia publica para desarrolladores (SPEC-37): sin sesion y sin el marco del
 * panel. Se arma con el manifiesto del Backend, asi coincide siempre con lo
 * que la API hace de verdad.
 */
export const metadata: Metadata = {
  title: { absolute: 'Turnetix — API de integración' },
  description:
    'Cómo conectar el sistema de su institución con Turnetix: API REST, webhooks firmados y WebSocket. Comandos, eventos, permisos, errores y límites.',
}

export default function Pagina() {
  return <GuiaParaDesarrolladores />
}
