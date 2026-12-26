'use client'

/**
 * Paso 2 de Admisión (SPEC-76): a qué ventanilla va la persona. Una tarjeta por
 * sala, con su piso, y adentro sus ventanillas: lo que hace cada una, cuántos
 * esperan y si alguien atiende. Tocar una la elige; quien lo usa la registra.
 */
import { useState } from 'react'
import { Armchair, CaretRight, CircleNotch, Headset } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/ui'
import { agruparPorPiso, nombreDelPiso } from '@/lib/pantallas/pisos'
import { ocupacionDelModulo, type DestinoDeRegistro } from '@/lib/admisiones/backend'
import ChipsDeFunciones from './ChipsDeFunciones'

/** Hasta aquí se ven todas de una vez; con más, se puede dejar un solo piso. */
const VENTANILLAS_SIN_FILTRO = 6

const textoDelPiso = (piso: number | null) => (piso === null ? 'Sin piso' : nombreDelPiso(piso))

export default function ElegirVentanilla({
  destinos,
  registrando,
  deshabilitado,
  alElegir,
}: {
  destinos: DestinoDeRegistro[]
  /** La clave de la que se está registrando. */
  registrando: string | null
  deshabilitado: boolean
  alElegir: (d: DestinoDeRegistro) => void
}) {
  const [pisoElegido, setPisoElegido] = useState<number | null>(null)
  const salas = [...new Map(destinos.map((d) => [d.sala.id, d.sala])).values()]
  const pisos = agruparPorPiso(salas)
  const filtra = pisos.length > 1 && destinos.length > VENTANILLAS_SIN_FILTRO
  // Si el piso elegido se quedó sin ventanillas, se vuelven a ver todos.
  const visibles = filtra && pisos.some((g) => g.piso === pisoElegido) ? pisos.filter((g) => g.piso === pisoElegido) : pisos

  return (
    <div className="space-y-4">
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {visibles.flatMap((g) =>
          g.elementos.map((sala) => {
            const suyas = destinos.filter((d) => d.sala.id === sala.id)
            return (
              <section
                key={sala.id}
                aria-label={`${textoDelPiso(sala.piso)}, ${sala.nombre}`}
                className={cn('min-w-0 rounded-2xl bg-slate-100/70 p-3', suyas.length > 1 && 'sm:col-span-2')}
              >
                <header className="mb-2.5 flex items-start justify-between gap-2 px-1">
                  <h4 className="flex min-w-0 items-start gap-1.5 text-sm font-semibold leading-6 text-tinta">
                    <Armchair size={16} weight="fill" className="mt-1 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="min-w-0 break-words">{sala.nombre}</span>
                  </h4>
                  <span className="shrink-0 rounded-md bg-white px-2 text-xs font-bold leading-6 text-slate-700 shadow-sm">{textoDelPiso(sala.piso)}</span>
                </header>
                <div className={cn('grid grid-cols-1 gap-2.5', suyas.length > 1 && 'sm:grid-cols-2')}>
                  {suyas.map((d) => (
                    <TarjetaDeVentanilla key={d.clave} destino={d} registrando={registrando === d.clave} deshabilitada={deshabilitado} onTocar={() => alElegir(d)} />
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
function TarjetaDeVentanilla({ destino, registrando, deshabilitada, onTocar }: { destino: DestinoDeRegistro; registrando: boolean; deshabilitada: boolean; onTocar: () => void }) {
  const { sala, ventanilla } = destino
  return (
    <button
      type="button"
      aria-busy={registrando || undefined}
      disabled={deshabilitada}
      onClick={onTocar}
      className={cn(
        'group flex min-h-[5rem] w-full min-w-0 items-center gap-3 rounded-xl border bg-white p-3.5 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        registrando ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 enabled:hover:border-brand-400 enabled:hover:shadow-md',
        deshabilitada && !registrando && 'opacity-60',
      )}
    >
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-enabled:group-hover:bg-brand-600 group-enabled:group-hover:text-white">
        <Headset size={22} weight="fill" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="break-words text-base font-bold leading-6 text-tinta">{ventanilla?.nombre ?? 'Cualquier ventanilla'}</span>
        {ventanilla ? <ChipsDeFunciones funciones={ventanilla.funciones} /> : null}
        {ventanilla ? (
          <span className="flex flex-wrap items-center gap-x-3 text-[13px] leading-5 text-slate-600">
            <span className={cn(ventanilla.esperando > 0 && 'font-semibold text-tinta')}>{ventanilla.esperando === 0 ? 'Nadie esperando' : `${ventanilla.esperando} esperando`}</span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', ventanilla.atendiendo ? 'bg-emerald-500' : 'border-2 border-slate-400')} />
              {ventanilla.atendiendo ? 'Atendiendo ahora' : 'Nadie atiende ahora'}
            </span>
          </span>
        ) : (
          <span className="text-[13px] leading-5 text-slate-600">{ocupacionDelModulo(sala)}</span>
        )}
      </span>
      {registrando ? (
        <CircleNotch size={20} weight="bold" className="shrink-0 animate-spin text-brand-600" aria-label="Registrando" />
      ) : (
        <CaretRight size={18} weight="bold" className="shrink-0 text-slate-300 transition-colors group-enabled:group-hover:text-brand-600" aria-hidden="true" />
      )}
    </button>
  )
}
