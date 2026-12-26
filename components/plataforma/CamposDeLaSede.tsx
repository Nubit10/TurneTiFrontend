'use client'

/** Municipio y televisores de una sede (SPEC-79). Los incluidos no se quitan: solo se agregan de mas. */
import { Television } from '@phosphor-icons/react'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import type { DatosDeLaSede } from '@/lib/plataforma/cliente-nuevo'
import { pesos } from '@/lib/plataforma/precios'
import { cuantos, DEPARTAMENTOS } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { Contador } from './Contador'

interface Props<S extends DatosDeLaSede> {
  sede: S
  alCambiar: (sede: S) => void
  /** Como la nombra el Backend: `sites.0`. */
  campo?: string
}

export function CamposDeLugar<S extends DatosDeLaSede>({ sede, alCambiar, campo = 'site' }: Props<S>) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Municipio">
        <Entrada data-campo={`${campo}.city`} value={sede.municipio} onChange={(e) => alCambiar({ ...sede, municipio: e.target.value })} required maxLength={80} autoComplete="off" />
      </Campo>
      <Campo etiqueta="Departamento">
        <Seleccion value={sede.departamento} onChange={(e) => alCambiar({ ...sede, departamento: e.target.value })}>
          <option value="" disabled>
            Elige uno
          </option>
          {DEPARTAMENTOS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Seleccion>
      </Campo>
    </div>
  )
}

/** Cuantos televisores tiene la sede: empieza en los incluidos y de ahi solo sube. */
export function ContadorDeTelevisores({
  incluidos,
  adicionales,
  alCambiar,
  sede,
  campo,
}: {
  incluidos: number
  adicionales: number
  /** Recibe los adicionales: los incluidos no se guardan en la sede. */
  alCambiar: (adicionales: number) => void
  sede: string
  campo?: string
}) {
  return <Contador valor={incluidos + adicionales} min={incluidos} max={incluidos + 99} alCambiar={(total) => alCambiar(total - incluidos)} de={`televisores de ${sede}`} campo={campo} />
}

export function CampoDeTelevisores<S extends DatosDeLaSede>({
  sede,
  alCambiar,
  campo = 'site',
  nombre,
  esPrincipal,
  incluidos,
  precio,
}: Props<S> & {
  /** El de la sede, para el lector de pantalla. */
  nombre: string
  /** La principal los trae en el plan; las demas, en su propio valor. */
  esPrincipal: boolean
  /** Los que ya trae esta sede; `null` sin plan. */
  incluidos: number | null
  /** De cada adicional al mes; `null` si no se sabe. */
  precio: number | null
}) {
  if (incluidos === null)
    return <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[13px] leading-5 text-slate-600">Sin un plan no hay tope de televisores. Al asignárselo, se ve cuántos incluye.</p>
  const { adicionales } = sede
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-2.5">
        <Television size={20} weight="duotone" aria-hidden="true" className="mt-0.5 shrink-0 text-brand-600" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">
            {cuantos(incluidos, 'televisor incluido', 'televisores incluidos')} en {esPrincipal ? 'el plan' : 'el valor de la sede'}
          </p>
          {precio !== null ? (
            <p className={cn('text-xs leading-5 tabular-nums', adicionales ? 'font-medium text-brand-800' : 'text-slate-500')}>
              {adicionales ? `+ ${cuantos(adicionales, 'adicional', 'adicionales')}: ${pesos(adicionales * precio)} al mes` : `Cada uno de más suma ${pesos(precio)} al mes`}
            </p>
          ) : null}
        </div>
      </div>
      <ContadorDeTelevisores incluidos={incluidos} adicionales={adicionales} alCambiar={(n) => alCambiar({ ...sede, adicionales: n })} sede={nombre} campo={`${campo}.extraScreens`} />
    </div>
  )
}
