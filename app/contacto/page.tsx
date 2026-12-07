import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionContacto } from '@/components/inicio/SeccionContacto'

/** Pagina publica "Contáctanos" (SPEC-06): una pagina por seccion del menu. */
export const metadata: Metadata = {
  title: { absolute: 'Contáctanos | Turnetix' },
  description: 'Escríbenos por WhatsApp o correo y conoce Turnetix en tu institución.',
}

export default function Pagina() {
  return (
    <MarcoPublico>
      <SeccionContacto />
    </MarcoPublico>
  )
}
