'use client'

/**
 * El PIN general que ya paso a un grupo: se dice en lugar de mostrarlo como
 * vigente, para que nadie lo dicte creyendo que muestra todo.
 */
import { avisoDePinCedido, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'

export default function AvisoDePinCedido({ general }: { general: PinGeneralDelPanel }) {
  const aviso = avisoDePinCedido(general)
  if (!aviso) return null
  return <p className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm leading-6 text-slate-900">{aviso}</p>
}
