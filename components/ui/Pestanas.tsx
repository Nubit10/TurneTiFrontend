'use client'

/**
 * Fila de pestanas accesible (patron WAI-ARIA "tabs" con activacion
 * automatica): flechas izquierda/derecha y Home/End mueven la seleccion, y
 * solo la pestana activa entra en el orden de Tab (roving tabindex) para que
 * el teclado no tenga que recorrerlas todas. La cuenta de teclas vive en
 * `lib/pestanas.ts`, probada sin React.
 */
import { useRef } from 'react'
import type { Icon } from '@phosphor-icons/react'
import { indiceTrasTecla } from '@/lib/pestanas'
import { cn } from '@/lib/ui'

export interface Pestana<T extends string> {
  id: T
  etiqueta: string
  icono: Icon
  /** null mientras carga: no se pinta el contador para no mostrar un 0 falso. */
  contador?: number | null
}

interface PestanasProps<T extends string> {
  /** Prefijo unico de la pagina para enlazar cada pestana con su panel. */
  idBase: string
  etiqueta: string
  pestanas: readonly Pestana<T>[]
  activa: T
  alCambiar: (id: T) => void
  /** Reparte las pestanas por todo el ancho (ventanas). En celular se quitan los iconos para que quepan en una linea. */
  anchoCompleto?: boolean
}

export const idDePestana = (idBase: string, id: string) => `${idBase}-pestana-${id}`
export const idDePanel = (idBase: string, id: string) => `${idBase}-panel-${id}`

/**
 * Flechas, Home y End sobre una fila de pestañas: eligen la nueva y le pasan
 * el foco. Lo comparten `Pestanas` y `PestanasDeJornada`.
 */
export function useTecladoDePestanas<T extends string>(ids: readonly T[], alCambiar: (id: T) => void, vertical = false) {
  const botones = useRef<Array<HTMLButtonElement | null>>([])

  function alTeclear(evento: React.KeyboardEvent, actual: number) {
    const siguiente = indiceTrasTecla(evento.key, actual, ids.length, vertical)
    if (siguiente === null) return
    evento.preventDefault()
    alCambiar(ids[siguiente])
    botones.current[siguiente]?.focus()
  }

  function registrar(indice: number) {
    return (boton: HTMLButtonElement | null) => {
      botones.current[indice] = boton
    }
  }

  return { alTeclear, registrar }
}

export function Pestanas<T extends string>({ idBase, etiqueta, pestanas, activa, alCambiar, anchoCompleto = false }: PestanasProps<T>) {
  const { alTeclear, registrar } = useTecladoDePestanas(
    pestanas.map((pestana) => pestana.id),
    alCambiar,
  )

  return (
    // Sin overflow a proposito: con `overflow-x-auto`, el -mb-px del subrayado
    // desbordaba un pixel hacia abajo y Windows pintaba una barra vertical
    // junto a las pestanas. Si no caben, bajan de linea.
    // Spec §3 (Terram): control segmentado gris; la activa es una pieza blanca.
    <div role="tablist" aria-label={etiqueta} className={cn('max-w-full flex-wrap gap-1 rounded-xl bg-slate-200/60 p-1', anchoCompleto ? 'flex w-full' : 'inline-flex')}>
      {pestanas.map((pestana, indice) => (
        <BotonDePestana
          key={pestana.id}
          idBase={idBase}
          pestana={pestana}
          estaActiva={pestana.id === activa}
          anchoCompleto={anchoCompleto}
          ref={registrar(indice)}
          alElegir={() => alCambiar(pestana.id)}
          alTeclear={(evento) => alTeclear(evento, indice)}
        />
      ))}
    </div>
  )
}

interface BotonDePestanaProps<T extends string> {
  idBase: string
  pestana: Pestana<T>
  estaActiva: boolean
  anchoCompleto: boolean
  ref: React.Ref<HTMLButtonElement>
  alElegir: () => void
  alTeclear: (evento: React.KeyboardEvent) => void
}

function BotonDePestana<T extends string>({ idBase, pestana, estaActiva, anchoCompleto, ref, alElegir, alTeclear }: BotonDePestanaProps<T>) {
  const Icono = pestana.icono
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      id={idDePestana(idBase, pestana.id)}
      aria-selected={estaActiva}
      aria-controls={idDePanel(idBase, pestana.id)}
      tabIndex={estaActiva ? 0 : -1}
      onClick={alElegir}
      onKeyDown={alTeclear}
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border text-sm font-medium transition-colors',
        anchoCompleto ? 'flex-auto justify-center gap-1 px-1.5 py-2 sm:flex-1 sm:gap-2 sm:px-3' : 'gap-2 px-3 py-1.5',
        estaActiva ? 'border-slate-200 bg-white text-slate-900' : 'border-transparent text-slate-500 hover:bg-white/60 hover:text-slate-900',
      )}
    >
      <Icono size={16} weight={estaActiva ? 'fill' : 'regular'} aria-hidden="true" className={cn(estaActiva && 'text-brand-700', anchoCompleto && 'hidden sm:block')} />
      {pestana.etiqueta}
      {pestana.contador === undefined || pestana.contador === null ? null : (
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums',
            estaActiva ? 'bg-slate-100 text-slate-900' : 'bg-white/70 text-slate-500',
          )}
        >
          {pestana.contador}
        </span>
      )}
    </button>
  )
}

interface PanelDePestanaProps {
  idBase: string
  id: string
  activa: string
  children: React.ReactNode
}

/**
 * El contenido de una pestana. Las inactivas quedan ocultas y no desmontadas:
 * asi el `aria-controls` de cada pestana apunta a un elemento que existe.
 */
export function PanelDePestana({ idBase, id, activa, children }: PanelDePestanaProps) {
  return (
    <div
      role="tabpanel"
      id={idDePanel(idBase, id)}
      aria-labelledby={idDePestana(idBase, id)}
      hidden={id !== activa}
      tabIndex={0}
      // Con el teclado, el foco se ve como en el resto del sistema y no con el marco negro del navegador.
      className="rounded-xl pt-5 outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
    >
      {children}
    </div>
  )
}
