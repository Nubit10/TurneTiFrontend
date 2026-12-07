import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { PasoAPasoDelTurno } from '@/components/inicio/PasoAPasoDelTurno'
import { SeccionDemo } from '@/components/inicio/SeccionDemo'

/** Demo publica del digiturno (SPEC-08): se prueba el llamado y se explica el paso a paso. */
export const metadata: Metadata = {
  title: { absolute: 'Demo del digiturno | Turnetix' },
  description: 'Prueba cómo funciona el digiturno de Turnetix: llama a un paciente y míralo aparecer en la pantalla de la sala de espera.',
}

export default function DemoPage() {
  return (
    <MarcoPublico>
      <SeccionDemo />
      <PasoAPasoDelTurno />
    </MarcoPublico>
  )
}
