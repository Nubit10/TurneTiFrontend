'use client'

/**
 * Escribir una frase con el numero del consultorio (SPEC-59): lo que va antes,
 * el numero como una ficha y lo que va despues, en una sola linea, tal como se
 * dice. Sin marcas raras: el `{number}` del Backend no se ve.
 *
 * Guarda lo escrito tal cual (con el espacio que se acaba de teclear); para
 * ponerle otra frase desde afuera se le cambia la `key`.
 */
import { useState } from 'react'
import { Plus, X } from '@phosphor-icons/react'
import { partirFrase, unirFrase, type PartesDeLaFrase } from '@/lib/voz/frase-del-consultorio'
import { cn } from '@/lib/ui'

interface FraseConNumeroProps {
  /** De que es la frase, para el lector de pantalla. */
  etiqueta: string
  /** La frase con la que empieza, como la guarda el Backend. */
  inicial: string
  alCambiar: (frase: string) => void
  /** Lo que se dice si se deja en blanco. */
  siQuedaVacia: string
  largo: number
  autoFocus?: boolean
}

const CAMPO = 'h-9 min-w-0 rounded-md bg-transparent px-2 text-sm text-tinta outline-none placeholder:text-slate-400'

export function FraseConNumero({ etiqueta, inicial, alCambiar, siQuedaVacia, largo, autoFocus }: FraseConNumeroProps) {
  const [partes, setPartes] = useState(() => partirFrase(inicial))

  function poner(cambios: Partial<PartesDeLaFrase>) {
    const nuevas = { ...partes, ...cambios }
    setPartes(nuevas)
    alCambiar(unirFrase(nuevas))
  }
  /** Lo que aun cabe en ese campo. */
  const tope = (campo: 'antes' | 'despues') => Math.max(0, largo - unirFrase({ ...partes, [campo]: '' }).length - 1)

  return (
    <>
      <div role="group" aria-label={etiqueta} className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 ring-1 ring-slate-300 transition-shadow focus-within:ring-2 focus-within:ring-brand-500">
        <input
          value={partes.antes}
          maxLength={tope('antes')}
          autoFocus={autoFocus}
          placeholder={partes.conNumero ? 'consultorio número' : 'sala de espera'}
          aria-label={partes.conNumero ? 'Antes del número' : 'Lo que se dice'}
          onChange={(e) => poner({ antes: e.target.value })}
          className={cn(CAMPO, 'flex-[3] basis-32')}
        />
        {partes.conNumero ? (
          <>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-brand-600 pl-2.5 pr-1 text-sm font-semibold text-white" title="Se dice el número de cada consultorio">
              su número
              <button
                type="button"
                aria-label="Quitar el número"
                title="Quitar el número"
                onClick={() => poner({ antes: unirFrase({ ...partes, conNumero: false }), conNumero: false, despues: '' })}
                className="grid h-6 w-6 place-items-center rounded outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
              >
                <X size={12} weight="bold" />
              </button>
            </span>
            <input value={partes.despues} maxLength={tope('despues')} placeholder="algo más (opcional)" aria-label="Después del número" onChange={(e) => poner({ despues: e.target.value })} className={cn(CAMPO, 'flex-[2] basis-28')} />
          </>
        ) : (
          <button
            type="button"
            onClick={() => poner({ conNumero: true })}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-dashed border-brand-600 px-2.5 text-[13px] font-medium text-brand-700 outline-none transition-colors hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Plus size={13} weight="bold" aria-hidden />
            Número
          </button>
        )}
      </div>
      {unirFrase(partes) ? null : <p className="mt-2 text-xs leading-5 text-tinta-suave">Está en blanco: se dice «{siQuedaVacia}».</p>}
    </>
  )
}
