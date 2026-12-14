'use client'

/**
 * Qué muestra un televisor (SPEC-43): tres tarjetas. «Los consultorios de su
 * sala» (de fábrica) con la lista de la sala; «Elegir consultorios» con las
 * casillas por servicio; «Todo el negocio». Lo usan la ventana de vincular un
 * televisor nuevo y la parte «Qué muestra» del editor.
 */
import { Buildings, CheckSquare, DoorOpen } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'
import { problemaDeLoQueMuestra, type LoQueMuestraElTelevisor, type Sala } from '@/lib/pantallas/salas-del-backend'
import SelectorDeConsultorios, { type ConsultorioElegible } from './SelectorDeConsultorios'

export interface LoQueMuestra {
  muestra: LoQueMuestraElTelevisor
  consultorioIds: string[]
}

export const MUESTRA_DE_FABRICA: LoQueMuestra = { muestra: 'sala', consultorioIds: [] }

/** Lo que impide guardar; null = se puede. */
export function problemaDe(valor: LoQueMuestra): string | null {
  return problemaDeLoQueMuestra(valor.muestra, valor.consultorioIds)
}

interface Props {
  valor: LoQueMuestra
  onChange: (valor: LoQueMuestra) => void
  /** La sala del televisor (para la primera opción). */
  sala: Pick<Sala, 'nombre' | 'consultorios'> | null
  consultorios: readonly ConsultorioElegible[]
  /** «Cambiar los consultorios de la sala»; sin él no sale el enlace. */
  alCambiarLosDeLaSala?: () => void
}

const OPCIONES = [
  { valor: 'sala', titulo: 'Los consultorios de su sala', ayuda: 'Los que estén en la sala, también los que se agreguen después.', Icono: DoorOpen },
  { valor: 'consultorios', titulo: 'Elegir consultorios', ayuda: 'Solo los que marques aquí, estén en la sala que estén.', Icono: CheckSquare },
  { valor: 'todo', titulo: 'Todo el negocio', ayuda: 'Todos los consultorios, también los que se creen después.', Icono: Buildings },
] as const

export default function QueMuestra({ valor, onChange, sala, consultorios, alCambiarLosDeLaSala }: Props) {
  const problema = problemaDe(valor)
  const deLaSala = sala?.consultorios ?? []
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Qué muestra este televisor" className="grid gap-3 sm:grid-cols-3">
        {OPCIONES.map(({ valor: opcion, titulo, ayuda, Icono }) => {
          const elegida = valor.muestra === opcion
          return (
            <button
              key={opcion}
              type="button"
              role="radio"
              aria-checked={elegida}
              onClick={() => onChange({ ...valor, muestra: opcion })}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors',
                elegida ? 'border-brand-600 bg-brand-50/70' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              <Icono size={24} weight={elegida ? 'fill' : 'regular'} className={cn('shrink-0', elegida ? 'text-brand-700' : 'text-slate-500')} aria-hidden />
              <span>
                <span className="block font-semibold text-tinta">{titulo}</span>
                <span className="mt-0.5 block text-xs leading-5 text-tinta-suave">{ayuda}</span>
              </span>
            </button>
          )
        })}
      </div>

      {valor.muestra === 'sala' ? (
        <div className="rounded-xl border border-borde bg-canvas px-4 py-3">
          {deLaSala.length === 0 ? (
            <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Esta sala aún no tiene consultorios: el televisor no mostrará turnos.
            </p>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-400">Consultorios de {sala?.nombre ?? 'la sala'}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {deLaSala.map((c) => (
                  <li key={c.id} className={cn('rounded-md bg-white px-2 py-1 text-xs text-slate-600 ring-1 ring-borde', !c.activo && 'text-slate-400')}>
                    {c.numero !== null ? <strong className="font-mono">{c.numero} · </strong> : null}
                    {c.nombre}
                    {c.servicio ? <span className="text-slate-400"> · {c.servicio}</span> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
          {alCambiarLosDeLaSala ? (
            <button type="button" onClick={alCambiarLosDeLaSala} className="mt-2 text-sm font-semibold text-brand-700 hover:underline">
              Cambiar los consultorios de la sala
            </button>
          ) : null}
        </div>
      ) : null}

      {valor.muestra === 'consultorios' ? (
        <>
          <SelectorDeConsultorios consultorios={consultorios} elegidos={valor.consultorioIds} onChange={(consultorioIds) => onChange({ ...valor, consultorioIds })} />
          {problema ? (
            <p role="alert" className="text-sm font-medium text-red-600">
              {problema}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
