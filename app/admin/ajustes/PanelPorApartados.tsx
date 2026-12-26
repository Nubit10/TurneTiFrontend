'use client'

/**
 * El panel de una pestaña de Ajustes con varios apartados (SPEC-59): arriba, los
 * apartados en fila, cada uno con como esta hoy; debajo, UNO a la vez a la
 * izquierda y el resultado a la derecha, siempre a la vista. Una sola
 * superficie con lineas: nada de recuadros dentro de recuadros. Con la guia
 * abierta, una franja explica para que sirve el apartado y lleva al siguiente.
 */
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Info, X, type Icon } from '@phosphor-icons/react'
import { idDePanel, idDePestana, useTecladoDePestanas } from '@/components/ui/Pestanas'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/ui'

export interface Apartado<T extends string> {
  id: T
  etiqueta: string
  icono: Icon
  /** Como esta hoy, en dos o tres palabras. */
  resumen: string
  /** Para que sirve: lo que dice la guia. */
  guia: string
  /** Un punto ambar (sin guardar) o rojo (no deja guardar). */
  marca?: 'cambiado' | 'problema' | null
}

interface PanelPorApartadosProps<T extends string> {
  idBase: string
  etiqueta: string
  apartados: readonly Apartado<T>[]
  activo: T
  alCambiar: (id: T) => void
  /** La guia, si esta abierta: como cerrarla. */
  alCerrarGuia: (() => void) | null
  /** La columna derecha: como queda lo que se configura. */
  resultado: ReactNode
  children: ReactNode
}

export function PanelPorApartados<T extends string>({ idBase, etiqueta, apartados, activo, alCambiar, alCerrarGuia, resultado, children }: PanelPorApartadosProps<T>) {
  const { alTeclear, registrar } = useTecladoDePestanas(
    apartados.map((apartado) => apartado.id),
    alCambiar,
  )
  return (
    <section className="overflow-hidden rounded-2xl border border-borde bg-superficie">
      <div role="tablist" aria-label={etiqueta} className={cn('grid grid-cols-2 border-b border-borde', COLUMNAS[apartados.length])}>
        {apartados.map((apartado, indice) => {
          const elegido = apartado.id === activo
          const Icono = apartado.icono
          return (
            <button
              key={apartado.id}
              ref={registrar(indice)}
              type="button"
              role="tab"
              id={idDePestana(idBase, apartado.id)}
              aria-controls={idDePanel(idBase, activo)}
              aria-selected={elegido}
              tabIndex={elegido ? 0 : -1}
              onClick={() => alCambiar(apartado.id)}
              onKeyDown={(evento) => alTeclear(evento, indice)}
              className={cn(
                'relative flex min-w-0 items-center gap-3 px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-5',
                elegido ? 'bg-white' : 'bg-slate-50/70 hover:bg-slate-100/70',
              )}
            >
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors', elegido ? 'bg-brand-600 text-white' : 'bg-white text-slate-500 ring-1 ring-borde')}>
                <Icono size={19} weight={elegido ? 'fill' : 'regular'} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('flex items-center gap-1.5 text-sm font-semibold', elegido ? 'text-tinta' : 'text-slate-700')}>
                  {apartado.etiqueta}
                  {apartado.marca ? (
                    <span
                      role="img"
                      aria-label={apartado.marca === 'problema' ? 'Tiene un problema' : 'Sin guardar'}
                      className={cn('h-1.5 w-1.5 rounded-full', apartado.marca === 'problema' ? 'bg-red-500' : 'bg-amber-500')}
                    />
                  ) : null}
                </span>
                <span className="block text-xs leading-4 text-tinta-suave">{apartado.resumen}</span>
              </span>
              {/* La raya del elegido, sobre el borde de la fila. */}
              {elegido ? <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-brand-600" /> : null}
            </button>
          )
        })}
      </div>
      {alCerrarGuia ? <FranjaDeLaGuia apartados={apartados} activo={activo} alCambiar={alCambiar} alCerrar={alCerrarGuia} /> : null}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div role="tabpanel" id={idDePanel(idBase, activo)} aria-labelledby={idDePestana(idBase, activo)} className="min-w-0 p-5 sm:p-6">
          {children}
        </div>
        <aside className="min-w-0 border-t border-borde bg-canvas p-5 sm:p-6 lg:border-l lg:border-t-0">{resultado}</aside>
      </div>
    </section>
  )
}

/** Una columna por apartado: escritas enteras para que Tailwind las encuentre. */
const COLUMNAS: Record<number, string> = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }

/** La guia: el apartado abierto, para que sirve, y anterior / siguiente. No tapa nada. */
function FranjaDeLaGuia<T extends string>({ apartados, activo, alCambiar, alCerrar }: Pick<PanelPorApartadosProps<T>, 'apartados' | 'activo' | 'alCambiar'> & { alCerrar: () => void }) {
  const indice = Math.max(
    0,
    apartados.findIndex((apartado) => apartado.id === activo),
  )
  const actual = apartados[indice]
  const esElUltimo = indice === apartados.length - 1
  return (
    <div role="note" aria-label="Guía" className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-borde bg-brand-50 px-5 py-3 sm:px-6">
      <Info size={22} weight="fill" aria-hidden className="shrink-0 text-brand-600" />
      <p aria-live="polite" className="min-w-0 flex-1 basis-64 text-[13px] leading-5 text-slate-700">
        <span className="font-semibold text-tinta">
          {indice + 1} de {apartados.length}. {actual.etiqueta}:
        </span>{' '}
        {actual.guia}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={indice === 0} onClick={() => alCambiar(apartados[indice - 1].id)}>
          <ArrowLeft size={14} weight="bold" />
          Anterior
        </Button>
        {esElUltimo ? (
          <Button type="button" size="sm" onClick={alCerrar}>
            Terminar
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={() => alCambiar(apartados[indice + 1].id)}>
            Siguiente
            <ArrowRight size={14} weight="bold" />
          </Button>
        )}
        <button type="button" onClick={alCerrar} aria-label="Cerrar la guía" title="Cerrar la guía" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 outline-none transition-colors hover:bg-white hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500">
          <X size={16} weight="bold" />
        </button>
      </div>
    </div>
  )
}

/** Lo que se configura en un apartado: una pregunta, una linea de ayuda y sus campos. */
export function BloqueDeApartado({ titulo, detalle, accion, children, className }: { titulo: string; detalle?: ReactNode; accion?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cn('border-borde [&+&]:mt-6 [&+&]:border-t [&+&]:pt-6', className)}>
      <div className={cn('flex items-start justify-between gap-4', children ? 'mb-4' : null)}>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-tinta">{titulo}</h3>
          {detalle ? <p className="mt-0.5 text-[13px] leading-5 text-tinta-suave">{detalle}</p> : null}
        </div>
        {accion ? <div className="shrink-0">{accion}</div> : null}
      </div>
      {children}
    </section>
  )
}

/** Una lista larga: toma el alto que queda en la ventana y se desplaza en su sitio, sin alargar la pagina. */
export function ListaConDesplazamiento({ children }: { children: ReactNode }) {
  return <ul className="max-h-[max(12rem,calc(100vh-41rem))] divide-y divide-borde overflow-y-auto border-y border-borde pr-2">{children}</ul>
}

/** Un aviso corto con, si hace falta, el boton que lo resuelve. */
export function NotaDeApartado({ children, accion, className }: { children: ReactNode; accion?: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-l-[3px] border-amber-400 bg-amber-50/70 py-2.5 pl-3.5 pr-3 text-[13px] leading-5 text-amber-900', className)}>
      <span className="min-w-0 flex-1 basis-52">{children}</span>
      {accion}
    </div>
  )
}
