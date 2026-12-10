import type { Metadata } from 'next'
import { MarcoPublico } from '@/components/inicio/MarcoPublico'
import { SeccionNosotros } from '@/components/inicio/SeccionNosotros'

/** Pagina publica "Sobre nosotros" (SPEC-06, rediseño SPEC-10). */
export const metadata: Metadata = {
  title: { absolute: 'Sobre nosotros | Turnetix' },
  description:
    'Turnetix nace en 2026 con el sistema de turnos de la ESE Hospital San Rafael de Chinú. Plataforma 100 % web, integración con Salud Plus y soporte especializado.',
}

export default function Pagina() {
  return (
    <MarcoPublico>
      <SeccionNosotros />
    </MarcoPublico>
  )
}
