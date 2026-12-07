import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionNosotros } from '@/components/inicio/SeccionNosotros'

/** Pagina publica "Sobre nosotros" (SPEC-06): una pagina por seccion del menu. */
export const metadata: Metadata = {
  title: { absolute: 'Sobre nosotros | Turnetix' },
  description: 'Quiénes somos: tecnología al servicio de la salud. Misión, visión y valores de Turnetix.',
}

export default function Pagina() {
  return (
    <MarcoPublico>
      <SeccionNosotros />
    </MarcoPublico>
  )
}
