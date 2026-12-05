'use client'

/**
 * Las casillas de un catalogo en la ficha del medico (programas o
 * especialidades): varias o ninguna. Si su servicio no tiene nada que ofrecer,
 * no se pinta nada y la ficha queda como siempre.
 *
 * Van plegadas ("Programas · 2 activos"): la ficha se lee de un vistazo y las
 * casillas salen solo cuando se van a tocar. El titulo dice tambien si la
 * lectura sigue en curso o fallo, para no tener que abrirla para saberlo.
 *
 * Las casillas solo aparecen con la lectura de lo guardado ya hecha: guardar
 * reemplaza el conjunto entero, y elegir sin saber lo que tenia le borraria el
 * resto (ver `lib/catalogo-del-medico/eleccion.ts`).
 */

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import type { EstadoDeLaLectura } from '@/lib/catalogo-del-medico/eleccion'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import { contarMarcados, resumenDeLaFicha, type Genero } from '@/lib/ui/resumen-plegable'

export interface TextosDeLasCasillas {
  leyenda: string
  genero: Genero
  ayuda: string
  leyendo: string
  fallo: string
}

export interface PropsDeLasCasillas {
  /** Ya filtrados con `elegibles`. */
  ofrecidos: ElementoDelCatalogo[]
  elegidos: string[]
  estado: EstadoDeLaLectura
  onReintentar: () => void
  onChange: (elegidos: string[]) => void
}

export default function CasillasDelCatalogo({ textos, ...props }: PropsDeLasCasillas & { textos: TextosDeLasCasillas }) {
  const { ofrecidos, elegidos, estado, onReintentar, onChange } = props
  if (ofrecidos.length === 0) return null
  const titulo = resumenDeLaFicha({ nombre: textos.leyenda, genero: textos.genero, estado, marcados: contarMarcados(ofrecidos, elegidos) })

  return (
    <SeccionPlegable titulo={titulo} detalle={textos.ayuda}>
      <fieldset>
        <legend className="sr-only">{textos.leyenda}</legend>
        {estado === 'lista' ? (
          <Casillas ofrecidos={ofrecidos} elegidos={elegidos} onChange={onChange} />
        ) : (
          <SinLectura estado={estado} textos={textos} onReintentar={onReintentar} />
        )}
      </fieldset>
    </SeccionPlegable>
  )
}

function Casillas({ ofrecidos, elegidos, onChange }: Pick<PropsDeLasCasillas, 'ofrecidos' | 'elegidos' | 'onChange'>) {
  function alternar(id: string, marcado: boolean) {
    onChange(marcado ? [...elegidos, id] : elegidos.filter((elegido) => elegido !== id))
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {ofrecidos.map((elemento) => (
        <label
          key={elemento.id}
          className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60"
        >
          <Casilla
            checked={elegidos.includes(elemento.id)}
            onChange={(e) => alternar(elemento.id, e.target.checked)}
          />
          <span className="min-w-0 flex-1 truncate">{elemento.nombre}</span>
          {elemento.activo ? null : <Badge tone="slate">Inactivo</Badge>}
        </label>
      ))}
    </div>
  )
}

interface DeSinLectura {
  estado: Exclude<EstadoDeLaLectura, 'lista'>
  textos: TextosDeLasCasillas
  onReintentar: () => void
}

/** Leyendo o con la lectura fallida: no se ofrece elegir, y guardar no los toca. */
function SinLectura({ estado, textos, onReintentar }: DeSinLectura) {
  if (estado === 'leyendo') {
    return (
      <p role="status" className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-500">
        {textos.leyendo}
      </p>
    )
  }
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
      <span className="text-sm text-slate-600">{textos.fallo}</span>
      <Button type="button" variant="secondary" size="sm" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  )
}
