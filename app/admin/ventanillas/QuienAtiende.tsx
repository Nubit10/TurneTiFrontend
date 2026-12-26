'use client'

import { Seleccion } from '@/components/admin/Campos'
import type { VentanillaDeLaPersona } from '@/lib/admisiones/modulos'
import type { Usuario } from '@/lib/usuarios/types'

export interface Personas {
  /** Las admisionistas activas; null = todavia cargan. */
  lista: readonly Usuario[] | null
  ventanillaDe: ReadonlyMap<string, VentanillaDeLaPersona>
}

/** La lista de admisionistas; junto a cada una, la ventanilla que ya tiene (elegirla la pasa a esta). */
export default function QuienAtiende({
  personas,
  valor,
  onChange,
  etiqueta,
  ventanillaId,
  sinEstas = [],
  disabled = false,
}: {
  personas: Personas
  valor: string
  onChange: (usuarioId: string) => void
  etiqueta: string
  /** La ventanilla que se edita: su persona no dice «ahora en…». */
  ventanillaId?: string
  /** Las que ya se eligieron en otra fila del mismo formulario. */
  sinEstas?: readonly string[]
  disabled?: boolean
}) {
  return (
    <Seleccion aria-label={etiqueta} value={valor} onChange={(e) => onChange(e.target.value)} disabled={disabled || personas.lista === null}>
      <option value="">{personas.lista === null ? 'Cargando…' : 'Sin asignar'}</option>
      {(personas.lista ?? [])
        .filter((p) => p.id === valor || !sinEstas.includes(p.id))
        .map((p) => {
          const otra = personas.ventanillaDe.get(p.id)
          return (
            <option key={p.id} value={p.id}>
              {otra && otra.ventanilla.id !== ventanillaId ? `${p.nombre} (ahora en ${otra.ventanilla.nombre}, ${otra.sala.nombre})` : p.nombre}
            </option>
          )
        })}
    </Seleccion>
  )
}
