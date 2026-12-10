import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionServicios } from '@/components/inicio/SeccionServicios'
import { AreasDeLaInstitucion } from '@/components/inicio/ALaMedida'
import { BandaDeContacto } from '@/components/inicio/piezas'

/** Pagina publica "Servicios" (SPEC-06): modulos y areas a la medida (SPEC-13). */
export const metadata: Metadata = {
  title: { absolute: 'Servicios | Turnetix' },
  description: 'Módulos de Turnetix: gestión de turnos, citas, admisiones, llamado de pacientes, pantallas, consultorios y administración.',
}

export default function Pagina() {
  return (
    <MarcoPublico>
      <SeccionServicios>
        <AreasDeLaInstitucion />
      </SeccionServicios>
      <BandaDeContacto texto="Te ayudamos a definir qué áreas, consultorios y televisores necesita tu institución." />
    </MarcoPublico>
  )
}
