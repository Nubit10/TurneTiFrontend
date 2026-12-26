'use client'

/**
 * Un piso como tarjeta (SPEC-74, SPEC-75). Cada sala de espera es un chip con su
 * nombre: arriba, las que ningún televisor muestra; las demás, en las esquinas
 * de los televisores que las muestran.
 *
 * ARRASTRAR (nativo del navegador, sin librerias): el chip de una sala se suelta
 * sobre un televisor de su piso y ese la muestra; un televisor se suelta sobre
 * otro del mismo piso para ponerse en su lugar. Nunca es la única forma: tocar el
 * chip abre su ventana, donde se marcan los televisores.
 */
import { useState, type DragEvent } from 'react'
import { Buildings, DotsThree, Plus, Stack } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import { nombreDelPiso } from '@/lib/pantallas/pisos'
import { cabeEnElTelevisor, esLaUnicaDelTelevisor, salasDelTelevisor, salasSinTelevisor } from '@/lib/pantallas/que-muestra'
import type { Sala, TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import ChipDeSala from './ChipDeSala'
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
  /** Soltaron un televisor en el lugar de `antesDe`. */
  alSoltar: (antesDe: string) => void
  /** Ese televisor muestra la sala, o deja de mostrarla. */
  alMostrarSala: (televisor: TelevisorDelPiso, salaId: string, mostrar: boolean) => void
  alCrearSala: () => void
  alEditarSala: (sala: Sala) => void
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
  const sueltas = salasSinTelevisor(salas, televisores)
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
        <Button size="sm" variant="secondary" onClick={props.alCrearSala}>
          <Plus size={16} weight="bold" aria-hidden /> Nueva sala
        </Button>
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

      <div className="space-y-5 p-4 sm:p-5">
        {sueltas.length ? (
          <div>
            <Titulo>Salas de espera</Titulo>
            <ul className="flex flex-wrap gap-2">
              {sueltas.map((sala) => (
                <li key={sala.id} className="min-w-0 max-w-full">
                  <Chip {...props} sala={sala} />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] leading-5 text-tinta-suave">
              {televisores.some((t) => !t.publicidad)
                ? `Ningún televisor ${sueltas.length === 1 ? 'la' : 'las'} muestra todavía. Arrastra el chip hasta un televisor, o tócalo para elegirlo.`
                : 'Vincula un televisor para que muestre sus llamados.'}
            </p>
          </div>
        ) : null}
        <div>
          <Titulo>Televisores</Titulo>
          {/* El aire de arriba y entre filas es para los chips que salen de cada tarjeta. */}
          <ul className="flex flex-wrap gap-x-5 gap-y-8 pt-3">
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

/** El chip de una sala: arriba, o en la esquina de un televisor que la muestra. */
function Chip({ sala, televisor, arrastrado, setArrastrado, ...props }: Props & { sala: Sala; televisor?: TelevisorDelPiso }) {
  return (
    <ChipDeSala
      nombre={sala.nombre}
      enTelevisor={Boolean(televisor)}
      arrastrando={arrastrado?.tipo === 'sala' && arrastrado.id === sala.id}
      alTocar={() => props.alEditarSala(sala)}
      alLevantar={(e) => {
        e.dataTransfer.effectAllowed = 'copyMove'
        e.dataTransfer.setData('text/plain', sala.nombre)
        setArrastrado({ tipo: 'sala', id: sala.id, piso: sala.piso })
      }}
      alSoltarlo={() => setArrastrado(null)}
      alQuitar={
        televisor && !esLaUnicaDelTelevisor(sala.id, televisor)
          ? { texto: `No mostrar ${sala.nombre} en ${televisor.nombre}`, hacer: () => props.alMostrarSala(televisor, sala.id, false) }
          : undefined
      }
    />
  )
}

function TelevisorArrastrable({ televisor, ...props }: Props & { televisor: TelevisorDelPiso }) {
  const { arrastrado, setArrastrado, televisores, salas } = props
  const [encima, setEncima] = useState(false)
  const seOrdena = televisores.length > 1
  const esEste = arrastrado?.tipo === 'televisor' && arrastrado.id === televisor.id
  const recibeSala = arrastrado?.tipo === 'sala' && cabeEnElTelevisor(arrastrado, televisor)
  const cabe = recibeSala || (arrastrado?.tipo === 'televisor' && arrastrado.piso === televisor.piso && !esEste)
  const suyas = salasDelTelevisor(televisor, salas)
  return (
    <li
      draggable={seOrdena}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', televisor.nombre)
        setArrastrado({ tipo: 'televisor', id: televisor.id, piso: televisor.piso })
      }}
      onDragEnd={() => setArrastrado(null)}
      onDragOver={(e) => {
        if (!cabe) return
        e.preventDefault()
        setEncima(true)
      }}
      onDragLeave={(e) => {
        // Pasar por encima de lo que lleva dentro no es salir.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false)
      }}
      onDrop={(e) => {
        setEncima(false)
        if (!cabe || !arrastrado) return
        e.preventDefault()
        if (recibeSala) props.alMostrarSala(televisor, arrastrado.id, true)
        else props.alSoltar(televisor.id)
        setArrastrado(null)
      }}
      className={cn(
        'w-full rounded-2xl transition-shadow sm:w-[252px]',
        seOrdena && 'cursor-grab active:cursor-grabbing',
        esEste && 'opacity-40',
        recibeSala && 'ring-2 ring-violet-300 ring-offset-2',
        encima && cabe && (recibeSala ? 'ring-4 ring-violet-500' : 'ring-2 ring-brand-500 ring-offset-2'),
      )}
    >
      <TarjetaDelTelevisor
        televisor={televisor}
        chips={suyas.length ? suyas.map((sala) => <Chip key={sala.id} {...props} sala={sala} televisor={televisor} />) : null}
        aviso={recibeSala ? 'Suéltala aquí para mostrarla' : null}
        muestras={muestrasDe(televisor.contenido, props.galeria)}
        alAbrir={() => props.alAbrirTelevisor(televisor)}
        alVincularAparato={() => props.alVincularAparato(televisor)}
      />
    </li>
  )
}
