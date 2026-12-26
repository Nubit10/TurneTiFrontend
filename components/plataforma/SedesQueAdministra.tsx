'use client'

/** Las sedes de un administrador: todas, tambien las que se abran despues, o las que se marquen (SPEC-79). */
import { Casilla } from '@/components/ui/casilla'
import { OpcionesEnTarjetas } from './formularios'

export interface Alcance {
  todas: boolean
  ids: string[]
}

/** Sin ninguna marcada no se guarda. */
export const sinSedes = (a: Alcance) => !a.todas && !a.ids.length
/** Como lo recibe el Backend: una de las dos. */
export const cuerpoDelAlcance = (a: Alcance) => (a.todas ? { allSites: true } : { siteIds: a.ids })
export const mismoAlcance = (a: Alcance, b: Alcance) => a.todas === b.todas && (a.todas || (a.ids.length === b.ids.length && a.ids.every((id) => b.ids.includes(id))))

/** Una lista de casillas con su detalle; tocar la fila la marca. */
export function ListaDeCasillas({ etiqueta, opciones, marcadas, alCambiar }: { etiqueta: string; opciones: readonly { id: string; titulo: string; detalle?: string }[]; marcadas: readonly string[]; alCambiar: (marcadas: string[]) => void }) {
  return (
    <ul aria-label={etiqueta} className="custom-scrollbar max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
      {opciones.map((o) => (
        <li key={o.id}>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-2 transition-colors hover:bg-slate-50">
            <Casilla checked={marcadas.includes(o.id)} onChange={(e) => alCambiar(e.target.checked ? [...marcadas, o.id] : marcadas.filter((id) => id !== o.id))} />
            <span className="min-w-0 break-words text-sm font-medium text-slate-900">
              {o.titulo}
              {o.detalle ? <span className="block text-xs font-normal leading-5 text-slate-500">{o.detalle}</span> : null}
            </span>
          </label>
        </li>
      ))}
    </ul>
  )
}

export function SedesQueAdministra({ sedes, valor, alCambiar }: { sedes: readonly { id: string; name: string; city: string | null; isActive: boolean }[]; valor: Alcance; alCambiar: (valor: Alcance) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-medium text-slate-700">Sedes que administra</p>
      <OpcionesEnTarjetas
        etiqueta="Sedes que administra"
        opciones={[
          { valor: 'TODAS', titulo: 'Todas las sedes', detalle: 'También las que se abran después' },
          { valor: 'ESTAS', titulo: 'Solo las que marque', detalle: 'Una o varias' },
        ]}
        valor={valor.todas ? 'TODAS' : 'ESTAS'}
        alElegir={(cual) => alCambiar({ ...valor, todas: cual === 'TODAS' })}
      />
      {valor.todas ? null : (
        <>
          <ListaDeCasillas
            etiqueta="Sedes"
            opciones={sedes.map((s) => ({ id: s.id, titulo: s.name, detalle: [s.city, s.isActive ? null : 'Apagada'].filter(Boolean).join(' · ') || undefined }))}
            marcadas={valor.ids}
            alCambiar={(ids) => alCambiar({ ...valor, ids })}
          />
          {valor.ids.length ? null : (
            <p role="status" className="text-xs font-medium text-amber-800">
              Marca al menos una.
            </p>
          )}
        </>
      )}
    </div>
  )
}
