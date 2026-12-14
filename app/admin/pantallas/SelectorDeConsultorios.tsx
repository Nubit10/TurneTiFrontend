'use client'

/**
 * Casillas de consultorios agrupadas por servicio, con buscador y «Marcar
 * todos» por servicio (SPEC-43). Lo usan «Elegir consultorios» del televisor
 * y «Agregar consultorios» de la sala. Junto a cada uno, su sala ("En
 * Sala B"); con `salaActual`, elegir uno de otra sala avisa que se moverá.
 */
import { useMemo, useState } from 'react'
import { Entrada } from '@/components/admin/Campos'
import { agruparPorServicio } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'

export interface ConsultorioElegible {
  id: string
  nombre: string
  numero: number | null
  servicio: string | null
  activo: boolean
  /** La sala donde esta; null = sin sala. */
  sala: { id: string; nombre: string } | null
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

/** Desde este numero de consultorios sale el buscador. */
const CON_BUSCADOR = 8

export default function SelectorDeConsultorios({
  consultorios,
  elegidos,
  onChange,
  salaActual,
}: {
  consultorios: readonly ConsultorioElegible[]
  elegidos: readonly string[]
  onChange: (ids: string[]) => void
  /** Al agregar a una sala: los de otra sala avisan «Se moverá a esta sala». */
  salaActual?: string
}) {
  const [busqueda, setBusqueda] = useState('')
  const marcados = useMemo(() => new Set(elegidos), [elegidos])
  const filtrados = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    if (!q) return consultorios
    return consultorios.filter((c) => sinTildes(`${c.nombre} ${c.numero ?? ''} ${c.servicio ?? ''} ${c.sala?.nombre ?? ''}`).includes(q))
  }, [consultorios, busqueda])
  const grupos = useMemo(() => agruparPorServicio(filtrados), [filtrados])

  const cambiar = (ids: string[], marcar: boolean) => {
    const siguiente = new Set(marcados)
    for (const id of ids) {
      if (marcar) siguiente.add(id)
      else siguiente.delete(id)
    }
    // En el orden de la lista, para que la firma no cambie por el orden de los clics.
    onChange(consultorios.filter((c) => siguiente.has(c.id)).map((c) => c.id))
  }

  if (consultorios.length === 0) {
    return <p className="rounded-xl border border-dashed border-borde px-4 py-6 text-center text-sm text-tinta-suave">No hay consultorios. Créalos en Consultorios.</p>
  }

  return (
    <div className="space-y-3">
      {consultorios.length >= CON_BUSCADOR ? (
        <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar consultorio, número, servicio o sala" aria-label="Buscar consultorio" />
      ) : null}
      {grupos.length === 0 ? <p className="text-sm text-tinta-suave">Ningún consultorio coincide con «{busqueda}».</p> : null}
      {grupos.map((grupo) => {
        const ids = grupo.consultorios.map((c) => c.id)
        const todos = ids.every((id) => marcados.has(id))
        return (
          <fieldset key={grupo.servicio} className="rounded-xl border border-borde">
            <legend className="sr-only">{grupo.servicio}</legend>
            <div className="flex items-center justify-between gap-2 border-b border-borde bg-canvas px-3 py-2">
              <span className="text-sm font-semibold text-tinta">
                {grupo.servicio} <span className="font-normal text-tinta-suave">· {ids.filter((id) => marcados.has(id)).length}/{ids.length}</span>
              </span>
              <button type="button" onClick={() => cambiar(ids, !todos)} className="rounded-md px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                {todos ? 'Quitar todos' : 'Marcar todos'}
              </button>
            </div>
            <ul className="divide-y divide-borde">
              {grupo.consultorios.map((c) => {
                const marcado = marcados.has(c.id)
                const deOtraSala = salaActual && c.sala && c.sala.id !== salaActual
                return (
                  <li key={c.id}>
                    <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50', !c.activo && 'text-slate-400')}>
                      <input type="checkbox" checked={marcado} onChange={(e) => cambiar([c.id], e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
                      <span className="w-8 shrink-0 text-right font-mono text-xs font-bold text-slate-500">{c.numero ?? '—'}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {c.nombre}
                        {!c.activo ? <span className="ml-1 text-xs font-normal">(inactivo)</span> : null}
                      </span>
                      {deOtraSala && marcado ? (
                        <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Se moverá a esta sala</span>
                      ) : c.sala ? (
                        <span className="shrink-0 truncate text-xs text-tinta-suave">En {c.sala.nombre}</span>
                      ) : (
                        <span className="shrink-0 text-xs text-slate-400">Sin sala</span>
                      )}
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        )
      })}
    </div>
  )
}
