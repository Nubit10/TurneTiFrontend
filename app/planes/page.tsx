import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionPlanes } from '@/components/inicio/SeccionPlanes'

/** Planes de Turnetix (SPEC-09): Digiturno + TV y Solo digiturno. */
export const metadata: Metadata = {
  title: { absolute: 'Planes | Turnetix' },
  description: 'Planes de Turnetix para tu institución: Digiturno + TV o solo el sistema de digiturno. Compara qué incluye cada uno.',
}

export default function PlanesPage() {
  return (
    <MarcoPublico>
      <SeccionPlanes />
    </MarcoPublico>
  )
}
