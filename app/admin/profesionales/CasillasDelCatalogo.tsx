'use client'

/**
 * Las casillas de un catalogo en la ficha del medico (programas o
 * especialidades): varias o ninguna. Si su servicio no tiene nada que ofrecer,
 * no se pinta nada y la ficha queda como siempre.
 *
 * Cada catalogo es una tarjeta con su lista (SPEC-07 T-07.11): una fila por
 * opcion, todas del mismo ancho, y se marca tocando cualquier parte de la fila.
 * Las pastillas sueltas de antes quedaban de tamaños distintos y sin orden.
 * Bajo el titulo va la cuenta; con muchas opciones sale un buscador.
 *
 * Las casillas solo aparecen con la lectura de lo guardado ya hecha: guardar
 * reemplaza el conjunto entero, y elegir sin saber lo que tenia le borraria el
 * resto (ver `lib/catalogo-del-medico/eleccion.ts`).
 */

import { useId, useState } from 'react'
import type { Icon } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import type { EstadoDeLaLectura } from '@/lib/catalogo-del-medico/eleccion'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import { nombreComparable } from '@/lib/catalogo-del-medico/nombres'
import { contarMarcados, resumenDeLaFicha, type Genero } from '@/lib/ui/resumen-plegable'
import { cn } from '@/lib/utils'

/** Desde aqui la lista ya no se lee de un vistazo. */
const CON_BUSCADOR_DESDE = 8

export interface TextosDeLasCasillas {
  leyenda: string
  genero: Genero
  icono: Icon
  /** Lo que atiende sin marcar nada. */
  sinMarcar?: string
  buscar: string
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
  const idTitulo = useId()
  if (ofrecidos.length === 0) return null
  const marcados = contarMarcados(ofrecidos, elegidos)
  const Icono = textos.icono

  return (
    <div role="group" aria-labelledby={idTitulo} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <Icono size={20} aria-hidden="true" className="shrink-0 text-brand-600" />
        <div className="min-w-0">
          <h4 id={idTitulo} className="text-sm font-semibold text-tinta">
            {textos.leyenda}
          </h4>
          <p aria-live="polite" className={cn('text-xs leading-5', marcados > 0 ? 'font-medium text-brand-700' : 'text-slate-500')}>
            {resumenDeLaFicha({ genero: textos.genero, estado, marcados, total: ofrecidos.length, sinMarcar: textos.sinMarcar })}
          </p>
        </div>
      </div>
      {estado === 'lista' ? (
        <Casillas ofrecidos={ofrecidos} elegidos={elegidos} onChange={onChange} buscar={textos.buscar} />
      ) : (
        <SinLectura estado={estado} textos={textos} onReintentar={onReintentar} />
      )}
    </div>
  )
}

type PropsDeLaLista = Pick<PropsDeLasCasillas, 'ofrecidos' | 'elegidos' | 'onChange'> & { buscar: string }

function Casillas({ ofrecidos, elegidos, onChange, buscar }: PropsDeLaLista) {
  const [texto, setTexto] = useState('')
  const buscado = nombreComparable(texto)
  const visibles = buscado ? ofrecidos.filter((e) => nombreComparable(e.nombre).includes(buscado)) : ofrecidos

  function alternar(id: string, marcado: boolean) {
    onChange(marcado ? [...elegidos, id] : elegidos.filter((elegido) => elegido !== id))
  }

  return (
    <>
      {ofrecidos.length >= CON_BUSCADOR_DESDE ? (
        <div className="border-b border-slate-100 p-2">
          <Entrada
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            // Dentro del formulario, Enter guardaria la ficha a mitad de la busqueda.
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault()
            }}
            placeholder={buscar}
            aria-label={buscar}
          />
        </div>
      ) : null}
      <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
        {visibles.map((elemento) => (
          <li key={elemento.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50 has-[:checked]:bg-brand-50 has-[:checked]:font-medium has-[:checked]:text-brand-700">
              <Casilla checked={elegidos.includes(elemento.id)} onChange={(e) => alternar(elemento.id, e.target.checked)} />
              {/* Se guardan como se escribieron ("nutricion"): aqui, al menos, con mayuscula inicial. */}
              <span className="block min-w-0 flex-1 break-words first-letter:uppercase">{elemento.nombre}</span>
              {elemento.activo ? null : <Badge tone="slate">Inactivo</Badge>}
            </label>
          </li>
        ))}
        {visibles.length === 0 ? <li className="px-4 py-3 text-sm text-slate-500">Nada coincide con la búsqueda.</li> : null}
      </ul>
    </>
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
      <p role="status" className="px-4 py-3 text-sm text-slate-500">
        {textos.leyendo}
      </p>
    )
  }
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <span className="text-sm text-slate-600">{textos.fallo}</span>
      <Button type="button" variant="secondary" size="sm" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  )
}
