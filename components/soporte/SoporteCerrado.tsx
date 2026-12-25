'use client'

/** El soporte no atiende y el dueño no recibe tickets fuera de servicio (SPEC-71): cuando se vuelve. */
import { ArrowLeft, MoonStars } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import type { HorarioDeSoporte } from '@/lib/contratos/soporte'
import { conPunto, textoDelHorario } from '@/lib/soporte/textos'

export function SoporteCerrado({ horario, ahora, alVolver }: { horario: HorarioDeSoporte; ahora: Date; alVolver: (() => void) | null }) {
  const { titulo, detalle } = textoDelHorario(horario, ahora)
  return (
    <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto px-6 py-12 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600">
          <MoonStars size={30} weight="duotone" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-balance text-xl font-semibold tracking-[-0.01em] text-tinta">{titulo}</h2>
        <p className="mt-1.5 text-balance text-base font-medium text-brand-800">{conPunto(detalle)}</p>
        {horario.opensAt ? (
          <div className="mt-3 space-y-2 text-balance text-sm leading-6 text-tinta-suave">
            <p>Desde esa hora puedes abrir tu ticket aquí mismo.</p>
            <p>{conPunto(horario.hours)}</p>
          </div>
        ) : null}
        {alVolver ? (
          <Button variant="secondary" onClick={alVolver} className="mt-5">
            <ArrowLeft size={16} aria-hidden="true" />
            Volver a mis tickets
          </Button>
        ) : null}
      </div>
    </div>
  )
}
