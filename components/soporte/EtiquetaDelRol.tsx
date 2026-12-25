/** Que cargo tiene quien pide ayuda, a la vista: administrador, admisionista, portero o medico (SPEC-72). */
import type { Icon } from '@phosphor-icons/react'
import { DoorOpen, Microphone, ShieldCheck, Stethoscope } from '@phosphor-icons/react/dist/ssr'
import type { RolDeSoporte } from '@/lib/contratos/soporte'
import { nombreDelRol } from '@/lib/soporte/textos'

const ICONO: Record<RolDeSoporte, Icon> = { ADMIN: ShieldCheck, ADMISSIONS: Microphone, PORTER: DoorOpen, DOCTOR: Stethoscope }

export function EtiquetaDelRol({ rol }: { rol: RolDeSoporte }) {
  const Icono = ICONO[rol] ?? ShieldCheck
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-semibold leading-4 text-slate-700">
      <Icono size={13} weight="fill" className="text-brand-600" aria-hidden="true" />
      {nombreDelRol(rol)}
    </span>
  )
}
