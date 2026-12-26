'use client'

/**
 * Un piso como tarjeta (SPEC-74): arriba sus salas de espera, cada una con los
 * consultorios y las ventanillas que llaman en ella y los televisores donde se
 * ve; abajo todos los televisores del piso.
 *
 * ARRASTRAR (nativo del navegador, sin librerias): una sala se suelta sobre
 * otra del mismo piso, y un televisor sobre otro del mismo piso, para ponerse en
 * su lugar. Cambiar de piso se hace al editar.
 */
import { useState, type DragEvent } from 'react'
import { Buildings, DotsSixVertical, DotsThree, PencilSimple, Plus, Stack, Television, Trash, WarningCircle } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import { nombreDelPiso } from '@/lib/pantallas/pisos'
import { enumerar, loQueHayEnPalabras, loQueMuestraEnPalabras, lugaresDeLaSala } from '@/lib/pantallas/que-muestra'
import type { Sala, TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import TarjetaDelTelevisor, { muestrasDe } from './TelevisorDibujado'

/** Lo que viaja al arrastrar; solo se suelta en su mismo piso. */
export interface Arrastrado {
  tipo: 'sala' | 'televisor'
  id: string
  piso: number
}

interface Props {
  piso: number
  salas: readonly Sala[]
  televisores: readonly TelevisorDelPiso[]
  /** La galeria del negocio, para la vista previa de cada televisor (null = cargando). */
  galeria: ElementoDeGaleria[] | null
  arrastrado: Arrastrado | null
  setArrastrado: (a: Arrastrado | null) => void
  /** Soltaron lo arrastrado en el lugar de `antesDe`. */
  alSoltar: (antesDe: string) => void
  alCrearSala: () => void
  alEditarSala: (sala: Sala) => void
  alBorrarSala: (sala: Sala) => void
  alAplicarDiseno: () => void
  /** «Vincular televisor» (SPEC-40): lo crea con el codigo que muestra el aparato. */
  alVincularTelevisor: () => void
  alAbrirTelevisor: (t: TelevisorDelPiso) => void
  /** Un televisor sin aparato (o «Cambiar aparato»): le conecta el del codigo. */
  alVincularAparato: (t: TelevisorDelPiso) => void
}

const cuantos = (n: number, uno: string, varios: string) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`)

export default function TarjetaDelPiso(props: Props) {
  const { piso, salas, televisores } = props
  const enLinea = televisores.filter((t) => t.enLinea).length
  return (
    <section id={`piso-${piso}`} aria-label={nombreDelPiso(piso)} className="scroll-mt-24 rounded-2xl border border-borde bg-superficie shadow-sm">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-borde px-4 py-3.5 sm:px-5">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
          <Buildings size={20} weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-6 text-tinta">{nombreDelPiso(piso)}</h3>
          <p className="text-[13px] leading-5 text-tinta-suave">
            {[cuantos(salas.length, 'sala de espera', 'salas de espera'), cuantos(televisores.length, 'televisor', 'televisores'), ...(televisores.length ? [`${enLinea} en línea`] : [])].join(' · ')}
          </p>
        </div>
        {televisores.length > 1 ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={`Más acciones del ${nombreDelPiso(piso)}`}>
                <DotsThree size={20} weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-1">
              <button type="button" onClick={props.alAplicarDiseno} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-slate-100">
                <Stack size={16} /> Aplicar un diseño a todo el piso
              </button>
            </PopoverContent>
          </Popover>
        ) : null}
      </header>

      <div className="space-y-6 p-4 sm:p-5">
        <div>
          <Titulo>Salas de espera</Titulo>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {salas.map((sala) => (
              <SalaDelPiso key={sala.id} {...props} sala={sala} />
            ))}
            <li>
              <BotonDeAgregar onClick={props.alCrearSala} className="min-h-[7.5rem] w-full" titulo="Nueva sala de espera" />
            </li>
          </ul>
        </div>
        <div>
          <Titulo>Televisores</Titulo>
          <ul className="flex flex-wrap gap-4">
            {televisores.map((t) => (
              <TelevisorArrastrable key={t.id} {...props} televisor={t} />
            ))}
            <li className="w-full sm:w-[252px]">
              <BotonDeAgregar onClick={props.alVincularTelevisor} className="min-h-[7.5rem] w-full sm:min-h-[196px]" titulo="Vincular televisor" ayuda="Con el código que muestra el televisor" />
            </li>
          </ul>
        </div>
      </div>
    </section>
  )
}

function Titulo({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-2.5 text-sm font-semibold text-slate-700">{children}</h4>
}

function BotonDeAgregar({ onClick, titulo, ayuda, className }: { onClick: () => void; titulo: string; ayuda?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 px-4 text-sm font-semibold text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/40',
        className,
      )}
    >
      <Plus size={20} weight="bold" aria-hidden />
      {titulo}
      {ayuda ? <span className="max-w-[200px] text-center text-xs font-medium text-slate-500">{ayuda}</span> : null}
    </button>
  )
}

/** Soltar sobre otro del mismo tipo y del mismo piso. */
function useSoltarAqui(tipo: Arrastrado['tipo'], id: string, { piso, arrastrado, setArrastrado, alSoltar }: Props) {
  const [encima, setEncima] = useState(false)
  const esEste = arrastrado?.tipo === tipo && arrastrado.id === id
  const cabe = arrastrado?.tipo === tipo && arrastrado.piso === piso && !esEste
  return {
    encima: encima && cabe,
    esEste,
    levantar: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', id)
      setArrastrado({ tipo, id, piso })
    },
    soltarlo: () => setArrastrado(null),
    destino: {
      onDragOver: (e: DragEvent) => {
        if (!cabe) return
        e.preventDefault()
        setEncima(true)
      },
      onDragLeave: () => setEncima(false),
      onDrop: (e: DragEvent) => {
        setEncima(false)
        if (!cabe) return
        e.preventDefault()
        alSoltar(id)
        setArrastrado(null)
      },
    },
  }
}

function SalaDelPiso({ sala, ...props }: Props & { sala: Sala }) {
  const { encima, esEste, levantar, soltarlo, destino } = useSoltarAqui('sala', sala.id, props)
  const conLugares = lugaresDeLaSala(sala).length > 0
  const seVeEn = enumerar(sala.seVeEn)
  return (
    <li {...destino} className={cn('flex min-w-0 flex-col rounded-2xl border bg-canvas p-4 transition-colors', encima ? 'border-brand-500 bg-brand-50' : 'border-borde', esEste && 'opacity-50')}>
      <div className="flex items-start gap-1">
        {props.salas.length > 1 ? (
          <span
            draggable
            onDragStart={levantar}
            onDragEnd={soltarlo}
            title="Arrastra para cambiar el orden"
            aria-hidden
            className="-ml-1.5 mt-0.5 hidden shrink-0 cursor-grab rounded-md p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 active:cursor-grabbing sm:block"
          >
            <DotsSixVertical size={18} weight="bold" />
          </span>
        ) : null}
        <h5 className="min-w-0 flex-1 break-words text-[15px] font-bold leading-6 text-tinta">{sala.nombre}</h5>
        <span className="-mr-2 -mt-1.5 flex shrink-0">
          <Button size="icon" variant="ghost" onClick={() => props.alEditarSala(sala)} aria-label={`Editar la sala ${sala.nombre}`}>
            <PencilSimple size={17} />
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
                disabled={conLugares}
                onClick={() => props.alBorrarSala(sala)}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash size={16} /> Borrar sala
              </button>
              {conLugares ? <p className="px-3 pb-2 text-xs leading-5 text-tinta-suave">Para borrarla, primero pasa sus consultorios y ventanillas a otra sala.</p> : null}
            </PopoverContent>
          </Popover>
        </span>
      </div>
      <p className={cn('mt-1 break-words text-sm leading-6', conLugares ? 'text-slate-700' : 'text-tinta-suave')}>{loQueHayEnPalabras(sala)}</p>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
        <p className={cn('flex min-w-0 items-start gap-1.5 text-[13px] leading-5', seVeEn ? 'text-tinta-suave' : 'font-medium text-amber-800')}>
          {seVeEn ? <Television size={16} className="mt-0.5 shrink-0" aria-hidden /> : <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0" aria-hidden />}
          <span className="min-w-0 break-words">{seVeEn ? `Se ve en ${seVeEn}` : 'Ningún televisor la muestra'}</span>
        </p>
        {sala.admisionesEsperando > 0 ? <Badge tone="blue">{sala.admisionesEsperando} esperando</Badge> : null}
      </div>
    </li>
  )
}

function TelevisorArrastrable({ televisor, ...props }: Props & { televisor: TelevisorDelPiso }) {
  const { encima, esEste, levantar, soltarlo, destino } = useSoltarAqui('televisor', televisor.id, props)
  return (
    <li
      draggable={props.televisores.length > 1}
      onDragStart={levantar}
      onDragEnd={soltarlo}
      {...destino}
      className={cn('w-full rounded-2xl sm:w-[252px]', props.televisores.length > 1 && 'cursor-grab active:cursor-grabbing', esEste && 'opacity-40', encima && 'ring-2 ring-brand-500 ring-offset-2')}
    >
      <TarjetaDelTelevisor
        televisor={televisor}
        queMuestra={loQueMuestraEnPalabras(televisor.salaIds, props.salas)}
        muestras={muestrasDe(televisor.contenido, props.galeria)}
        alAbrir={() => props.alAbrirTelevisor(televisor)}
        alVincularAparato={() => props.alVincularAparato(televisor)}
      />
    </li>
  )
}
