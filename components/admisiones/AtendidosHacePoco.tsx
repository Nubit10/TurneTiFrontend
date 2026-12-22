'use client'

/**
 * «Atendidos hace poco» (SPEC-47): las últimas personas de esta ventanilla. A
 * quien no se envió, «Enviar a…»; a quien aún espera al médico, «Cambiar
 * destino»; ya llamada, solo se ve en qué va.
 */

import { useState } from 'react'
import { ArrowsLeftRight, CaretDown, PaperPlaneTilt } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/ui'
import { accionDeEnvio, destinoEnPalabras, estadoDelEnvio, type EstadoDelEnvio, type PersonaEnAdmision } from '@/lib/admisiones/backend'

const TONO: Record<EstadoDelEnvio, string> = {
  'en-fila': 'bg-brand-50 text-brand-800',
  llamada: 'bg-amber-50 text-amber-800',
  'en-consulta': 'bg-amber-50 text-amber-800',
  atendida: 'bg-emerald-50 text-emerald-800',
  'no-vino': 'bg-slate-100 text-slate-600',
}

export default function AtendidosHacePoco({
  personas,
  puedeEnviar,
  ocupado,
  onEnviar,
}: {
  personas: PersonaEnAdmision[]
  /** Tiene consultorios asignados. */
  puedeEnviar: boolean
  ocupado: boolean
  onEnviar: (persona: PersonaEnAdmision) => void
}) {
  const [abierta, setAbierta] = useState(true)
  if (personas.length === 0) return null

  return (
    <section aria-labelledby="atendidos-hace-poco" className="rounded-2xl border border-borde bg-superficie">
      <h2 id="atendidos-hace-poco">
        <button
          type="button"
          aria-expanded={abierta}
          onClick={() => setAbierta((v) => !v)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left text-base font-semibold text-tinta"
        >
          <span>
            Atendidos hace poco <span className="font-normal text-slate-500">({personas.length})</span>
          </span>
          <CaretDown size={18} weight="bold" className={cn('text-slate-500 transition-transform', abierta && 'rotate-180')} aria-hidden="true" />
        </button>
      </h2>
      {abierta ? (
        <ul className="divide-y divide-borde border-t border-borde">
          {personas.map((p) => {
            const accion = puedeEnviar ? accionDeEnvio(p) : null
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-tinta">{p.nombreCompleto}</p>
                  <p className="text-xs text-slate-500">{p.envio ? destinoEnPalabras(p.envio) : 'No se envió a consultorio'}</p>
                </div>
                {p.envio ? <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', TONO[p.envio.estado])}>{estadoDelEnvio(p.envio)}</span> : null}
                {accion ? (
                  <Button type="button" size="sm" variant="secondary" className="min-h-12" disabled={ocupado} onClick={() => onEnviar(p)} aria-label={accion === 'enviar' ? `Enviar a ${p.nombreCompleto} a un consultorio` : `Cambiar destino de ${p.nombreCompleto}`}>
                    {accion === 'enviar' ? <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" /> : <ArrowsLeftRight size={15} weight="bold" aria-hidden="true" />}
                    {accion === 'enviar' ? 'Enviar a…' : 'Cambiar destino'}
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
  )
}
