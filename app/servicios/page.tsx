import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionServicios } from '@/components/inicio/SeccionServicios'

/** Pagina publica "Servicios" (SPEC-06): una pagina por seccion del menu. */
export const metadata: Metadata = {
  title: { absolute: 'Servicios | Turnetix' },
  description: 'Módulos de Turnetix: gestión de turnos, citas, admisiones, llamado de pacientes, pantallas, consultorios y administración.',
}

export default function Pagina() {
  return (
    <MarcoPublico>
      <SeccionServicios />
    </MarcoPublico>
  )
}
