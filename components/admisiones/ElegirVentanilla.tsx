'use client'

/**
 * Paso 2 de Admisión (SPEC-76): a qué ventanilla va la persona. Una tarjeta por
 * sala, con su piso, y adentro sus ventanillas: lo que hace cada una, cuántos
 * esperan y si alguien atiende. Tocar una la elige; se registra en el paso siguiente.
 */
import { useState } from 'react'
import { Armchair, CaretRight, CheckCircle, Headset } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/ui'
import { agruparPorPiso, nombreDelPiso } from '@/lib/pantallas/pisos'
import { ocupacionDelModulo, type DestinoDeRegistro } from '@/lib/admisiones/backend'
import ChipsDeFunciones from './ChipsDeFunciones'
import estilos from './elegir-ventanilla.module.css'

/** Hasta aquí se ven todas de una vez; con más, se puede dejar un solo piso. */
const VENTANILLAS_SIN_FILTRO = 6

const textoDelPiso = (piso: number | null) => (piso === null ? 'Sin piso' : nombreDelPiso(piso))

export default function ElegirVentanilla({
  destinos,
  elegida,
  alElegir,
}: {
  destinos: DestinoDeRegistro[]
  /** La clave de la que ya se había elegido, al volver a cambiarla. */
  elegida: string | null
  alElegir: (d: DestinoDeRegistro) => void
}) {
  const [pisoElegido, setPisoElegido] = useState<number | null>(null)
  const salas = [...new Map(destinos.map((d) => [d.sala.id, d.sala])).values()]
  const pisos = agruparPorPiso(salas)
  const filtra = pisos.length > 1 && destinos.length > VENTANILLAS_SIN_FILTRO
  // Si el piso elegido se quedó sin ventanillas, se vuelven a ver todos.
  const visibles = filtra && pisos.some((g) => g.piso === pisoElegido) ? pisos.filter((g) => g.piso === pisoElegido) : pisos

  const cuantas = (salaId: string) => destinos.filter((d) => d.sala.id === salaId).length
  /** Dos salas de una sola ventanilla van lado a lado; una suelta, a todo el ancho. */
  const enPareja = visibles.flatMap((g) => g.elementos).filter((s) => cuantas(s.id) === 1).length > 1

  return (
    <div className={cn(estilos.marco, 'space-y-4')}>
      {filtra ? (
        <div role="group" aria-label="Ver un piso" className="flex flex-wrap gap-2">
          {[{ piso: null, texto: 'Todos' }, ...pisos.filter((g) => g.piso !== null).map((g) => ({ piso: g.piso, texto: textoDelPiso(g.piso) }))].map((o) => {
            const activo = o.piso === (visibles === pisos ? null : pisoElegido)
            return (
              <button
                key={o.texto}
                type="button"
                aria-pressed={activo}
                onClick={() => setPisoElegido(o.piso)}
                className={cn(
                  'min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                  activo ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300',
                )}
              >
                {o.texto}
              </button>
            )
          })}
        </div>
      ) : null}

      <div className={cn(estilos.columnas, 'gap-4')}>
        {visibles.flatMap((g) =>
          g.elementos.map((sala) => {
            const suyas = destinos.filter((d) => d.sala.id === sala.id)
            return (
              <section
                key={sala.id}
                aria-label={`${textoDelPiso(sala.piso)}, ${sala.nombre}`}
                className={cn('min-w-0 rounded-2xl bg-slate-100/70 p-3', (suyas.length > 1 || !enPareja) && estilos.entera)}
              >
                <header className="mb-2.5 flex items-start justify-between gap-2 px-1">
                  <h4 className="flex min-w-0 items-start gap-1.5 text-sm font-semibold leading-6 text-tinta">
                    <Armchair size={16} weight="fill" className="mt-1 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="min-w-0 break-words">{sala.nombre}</span>
                  </h4>
                  <span className="shrink-0 rounded-md bg-white px-2 text-xs font-bold leading-6 text-slate-700 shadow-sm">{textoDelPiso(sala.piso)}</span>
                </header>
                <div className={cn(suyas.length > 1 ? estilos.columnas : 'grid grid-cols-1', 'gap-2.5')}>
                  {suyas.map((d) => (
                    <TarjetaDeVentanilla key={d.clave} destino={d} elegida={elegida === d.clave} onTocar={() => alElegir(d)} />
                  ))}
                </div>
              </section>
            )
          }),
        )}
      </div>
    </div>
  )
}

/** Con una API anterior no hay ventanillas: la tarjeta es la sala entera. */
function TarjetaDeVentanilla({ destino, elegida, onTocar }: { destino: DestinoDeRegistro; elegida: boolean; onTocar: () => void }) {
  const { ventanilla } = destino
  return (
    <button
      type="button"
      aria-current={elegida || undefined}
      onClick={onTocar}
      className={cn(
        'group flex min-h-[5rem] w-full min-w-0 items-center gap-3 rounded-xl border bg-white p-3.5 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        'active:border-brand-500 active:bg-brand-50',
        elegida ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 hover:border-brand-400 hover:shadow-md',
      )}
    >
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
        <Headset size={22} weight="fill" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="break-words text-base font-bold leading-6 text-tinta">{ventanilla?.nombre ?? 'Cualquier ventanilla'}</span>
        {ventanilla ? <ChipsDeFunciones funciones={ventanilla.funciones} /> : null}
        <DetalleDeLaVentanilla destino={destino} />
      </span>
      {elegida ? (
        <CheckCircle size={22} weight="fill" className="shrink-0 text-brand-600" aria-hidden="true" />
      ) : (
        <CaretRight size={18} weight="bold" className="shrink-0 text-slate-300 transition-colors group-hover:text-brand-600" aria-hidden="true" />
      )}
    </button>
  )
}

/** Cuántos esperan y si alguien atiende. */
export function DetalleDeLaVentanilla({ destino, className }: { destino: DestinoDeRegistro; className?: string }) {
  const { sala, ventanilla } = destino
  if (!ventanilla) return <span className={cn('block text-[13px] leading-5 text-slate-600', className)}>{ocupacionDelModulo(sala)}</span>
  return (
    <span className={cn('flex flex-wrap items-center gap-x-3 text-[13px] leading-5 text-slate-600', className)}>
      <span className={cn(ventanilla.esperando > 0 && 'font-semibold text-tinta')}>{ventanilla.esperando === 0 ? 'Nadie esperando' : `${ventanilla.esperando} esperando`}</span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', ventanilla.atendiendo ? 'bg-emerald-500' : 'border-2 border-slate-400')} />
        {ventanilla.atendiendo ? 'Atendiendo ahora' : 'Nadie atiende ahora'}
      </span>
    </span>
  )
}
