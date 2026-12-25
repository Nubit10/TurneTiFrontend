import { Suspense } from 'react'
import SoporteDelMedicoClient from './SoporteDelMedicoClient'

export const metadata = { title: 'Soporte técnico', robots: { index: false, follow: false } }

/** Soporte para el medico (SPEC-66): entra con su PIN, no con una cuenta del personal. */
export default function Pagina() {
  return (
    <Suspense>
      <SoporteDelMedicoClient />
    </Suspense>
  )
}
