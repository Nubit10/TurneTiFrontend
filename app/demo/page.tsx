import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { PasoAPasoDelTurno } from '@/components/inicio/PasoAPasoDelTurno'
import { SeccionDemo } from '@/components/inicio/SeccionDemo'
import { BandaDeContacto } from '@/components/inicio/piezas'

/** Demo publica del digiturno (SPEC-08, SPEC-12): se prueba el llamado por areas y se explica el paso a paso. */
export const metadata: Metadata = {
  title: { absolute: 'Demo del digiturno | Turnetix' },
  description: 'Prueba el digiturno de Turnetix: llama a un paciente en consulta, toma de exámenes o entrega de resultados y míralo aparecer en el televisor de la sala.',
}

export default function DemoPage() {
  return (
    <MarcoPublico>
      <SeccionDemo />
      <PasoAPasoDelTurno />
      <BandaDeContacto texto="Lo configuramos con las áreas, los consultorios y los televisores de tu institución." />
    </MarcoPublico>
  )
}
