/**
 * Muestra de la vista del medico con datos de mentira, solo en desarrollo
 * (en produccion no existe: 404). Sirve para ver SPEC-45 sin PIN ni Backend:
 * llamar, repetir, terminar consulta, no se presento y confirmar.
 * `?vacio=1` abre sin nadie en consulta.
 */
import { notFound } from 'next/navigation'
import MuestraConsultorio from './MuestraConsultorio'

export const metadata = { robots: { index: false, follow: false } }

export default async function MuestraDelConsultorio({ searchParams }: { searchParams: Promise<{ vacio?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { vacio } = await searchParams
  return <MuestraConsultorio sinNadie={vacio === '1'} />
}
