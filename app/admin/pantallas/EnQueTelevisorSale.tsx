'use client'

/**
 * En qué televisor salen los llamados de un consultorio o una ventanilla
 * (SPEC-73). Al crearlo se puede elegir aquí mismo, sin obligar; después se
 * cambia en un solo lugar, «Qué muestra» de cada televisor, y aquí solo se dice.
 */
import Link from 'next/link'
import { Check, Television } from '@phosphor-icons/react'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { nombreDelTelevisor, televisoresParaElegir, televisoresQueMuestran, type TelevisorParaElegir } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'

const TELEVISORES = direccionDeSeccion('sala', 'televisores')

/** Opcional: sin elegir ninguno se guarda igual. Sin televisores no sale. */
export function ElegirTelevisores({
  televisores,
  valor,
  onChange,
  varios = false,
}: {
  televisores: readonly TelevisorParaElegir[]
  valor: readonly string[]
  onChange: (ids: string[]) => void
  /** Se crean varias ventanillas a la vez: la respuesta vale para todas. */
  varios?: boolean
}) {
  if (televisores.length === 0) return null
  return (
    <fieldset className="min-w-0">
      <legend className={ROTULO_DE_CAMPO}>{varios ? '¿En qué televisor salen?' : '¿En qué televisor sale?'} (opcional)</legend>
      <div className="flex flex-wrap gap-2">
        {televisores.map((t) => {
          const elegido = valor.includes(t.id)
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={elegido}
              onClick={() => onChange(televisores.map((x) => x.id).filter((id) => (id === t.id ? !elegido : valor.includes(id))))}
              className={cn(
                'flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border px-3 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                elegido ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              {elegido ? <Check size={18} weight="bold" className="shrink-0 text-brand-700" aria-hidden /> : <Television size={18} className="shrink-0 text-slate-400" aria-hidden />}
              <span className="min-w-0">
                <span className="block break-words text-sm font-medium leading-5 text-tinta">{t.nombre}</span>
                <span className="block break-words text-xs leading-4 text-tinta-suave">{t.sala}</span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-1.5 text-xs leading-5 text-slate-500">
        {valor.length > 0 ? 'Lo puedes cambiar cuando quieras en Televisores.' : 'Puedes dejarlo sin elegir y hacerlo después en Televisores.'}
      </p>
    </fieldset>
  )
}

/** Lo que ya existe: en cuáles sale, y dónde se cambia. */
export function SaleEn({ salas, lugarId }: { salas: readonly Sala[]; lugarId: string }) {
  const suyos = televisoresQueMuestran([lugarId], salas)
  const todos = televisoresParaElegir(salas)
  return (
    <div>
      <p className={ROTULO_DE_CAMPO}>Sale en</p>
      <p className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className={cn('min-w-0 break-words font-medium', suyos.length ? 'text-slate-700' : 'text-amber-800')}>
          {suyos.length ? suyos.map((t) => nombreDelTelevisor(t, todos)).join(', ') : 'Ningún televisor'}
        </span>
        <Link href={TELEVISORES} className="font-semibold text-brand-700 hover:underline">
          Cambiar en Televisores
        </Link>
      </p>
    </div>
  )
}
