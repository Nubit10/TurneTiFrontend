import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionPlanes } from '@/components/inicio/SeccionPlanes'
import { BandaDeContacto } from '@/components/inicio/piezas'

/** Planes de Turnetix (SPEC-09): Digiturno + TV y Solo digiturno. */
export const metadata: Metadata = {
  title: { absolute: 'Planes | Turnetix' },
  description: 'Planes de Turnetix para tu institución: Digiturno + TV o solo el sistema de digiturno. Compara qué incluye cada uno y ármalo a la medida: más televisores, áreas, integraciones y módulos.',
}

export default function PlanesPage() {
  return (
    <MarcoPublico>
      <SeccionPlanes />
      <BandaDeContacto texto="¿No sabes cuál plan elegir? Cuéntanos cómo trabaja tu institución y te ayudamos a armarlo." />
    </MarcoPublico>
  )
}
