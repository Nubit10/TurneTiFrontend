'use client'

/**
 * El buscador de medico de "Nueva cita": se escribe el nombre (o el
 * consultorio, la especialidad o el programa) y se elige con las flechas y Enter, sin soltar el teclado.
 *
 * La lista va DENTRO del formulario y no flotando: en un modal una lista
 * emergente se corta contra el borde. Sigue el patron combobox de WAI-ARIA
 * (`aria-activedescendant`): el foco se queda en el campo. Lo que coincide lo
 * decide `medicosQueCoinciden` (`lib/citas/nueva-cita-de-hoy.ts`).
 */
import { useEffect, useId, useState } from 'react'
import { Check, MagnifyingGlass } from '@phosphor-icons/react/dist/ssr'
import { lugarDelMedico, medicosQueCoinciden, type MedicoDelDia } from '@/lib/citas/nueva-cita-de-hoy'
import { cn } from '@/lib/ui'

type Props = {
  medicos: readonly MedicoDelDia[]
  elegidoId: string | null
  onElegir: (medico: MedicoDelDia) => void
  /** Se escribio otra cosa sobre el medico elegido: ya no hay medico elegido. */
  onQuitar: () => void
  campoRef: React.RefObject<HTMLInputElement | null>
  /** Se intento seguir sin medico: el campo se marca y se dice por que. */
  error: string | null
}

export function BuscadorDeMedico({ medicos, elegidoId, onElegir, onQuitar, campoRef, error }: Props) {
  const ids = useIdsDelBuscador()
  const elegido = medicos.find((medico) => medico.profesionalId === elegidoId) ?? null
  const [consulta, setConsulta] = useState(elegido?.profesionalNombre ?? '')
  const [buscando, setBuscando] = useState(!elegido)
  const [resaltada, setResaltada] = useState(0)
  const visibles = buscando ? medicosQueCoinciden(medicos, consulta) : []
  const opcionResaltada = visibles[resaltada]

  useMantenerVisible(opcionResaltada ? ids.opcion(resaltada) : null)

  const elegir = (medico: MedicoDelDia) => {
    onElegir(medico)
    setConsulta(medico.profesionalNombre)
    setBuscando(false)
  }
  // Si lo escrito ya no es el nombre del elegido, se suelta: seguir con un
  // medico que ya no se ve en el campo agendaria con quien nadie eligio.
  const escribir = (texto: string) => {
    setConsulta(texto)
    setResaltada(0)
    setBuscando(true)
    if (elegido && texto !== elegido.profesionalNombre) onQuitar()
  }
  const alTeclear = tecladoDelBuscador({
    buscando,
    opcionResaltada,
    total: visibles.length,
    setResaltada,
    setBuscando,
    elegir,
  })
  const hayLista = buscando && visibles.length > 0

  return (
    <div>
      <label htmlFor={ids.campo} className="mb-1.5 block text-[13px] font-medium leading-5 text-slate-700">
        Médico
      </label>
      <span className="relative block">
        <MagnifyingGlass size={17} weight="bold" aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          ref={campoRef}
          id={ids.campo}
          type="text"
          role="combobox"
          aria-expanded={buscando}
          aria-controls={hayLista ? ids.lista : undefined}
          aria-autocomplete="list"
          aria-activedescendant={opcionResaltada ? ids.opcion(resaltada) : undefined}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? ids.error : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Médico, consultorio o especialidad"
          value={consulta}
          onChange={(e) => escribir(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={alTeclear}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-base font-semibold text-slate-900 outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-rose-400"
        />
      </span>
      {error ? (
        <p id={ids.error} role="alert" className="mt-1.5 text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : null}
      {buscando ? <ListaDeMedicos ids={ids} visibles={visibles} resaltada={resaltada} elegidoId={elegidoId} onResaltar={setResaltada} onElegir={elegir} /> : null}
    </div>
  )
}

type Ids = ReturnType<typeof useIdsDelBuscador>

function ListaDeMedicos(props: {
  ids: Ids
  visibles: readonly MedicoDelDia[]
  resaltada: number
  elegidoId: string | null
  onResaltar: (indice: number) => void
  onElegir: (medico: MedicoDelDia) => void
}) {
  const { ids, visibles, resaltada, elegidoId } = props
  if (visibles.length === 0) {
    return (
      <p role="status" className="mt-2 rounded-xl border border-slate-200 px-3 py-3 text-sm font-medium text-slate-500">
        Ningún médico de hoy coincide con la búsqueda.
      </p>
    )
  }
  return (
    <ul id={ids.lista} role="listbox" aria-label="Médicos de hoy" className="mt-2 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-slate-200">
      {visibles.map((medico, i) => (
        <li
          key={medico.profesionalId}
          id={ids.opcion(i)}
          role="option"
          aria-selected={medico.profesionalId === elegidoId}
          onClick={() => props.onElegir(medico)}
          onMouseMove={() => props.onResaltar(i)}
          className={cn('flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5', i === resaltada && 'bg-brand-50')}
        >
          <OpcionDeMedico medico={medico} />
          {medico.profesionalId === elegidoId ? <Check size={16} weight="bold" aria-hidden className="shrink-0 text-brand-600" /> : null}
        </li>
      ))}
    </ul>
  )
}

function OpcionDeMedico({ medico }: { medico: MedicoDelDia }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-slate-900">{medico.profesionalNombre}</span>
      <span className="block truncate text-xs font-medium text-slate-500">{lugarDelMedico(medico)}</span>
    </span>
  )
}

type Teclado = {
  buscando: boolean
  opcionResaltada: MedicoDelDia | undefined
  total: number
  setResaltada: React.Dispatch<React.SetStateAction<number>>
  setBuscando: (buscando: boolean) => void
  elegir: (medico: MedicoDelDia) => void
}

/**
 * Flechas para moverse (y abrir la lista si estaba cerrada) y Enter para
 * elegir. Con el medico ya elegido (lista cerrada), Enter NO se detiene: llega
 * al formulario y avanza al paso de hora. Escape con la lista abierta cierra
 * SOLO la lista; sin lista, llega al modal y lo cierra.
 */
function tecladoDelBuscador({ buscando, opcionResaltada, total, setResaltada, setBuscando, elegir }: Teclado) {
  const mover = (paso: number) => setResaltada((i) => Math.min(Math.max(i + paso, 0), Math.max(total - 1, 0)))
  const flecha = (paso: number) => (e: React.KeyboardEvent) => {
    e.preventDefault()
    if (buscando) mover(paso)
    else setBuscando(true)
  }
  const teclas: Record<string, (e: React.KeyboardEvent) => void> = {
    ArrowDown: flecha(1),
    ArrowUp: flecha(-1),
    Enter: (e) => {
      if (!buscando) return
      e.preventDefault()
      if (opcionResaltada) elegir(opcionResaltada)
    },
    Escape: (e) => {
      if (!buscando) return
      e.preventDefault()
      e.stopPropagation()
      setBuscando(false)
    },
  }
  return (e: React.KeyboardEvent) => teclas[e.key]?.(e)
}

function useIdsDelBuscador() {
  const base = useId()
  return { campo: `${base}-campo`, lista: `${base}-lista`, error: `${base}-error`, opcion: (i: number) => `${base}-opcion-${i}` }
}

/** Al bajar con las flechas, la opcion resaltada no se esconde bajo el scroll. */
function useMantenerVisible(idOpcion: string | null) {
  useEffect(() => {
    if (idOpcion) document.getElementById(idOpcion)?.scrollIntoView({ block: 'nearest' })
  }, [idOpcion])
}
