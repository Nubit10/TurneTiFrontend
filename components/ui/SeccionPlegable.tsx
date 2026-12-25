'use client'

/**
 * Una seccion que se pliega: cerrada solo muestra su titulo con el contador
 * ("Programas · 6") y un detalle opcional; abierta, su contenido. La usan el
 * modal de Servicios, la ficha del medico y el editor de grupos de TV; y las
 * ventanas del dueño, para lo opcional (SPEC-72).
 *
 * Plegada, el contenido queda `inert`: la altura animada no basta, porque el
 * teclado seguiria entrando a casillas que no se ven. Si al enviar hay ahi un
 * campo mal escrito, se abre sola: el navegador no puede señalar lo escondido.
 */

import { useId, useState } from 'react'
import { CaretDown } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'

interface Props {
  titulo: string
  detalle?: string
  abiertaAlInicio?: boolean
  children: React.ReactNode
}

export default function SeccionPlegable({ titulo, detalle, abiertaAlInicio = false, children }: Props) {
  const [abierta, setAbierta] = useState(abiertaAlInicio)
  const idContenido = useId()

  return (
    <section className="rounded-xl border border-slate-200">
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={idContenido}
        onClick={() => setAbierta((actual) => !actual)}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-slate-50"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{titulo}</span>
          {detalle ? <span className="block text-xs font-medium text-slate-500">{detalle}</span> : null}
        </span>
        <CaretDown
          size={18}
          weight="bold"
          aria-hidden="true"
          className={cn('shrink-0 text-slate-500 transition-transform duration-200 motion-reduce:transition-none', abierta && 'rotate-180')}
        />
      </button>
      <div
        id={idContenido}
        inert={!abierta}
        onInvalidCapture={() => setAbierta(true)}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-slate-100 px-3.5 py-3.5">{children}</div>
        </div>
      </div>
    </section>
  )
}
