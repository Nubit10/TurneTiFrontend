'use client'

/**
 * Una sala como tarjeta (SPEC-34): nombre, piso, "N televisores · M en línea",
 * editar, menu con "Aplicar diseño a toda la sala" y "Borrar sala", y dentro
 * sus televisores dibujados y la tarjeta punteada "+ Nuevo televisor".
 *
 * ARRASTRAR (nativo del navegador, sin librerias): la sala se arrastra por su
 * asa ⠿ para reordenar las salas; un televisor se suelta sobre otro para
 * ponerse en su lugar (misma sala: reordenar; otra sala: moverlo) o en el
 * fondo de una sala para ir al final.
 */
import { useState, type DragEvent } from 'react'
import { DotsSixVertical, DotsThree, PencilSimple, Plus, Stack, Trash } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/ui'
import { NO_MUESTRA_NADA, loQueMuestraEnPalabras, nombresDeLosLugares, type LugarQueLlama } from '@/lib/pantallas/que-muestra'
import type { Sala, TelevisorDeLaSala } from '@/lib/pantallas/salas-del-backend'
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import TarjetaDelTelevisor, { muestrasDe } from './TelevisorDibujado'

/** Lo que viaja al arrastrar. */
export type Arrastrado = { tipo: 'sala'; salaId: string } | { tipo: 'televisor'; televisorId: string; salaId: string }

interface Props {
  sala: Sala
  /** Los consultorios y las ventanillas del negocio, para decir qué muestra cada televisor. */
  lugares: readonly LugarQueLlama[]
  /** La galeria del negocio, para la vista previa de cada televisor (null = cargando). */
  galeria: ElementoDeGaleria[] | null
  arrastrado: Arrastrado | null
  setArrastrado: (a: Arrastrado | null) => void
  alSoltarSala: (destinoSalaId: string) => void
  /** `antesDe` = id del televisor sobre el que se solto; null = al final. */
  alSoltarTelevisor: (destinoSalaId: string, antesDe: string | null) => void
  alEditar: () => void
  alBorrar: () => void
  alAplicarDiseno: () => void
  /** «Vincular televisor» (SPEC-40): lo crea con el codigo que muestra el aparato. */
  alVincularTelevisor: () => void
  alAbrirTelevisor: (t: TelevisorDeLaSala) => void
  /** Un televisor sin aparato (o «Cambiar aparato»): le conecta el del codigo. */
  alVincularAparato: (t: TelevisorDeLaSala) => void
  /** Abre «Qué muestra» de ese televisor. */
  alCambiarQueMuestra: (t: TelevisorDeLaSala) => void
}

export default function TarjetaDeSala(props: Props) {
  const { sala, arrastrado, setArrastrado } = props
  const [encima, setEncima] = useState(false)
  const enLinea = sala.televisores.filter((t) => t.enLinea).length
  const cuantos = sala.televisores.length

  const aceptar = (e: DragEvent) => {
    if (!arrastrado) return
    e.preventDefault()
    setEncima(true)
  }
  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setEncima(false)
    if (!arrastrado) return
    if (arrastrado.tipo === 'sala') props.alSoltarSala(sala.id)
    else props.alSoltarTelevisor(sala.id, null)
    setArrastrado(null)
  }

  return (
    <section
      id={`sala-${sala.id}`}
      aria-label={sala.nombre}
      onDragOver={aceptar}
      onDragLeave={() => setEncima(false)}
      onDrop={soltar}
      className={cn(
        'rounded-2xl border bg-superficie transition-colors',
        encima ? 'border-brand-400 bg-brand-50/40' : 'border-borde',
        arrastrado?.tipo === 'sala' && arrastrado.salaId === sala.id && 'opacity-50',
      )}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-borde px-4 py-3">
        <span
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', sala.id)
            setArrastrado({ tipo: 'sala', salaId: sala.id })
          }}
          onDragEnd={() => setArrastrado(null)}
          title="Arrastra para cambiar el orden de las salas"
          aria-label={`Mover la sala ${sala.nombre}`}
          className="cursor-grab rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
        >
          <DotsSixVertical size={20} weight="bold" />
        </span>
        <h3 className="min-w-0 truncate text-base font-bold text-tinta">{sala.nombre}</h3>
        {sala.piso ? <Badge tone="slate">{sala.piso}</Badge> : null}
        <span className="text-sm text-tinta-suave">
          {cuantos === 1 ? '1 televisor' : `${cuantos} televisores`} · {enLinea} en línea
        </span>
        {sala.admisionesEsperando > 0 ? (
          <Badge tone="blue">{sala.admisionesEsperando === 1 ? '1 esperando' : `${sala.admisionesEsperando} esperando`}</Badge>
        ) : null}
        <span className="ml-auto flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={props.alEditar} aria-label={`Editar la sala ${sala.nombre}`}>
            <PencilSimple size={18} />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={`Más acciones de ${sala.nombre}`}>
                <DotsThree size={20} weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-1">
              <button
                type="button"
                disabled={cuantos === 0}
                onClick={props.alAplicarDiseno}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40"
              >
                <Stack size={16} /> Aplicar diseño a toda la sala
              </button>
              <button
                type="button"
                disabled={cuantos > 0}
                title={cuantos > 0 ? 'Primero borra o mueve sus televisores' : undefined}
                onClick={props.alBorrar}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash size={16} /> Borrar sala
              </button>
              {cuantos > 0 ? <p className="px-3 pb-2 text-xs text-tinta-suave">Para borrarla, primero borra o mueve sus televisores.</p> : null}
            </PopoverContent>
          </Popover>
        </span>
      </header>
      <ul className="flex flex-wrap gap-x-6 gap-y-5 p-5">
        {sala.televisores.map((t) => (
          <TelevisorArrastrable key={t.id} {...props} televisor={t} />
        ))}
        <li>
          <button
            type="button"
            onClick={props.alVincularTelevisor}
            className="flex h-full min-h-[196px] w-[252px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-800"
          >
            <Plus size={22} weight="bold" aria-hidden />
            Vincular televisor
            <span className="max-w-[200px] text-center text-xs font-medium text-slate-500">Con el código que muestra el televisor</span>
          </button>
        </li>
      </ul>
      {cuantos > 0 ? <QueMuestraCadaUno televisores={sala.televisores} lugares={props.lugares} alCambiar={props.alCambiarQueMuestra} /> : null}
    </section>
  )
}

/** Solo informa: lo que muestra se decide en cada televisor (SPEC-73). */
function QueMuestraCadaUno({ televisores, lugares, alCambiar }: { televisores: readonly TelevisorDeLaSala[]; lugares: readonly LugarQueLlama[]; alCambiar: (t: TelevisorDeLaSala) => void }) {
  return (
    <section aria-label="Qué muestra cada televisor" className="border-t border-borde px-5 py-4">
      <h4 className="text-sm font-semibold text-tinta">Qué muestra cada televisor</h4>
      <ul className="mt-1 divide-y divide-borde">
        {televisores.map((t) => {
          const suyos = new Set(t.lugarIds)
          const nombres = nombresDeLosLugares(lugares.filter((l) => suyos.has(l.id)))
          // Con el catálogo aún sin cargar se dicen las cantidades, no una lista a medias.
          const completo = lugares.filter((l) => suyos.has(l.id)).length === suyos.size
          const texto = t.publicidad ? 'Solo publicidad: no muestra turnos.' : suyos.size === 0 ? `${NO_MUESTRA_NADA}.` : completo ? nombres.join(' · ') : loQueMuestraEnPalabras(t.lugarIds, lugares)
          return (
            <li key={t.id} className="flex items-start gap-3 py-2 text-sm">
              <p className="min-w-0 flex-1 break-words leading-6 sm:flex sm:gap-3">
                <span className="block font-semibold text-tinta sm:w-44 sm:shrink-0">{t.nombre}</span>
                <span className={cn('block min-w-0', !t.publicidad && suyos.size === 0 ? 'text-amber-800' : 'text-slate-600')}>{texto}</span>
              </p>
              {t.publicidad ? null : (
                <button
                  type="button"
                  onClick={() => alCambiar(t)}
                  aria-label={`Cambiar lo que muestra ${t.nombre}`}
                  className="-my-1 min-h-9 shrink-0 rounded-lg px-2.5 font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  Cambiar
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function TelevisorArrastrable({ televisor, sala, lugares, galeria, arrastrado, setArrastrado, alSoltarTelevisor, alAbrirTelevisor, alVincularAparato }: Props & { televisor: TelevisorDeLaSala }) {
  const [encima, setEncima] = useState(false)
  const esEste = arrastrado?.tipo === 'televisor' && arrastrado.televisorId === televisor.id
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', televisor.id)
        setArrastrado({ tipo: 'televisor', televisorId: televisor.id, salaId: sala.id })
      }}
      onDragEnd={() => setArrastrado(null)}
      onDragOver={(e) => {
        if (arrastrado?.tipo !== 'televisor' || esEste) return
        e.preventDefault()
        e.stopPropagation()
        setEncima(true)
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        if (arrastrado?.tipo !== 'televisor' || esEste) return
        e.preventDefault()
        e.stopPropagation()
        setEncima(false)
        alSoltarTelevisor(sala.id, televisor.id)
        setArrastrado(null)
      }}
      className={cn('relative cursor-grab rounded-2xl active:cursor-grabbing', esEste && 'opacity-40', encima && 'before:absolute before:-left-3.5 before:top-0 before:h-full before:w-1 before:rounded-full before:bg-brand-500')}
    >
      <TarjetaDelTelevisor
        televisor={televisor}
        queMuestra={loQueMuestraEnPalabras(televisor.lugarIds, lugares)}
        muestras={muestrasDe(televisor.contenido, galeria)}
        alAbrir={() => alAbrirTelevisor(televisor)}
        alVincularAparato={() => alVincularAparato(televisor)}
      />
    </li>
  )
}
