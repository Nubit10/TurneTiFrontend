'use client'

/**
 * La agenda del dia por grupos, en el orden del Backend (SPEC-19). Al tocar
 * una fila se abre su panel: llamar, "¿El paciente entro a la consulta?" o
 * volver a llamar, segun `panelDeLaFila`.
 */
import { useState } from 'react'
import { CaretDown } from '@phosphor-icons/react/dist/ssr'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/ui'
import type { FilaDeLaAgendaDelMedico } from '@/lib/contratos/consultorio-del-medico'
import {
  agendaPorGrupo,
  estadoDeLaFila,
  panelDeLaFila,
  rotuloDeLaFila,
  type AccionDelPanel,
  type EstadoDeLaFila,
} from '@/lib/consultorio/escritorio'

const TONO: Record<EstadoDeLaFila, 'blue' | 'green' | 'amber' | 'red' | 'slate' | 'acento'> = {
  'en-atencion': 'acento',
  'en-espera': 'blue',
  'sin-confirmar': 'amber',
  ausente: 'red',
  atendido: 'green',
  'no-ha-llegado': 'slate',
}

const TEXTO_DE_LA_ACCION: Record<AccionDelPanel, string> = {
  llamar: 'Llamar',
  'si-vino': 'Sí vino',
  'no-vino': 'No vino',
  'volver-a-llamar': 'Volver a llamar',
}

export function AgendaDelMedico({
  agenda,
  apagado,
  ocupado,
  esHoy,
  alAccion,
}: {
  agenda: FilaDeLaAgendaDelMedico[]
  apagado: boolean
  ocupado: boolean
  /** Las acciones solo se ofrecen en la agenda de hoy. */
  esHoy: boolean
  alAccion: (accion: AccionDelPanel, fila: FilaDeLaAgendaDelMedico) => void
}) {
  const [abierta, setAbierta] = useState<string | null>(null)
  const grupos = agendaPorGrupo(agenda)
  if (grupos.length === 0) {
    return <p className="rounded-2xl border border-borde bg-superficie px-5 py-8 text-center text-sm text-tinta-suave">No hay citas en la agenda.</p>
  }
  return (
    <div className="space-y-5">
      {grupos.map(({ grupo, titulo, filas }) => (
        <section key={grupo} aria-label={titulo}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-tinta-suave">
            {titulo} <span className="font-medium">({filas.length})</span>
          </h3>
          <ul className="divide-y divide-borde overflow-hidden rounded-2xl border border-borde bg-superficie">
            {filas.map((fila) => (
              <FilaDeLaAgenda
                key={fila.appointmentId}
                fila={fila}
                abierta={abierta === fila.appointmentId}
                alTocar={() => setAbierta((actual) => (actual === fila.appointmentId ? null : fila.appointmentId))}
                apagado={apagado}
                ocupado={ocupado}
                esHoy={esHoy}
                alAccion={(accion) => {
                  setAbierta(null)
                  alAccion(accion, fila)
                }}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function FilaDeLaAgenda({
  fila,
  abierta,
  alTocar,
  apagado,
  ocupado,
  esHoy,
  alAccion,
}: {
  fila: FilaDeLaAgendaDelMedico
  abierta: boolean
  alTocar: () => void
  apagado: boolean
  ocupado: boolean
  esHoy: boolean
  alAccion: (accion: AccionDelPanel) => void
}) {
  const panel = panelDeLaFila(fila, apagado)
  const hayPanel = esHoy && (panel.acciones.length > 0 || panel.pregunta !== null || panel.plazo !== null)
  const idPanel = `panel-${fila.appointmentId}`
  return (
    <li>
      <button
        type="button"
        onClick={alTocar}
        disabled={!hayPanel}
        aria-expanded={hayPanel ? abierta : undefined}
        aria-controls={hayPanel ? idPanel : undefined}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-canvas disabled:cursor-default disabled:hover:bg-transparent"
      >
        <span className="w-12 text-sm font-semibold tabular-nums text-tinta-suave">{fila.appointmentTime}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-tinta">{fila.patientName}</span>
          <span className="block text-xs text-tinta-suave">
            {fila.document}
            {fila.ticket ? ` · ${fila.ticket.code}` : ''}
            {fila.group === 'WAITING' && fila.queuePosition ? ` · Puesto ${fila.queuePosition}` : ''}
          </span>
        </span>
        {fila.ticket?.late && <Badge tone="amber">Tarde</Badge>}
        <Badge tone={TONO[estadoDeLaFila(fila)]}>{rotuloDeLaFila(fila)}</Badge>
        {hayPanel && <CaretDown size={16} className={cn('shrink-0 text-tinta-suave transition', abierta && 'rotate-180')} />}
      </button>
      {hayPanel && abierta && (
        <div id={idPanel} className="border-t border-borde bg-canvas px-4 py-3">
          {panel.pregunta && <p className="text-sm font-semibold text-tinta">{panel.pregunta}</p>}
          {panel.plazo && <p className="mt-1 text-sm text-tinta-suave">{panel.plazo}</p>}
          {panel.acciones.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {panel.acciones.map((accion) => (
                <Button
                  key={accion}
                  size="sm"
                  variant={accion === 'no-vino' ? 'secondary' : 'primary'}
                  disabled={ocupado}
                  onClick={() => alAccion(accion)}
                >
                  {TEXTO_DE_LA_ACCION[accion]}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  )
}
