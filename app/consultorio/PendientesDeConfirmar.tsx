'use client'

/**
 * El bloque "Pendientes de confirmar" de la lista del doctor (pedido del
 * hospital): los pacientes que paso con "Siguiente" sin marcar "Atendido" ni
 * "No se presento", y los que marco "No se presento". Van aparte, con su
 * contador, para que no se confundan con los atendidos: tocando la fila se
 * confirma si vino o se vuelve a llamar si se asoma a la puerta. Que paciente va aqui lo decide
 * `partirLaLista`, no este componente.
 */
import { useId } from 'react'
import { WarningCircle } from '@phosphor-icons/react/dist/ssr'

export function PendientesDeConfirmar({ cantidad, children }: { cantidad: number; children: React.ReactNode }) {
  const tituloId = useId()
  if (cantidad === 0) return null
  return (
    <section aria-labelledby={tituloId} className="mt-5 rounded-2xl border border-amber-100 bg-amber-50/40 p-3 sm:p-4">
      <div className="mb-3 flex items-start gap-3 px-1">
        <WarningCircle size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-600" />
        <div className="min-w-0">
          <h3 id={tituloId} className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
            Pendientes de confirmar
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-800">
              {cantidad}
            </span>
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-600">
            Pasaste con Siguiente sin marcar Atendido o No se presentó. Toca al paciente para decir si vino o, si regresa, volverlo a llamar.
          </p>
        </div>
      </div>
      <ol className="space-y-2">{children}</ol>
    </section>
  )
}
