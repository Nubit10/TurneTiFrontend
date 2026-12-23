'use client'

/**
 * Una lista corta que se ordena (SPEC-59): arriba lo elegido, en su orden, con
 * subir, bajar y quitar; debajo, lo que se puede agregar de un toque. La usan
 * los datos del turno (Cartelera) y el texto del anuncio (Sonido y voz). Las
 * filas se deslizan a su sitio y avisan cual se señala, para resaltarla en la
 * vista previa.
 */
import { ArrowDown, ArrowUp, Plus, X } from '@phosphor-icons/react'
import { useMovimiento } from './useMovimiento'

export interface ElementoDeLaLista<T extends string> {
  id: T
  nombre: string
  detalle?: string
}

interface ListaOrdenableProps<T extends string, F extends string> {
  /** Todos los que hay, en el orden en que se ofrecen. */
  opciones: readonly ElementoDeLaLista<T>[]
  elegidos: readonly T[]
  /** `tocado`: el que se agrego o se movio; al quitar, ninguno. */
  alCambiar: (elegidos: T[], tocado?: T) => void
  /** Los que van siempre, antes de los elegidos: se ven, no se tocan. */
  fijos?: readonly ElementoDeLaLista<F>[]
  /** La fila bajo el mouse o con el foco; `null` al salir. */
  alSenalar?: (id: T | F | null) => void
  minimo?: number
  maximo?: number
}

const BOTON =
  'grid h-9 w-9 place-items-center rounded-lg text-slate-500 outline-none transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent'

export function ListaOrdenable<T extends string, F extends string = never>({ opciones, elegidos, alCambiar, fijos = [], alSenalar, minimo = 0, maximo = Infinity }: ListaOrdenableProps<T, F>) {
  const deLaLista = (id: T) => opciones.find((opcion) => opcion.id === id)
  const disponibles = opciones.filter((opcion) => !elegidos.includes(opcion.id))
  const lleno = elegidos.length >= maximo
  const lista = useMovimiento<HTMLOListElement>(elegidos.join())
  const senales = (id: T | F) => ({
    onMouseEnter: () => alSenalar?.(id),
    onMouseLeave: () => alSenalar?.(null),
    onFocus: () => alSenalar?.(id),
    onBlur: () => alSenalar?.(null),
  })

  function mover(indice: number, paso: -1 | 1) {
    const siguiente = [...elegidos]
    ;[siguiente[indice], siguiente[indice + paso]] = [siguiente[indice + paso], siguiente[indice]]
    alCambiar(siguiente, elegidos[indice])
  }

  return (
    <div>
      <ol ref={lista} className="relative divide-y divide-borde border-y border-borde">
        {fijos.map((fijo, i) => (
          <li key={fijo.id} {...senales(fijo.id)} className="flex min-h-[3.25rem] items-center gap-3 py-1.5 transition-colors hover:bg-slate-50">
            <Numero valor={i + 1} />
            <Textos nombre={fijo.nombre} detalle={fijo.detalle} />
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Siempre visible</span>
          </li>
        ))}
        {elegidos.map((id, i) => {
          const elemento = deLaLista(id)
          if (!elemento) return null
          return (
            <li key={id} data-mueve={id} {...senales(id)} className="flex min-h-[3.25rem] items-center gap-3 bg-white py-1.5 transition-colors hover:bg-slate-50">
              <Numero valor={fijos.length + i + 1} />
              <Textos nombre={elemento.nombre} detalle={elemento.detalle} />
              <span className="flex shrink-0">
                {elegidos.length > 1 ? (
                  <>
                    <button type="button" className={BOTON} disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir ${elemento.nombre}`} title="Subir">
                      <ArrowUp size={16} weight="bold" />
                    </button>
                    <button type="button" className={BOTON} disabled={i === elegidos.length - 1} onClick={() => mover(i, 1)} aria-label={`Bajar ${elemento.nombre}`} title="Bajar">
                      <ArrowDown size={16} weight="bold" />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className={BOTON}
                  disabled={elegidos.length <= minimo}
                  onClick={() => alCambiar(elegidos.filter((otro) => otro !== id))}
                  aria-label={`Quitar ${elemento.nombre}`}
                  title="Quitar"
                >
                  <X size={16} weight="bold" />
                </button>
              </span>
            </li>
          )
        })}
      </ol>
      {disponibles.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] text-tinta-suave">{lleno ? 'Límite alcanzado. Quita uno para agregar:' : 'Agregar:'}</span>
          {disponibles.map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              disabled={lleno}
              title={opcion.detalle}
              onClick={() => alCambiar([...elegidos, opcion.id], opcion.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-borde bg-white px-3 text-[13px] font-medium text-slate-700 outline-none transition-colors hover:border-brand-500 hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-borde disabled:hover:text-slate-700"
            >
              <Plus size={13} weight="bold" aria-hidden />
              {opcion.nombre}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Numero({ valor }: { valor: number }) {
  return (
    <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold tabular-nums text-brand-700">
      {valor}
    </span>
  )
}

function Textos({ nombre, detalle }: { nombre: string; detalle?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium text-tinta">{nombre}</span>
      {detalle ? <span className="block text-xs leading-4 text-tinta-suave">{detalle}</span> : null}
    </span>
  )
}
