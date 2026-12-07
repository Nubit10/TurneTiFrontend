import type { Metadata } from 'next'
import { PaginaInicio } from '@/components/inicio/PaginaInicio'

/**
 * Pagina de inicio publica de Turnetix (SPEC-06). La app instalada no abre
 * aqui sino en `/auth/redirect` (`start_url` del manifiesto).
 */
export const metadata: Metadata = {
  title: { absolute: 'Turnetix | Gestión de turnos y atención en salud' },
  description:
    'Plataforma integral para la gestión de turnos, llamado de pacientes y control de la atención en hospitales, clínicas, IPS y centros médicos.',
}

export default function HomePage() {
  return <PaginaInicio />
}
