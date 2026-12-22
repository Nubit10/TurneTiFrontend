'use client'

import { Casilla } from '@/components/ui/casilla'
/**
 * En "Definitivo": los cambios temporales que el medico tiene programados, para
 * que quien hace el cambio elija cuales cancelar. Nada se cancela en silencio
 * (ver `lib/turnos/cambiar-consultorio-habitual.ts`).
 */
import { useEffect, useState } from 'react'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaHabitual } from '@/lib/contratos/agenda-y-consultorios'
import { pendientesDesdeBackend, type TemporalPendiente } from '@/lib/citas/backend'
import type { Modulo } from '@/lib/turnos/types'

export type { TemporalPendiente }

const diaVisible = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`

/** Lee los pendientes y marca por defecto el vigente hoy: es el que taparia el cambio. */
export function useTemporalesPendientes(opciones: { profesionalId: string; hoy: string; activo: boolean }) {
  const { profesionalId, hoy, activo } = opciones
  const [temporales, setTemporales] = useState<TemporalPendiente[]>([])
  const [elegidos, setElegidos] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!activo) return
    let vigente = true
    pedir<unknown>(rutaHabitual(profesionalId))
      .then((respuesta) => {
        if (!vigente) return
        const lista = pendientesDesdeBackend(respuesta)
        setTemporales(lista)
        // El vigente hoy (`current`) va marcado: es el que taparia el cambio.
        setElegidos(lista.filter((t) => t.vigente || t.desde <= hoy).map((t) => t.id))
        setError(null)
      })
      .catch((falla) => vigente && setError(mensajeDeError(falla) ?? 'No se pudieron leer sus cambios temporales.'))
    return () => {
      vigente = false
    }
  }, [profesionalId, hoy, activo])

  const alternar = (id: string) => setElegidos((antes) => (antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id]))
  return { temporales, elegidos, alternar, error }
}

export default function TemporalesPendientes({
  temporales,
  elegidos,
  modulos,
  error,
  onAlternar,
}: {
  temporales: readonly TemporalPendiente[]
  elegidos: readonly string[]
  modulos: readonly Modulo[]
  error: string | null
  onAlternar: (id: string) => void
}) {
  if (error) return <p className="text-sm text-red-800">{error}</p>
  if (temporales.length === 0) return null
  return (
    <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-700">Cambios temporales programados</legend>
      <p className="text-xs leading-5 text-slate-500">Marca los que quieres cancelar. Los que dejes siguen mandando en esos días.</p>
      {temporales.map((t) => (
        <label key={t.id} className="flex items-start gap-2 text-sm text-slate-800">
          <Casilla className="mt-0.5" checked={elegidos.includes(t.id)} onChange={() => onAlternar(t.id)} />
          <span>
            Tiene programado {modulos.find((m) => m.id === t.moduloId)?.nombre ?? t.consultorio} del {diaVisible(t.desde)} al{' '}
            {diaVisible(t.hasta)}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
