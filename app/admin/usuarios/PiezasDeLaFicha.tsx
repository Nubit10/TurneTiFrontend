'use client'

/**
 * Piezas de la ficha de un usuario (SPEC-39): el rol en tarjetas compactas, con
 * un icono que abre dentro de cada una lo que hace (SPEC-55, SPEC-56), y los
 * permisos de una admisionista plegados en una linea. Donde trabaja cada uno va
 * en `DondeTrabaja.tsx`.
 */

import { useId, useState } from 'react'
import { CaretDown, DoorOpen, Info, Microphone, ShieldCheck } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { InterruptorConAyuda } from '@/components/admin/Campos'
import { Casilla } from '@/components/ui/casilla'
import { cn } from '@/lib/ui'
import type { RolDisponible } from '@/lib/usuarios/backend'
import type { RolDelNegocioLocal } from '@/lib/usuarios/types'
import type { SeccionSistema } from '@/lib/permissions/rutas'

const ICONO_DEL_ROL: Record<RolDelNegocioLocal, Icon> = {
  ADMINISTRADOR: ShieldCheck,
  ADMISIONISTA: Microphone,
  PORTERO: DoorOpen,
}

export function TarjetasDeRol({
  roles,
  elegido,
  onElegir,
  bloqueado,
}: {
  roles: readonly RolDisponible[]
  elegido: RolDelNegocioLocal
  onElegir: (rol: RolDelNegocioLocal) => void
  /** Su propia cuenta: no se cambia el rol a si mismo. */
  bloqueado?: boolean
}) {
  const id = useId()
  /** La funcion de cada rol, dentro de su tarjeta: empuja lo de abajo, no lo tapa. */
  const [conFuncion, setConFuncion] = useState(false)
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          aria-expanded={conFuncion}
          aria-label="Qué hace cada rol"
          title={conFuncion ? 'Ocultar qué hace cada rol' : 'Ver qué hace cada rol'}
          onClick={() => setConFuncion((v) => !v)}
          className={cn(
            'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            conFuncion ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-violet-50 text-violet-600 hover:bg-violet-100',
          )}
        >
          <Info size={18} weight="bold" aria-hidden="true" />
        </button>
        <h3 id={id} className="text-sm font-semibold text-tinta">
          ¿Qué hace en el sistema?
        </h3>
      </div>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {roles.map((r) => {
          const IconoDelRol = ICONO_DEL_ROL[r.rol]
          const marcado = r.rol === elegido
          return (
            <button
              key={r.rol}
              type="button"
              role="radio"
              aria-checked={marcado}
              aria-describedby={`${id}-${r.rol}`}
              disabled={bloqueado && !marcado}
              onClick={() => onElegir(r.rol)}
              className={cn(
                'flex min-h-12 flex-col rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                conFuncion ? 'justify-start' : 'justify-center',
                marcado ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                bloqueado && !marcado && 'cursor-not-allowed opacity-50 hover:border-slate-200 hover:bg-white',
              )}
            >
              <span className="flex w-full min-w-0 items-center gap-2.5">
                <IconoDelRol size={20} weight={marcado ? 'fill' : 'regular'} aria-hidden="true" className={cn('shrink-0', marcado ? 'text-brand-600' : 'text-slate-500')} />
                <span className="truncate text-sm font-semibold text-tinta">{r.etiqueta}</span>
              </span>
              {conFuncion ? (
                <span aria-hidden="true" className="mt-1.5 block text-[13px] leading-5 text-slate-600">
                  {r.descripcion}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {/* El lector de pantalla la oye al pasar por cada rol, este abierta o no. */}
      {roles.map((r) => (
        <span key={r.rol} id={`${id}-${r.rol}`} hidden>
          {r.descripcion}
        </span>
      ))}
    </div>
  )
}

/** Los permisos de la admisionista, en una linea que dice como estan: casi nunca se tocan. */
export function PermisosDeLaAdmisionista({
  registra,
  onRegistra,
  motivoDeRegistrar,
  cualquierOrden,
  onCualquierOrden,
  avanzadas,
  marcadas,
  onMarcar,
}: {
  registra: boolean
  onRegistra: (valor: boolean) => void
  motivoDeRegistrar: string
  cualquierOrden: boolean
  onCualquierOrden: (valor: boolean) => void
  /** El resto de las secciones que se le pueden dar, agrupadas como en el menu. */
  avanzadas: { grupo: string; items: SeccionSistema[] }[]
  marcadas: readonly string[]
  onMarcar: (href: string, marcada: boolean) => void
}) {
  const [tocado, setTocado] = useState(false)
  const id = useId()
  const cuantas = avanzadas.flatMap((g) => g.items).filter((s) => marcadas.includes(s.href)).length
  /** Sin ninguna seccion no se puede guardar: se abre sola para que se vea que marcar. */
  const abiertos = tocado || (cuantas === 0 && !registra)
  const resumen = [
    registra ? 'Registra y llama' : 'Solo llama',
    cualquierOrden ? 'en cualquier orden' : 'por orden de llegada',
    cuantas === 1 ? '1 sección del menú' : `${cuantas} secciones del menú`,
  ].join(' · ')
  return (
    <div className="rounded-lg border border-slate-200">
      <button
        type="button"
        aria-expanded={abiertos}
        aria-controls={id}
        onClick={() => setTocado(!abiertos)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-tinta">Permisos</span>
          <span className="block text-xs leading-5 text-slate-500">{resumen}</span>
        </span>
        <CaretDown size={16} weight="bold" className={cn('shrink-0 text-slate-500 transition-transform', abiertos && 'rotate-180')} aria-hidden="true" />
      </button>
      <div id={id} hidden={!abiertos} className="space-y-4 border-t border-slate-200 p-3.5">
        <div className="space-y-3">
          <InterruptorConAyuda titulo="También registra personas" ayuda={motivoDeRegistrar} activo={registra} onChange={onRegistra} etiqueta="También registra personas" />
          <InterruptorConAyuda
            titulo="Puede llamar en cualquier orden"
            ayuda="Si está apagado, siempre llama por orden de llegada."
            activo={cualquierOrden}
            onChange={onCualquierOrden}
            etiqueta="Puede llamar en cualquier orden"
          />
        </div>
        {avanzadas.map(({ grupo, items }) => (
          <div key={grupo}>
            <p className="mb-1.5 text-xs font-medium text-slate-500">{grupo}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {items.map((item) => (
                <label
                  key={item.href}
                  className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60"
                >
                  <Casilla checked={marcadas.includes(item.href)} onChange={(e) => onMarcar(item.href, e.target.checked)} />
                  <span>
                    {item.label}
                    {item.descripcion ? <span className="block text-xs font-normal text-slate-500">{item.descripcion}</span> : null}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
