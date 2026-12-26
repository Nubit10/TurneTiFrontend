'use client'

/**
 * Una sala de espera como chip (SPEC-75): solo su nombre. Claro mientras ningún
 * televisor la muestra; morado lleno en la esquina del televisor que la muestra.
 * Tocarlo abre su ventana; arrastrarlo la pone en otro televisor de su piso.
 */
import type { DragEvent } from 'react'
import { Armchair, X } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'

interface Props {
  nombre: string
  /** Va en la tarjeta de un televisor. */
  enTelevisor?: boolean
  arrastrando?: boolean
  alTocar: () => void
  alLevantar: (e: DragEvent) => void
  alSoltarlo: () => void
  /** Deja de mostrarse en ese televisor. Sin esto, no hay ×. */
  alQuitar?: { texto: string; hacer: () => void }
}

export default function ChipDeSala({ nombre, enTelevisor = false, arrastrando = false, alTocar, alLevantar, alSoltarlo, alQuitar }: Props) {
  return (
    <span
      draggable
      onDragStart={(e) => {
        // La tarjeta del televisor tambien se arrastra: aqui solo viaja el chip.
        e.stopPropagation()
        alLevantar(e)
      }}
      onDragEnd={(e) => {
        e.stopPropagation()
        alSoltarlo()
      }}
      className={cn(
        'inline-flex max-w-full cursor-grab items-stretch overflow-hidden rounded-xl border font-semibold leading-4 transition active:cursor-grabbing',
        enTelevisor ? 'border-violet-700 bg-violet-600 text-[11px] text-white shadow-md shadow-violet-900/20' : 'border-violet-300 bg-violet-50 text-xs text-violet-900',
        arrastrando && 'opacity-40',
      )}
    >
      <button
        type="button"
        onClick={alTocar}
        title={`Editar ${nombre}`}
        className={cn(
          'inline-flex min-w-0 cursor-[inherit] items-center gap-1 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset',
          // Con el dedo, un poco más alto que con el mouse.
          enTelevisor ? 'min-h-6 py-0.5 pl-2 [@media(pointer:coarse)]:min-h-8' : 'min-h-7 py-1 pl-2.5 [@media(pointer:coarse)]:min-h-9',
          alQuitar ? 'pr-1.5' : 'pr-2.5',
          enTelevisor ? 'hover:bg-violet-700 focus-visible:ring-white/70' : 'hover:bg-violet-100 focus-visible:ring-violet-500/50',
        )}
      >
        <Armchair size={enTelevisor ? 12 : 14} weight="fill" className="shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{nombre}</span>
      </button>
      {alQuitar ? (
        <button
          type="button"
          onClick={alQuitar.hacer}
          aria-label={alQuitar.texto}
          title={alQuitar.texto}
          className="grid w-6 shrink-0 [@media(pointer:coarse)]:w-8 cursor-pointer place-items-center border-l border-white/25 outline-none transition-colors hover:bg-violet-800 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-white/70"
        >
          <X size={10} weight="bold" aria-hidden />
        </button>
      ) : null}
    </span>
  )
}
