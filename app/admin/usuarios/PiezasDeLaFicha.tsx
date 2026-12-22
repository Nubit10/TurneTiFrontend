'use client'

/**
 * Piezas de la ficha de un usuario (SPEC-39): el rol en tarjetas grandes, la
 * sala donde opera y lo que hace una admisionista, con dos interruptores
 * claros y el resto plegado en "Opciones avanzadas".
 */

import { useState } from 'react'
import Link from 'next/link'
import { CaretDown, DoorOpen, MapPin, Microphone, ShieldCheck } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { InterruptorConAyuda } from '@/components/admin/Campos'
import { Casilla } from '@/components/ui/casilla'
import { cn } from '@/lib/ui'
import SelectorDeConsultorios, { type ConsultorioElegible } from '@/app/admin/pantallas/SelectorDeConsultorios'
import type { RolDisponible } from '@/lib/usuarios/backend'
import type { RolDelNegocioLocal } from '@/lib/usuarios/types'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import type { VentanillaDeLaPersona } from '@/lib/admisiones/modulos'
import { SECCION_MODULOS_DE_ADMISIONES, type SeccionSistema } from '@/lib/permissions/rutas'

const ICONO_DEL_ROL: Record<RolDelNegocioLocal, Icon> = {
  ADMINISTRADOR: ShieldCheck,
  ADMISIONISTA: Microphone,
  PORTERO: DoorOpen,
}

/** Tarjeta elegible: borde y fondo azules cuando esta marcada. Zona de toque >= 48 px. */
function claseDeTarjeta(elegida: boolean, deshabilitada = false) {
  return cn(
    'flex min-h-[3.5rem] w-full items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
    elegida ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50',
    deshabilitada && 'cursor-not-allowed opacity-50 hover:border-slate-200 hover:bg-white',
  )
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
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-tinta">¿Qué hace en el sistema?</legend>
      <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-3">
        {roles.map((r) => {
          const IconoDelRol = ICONO_DEL_ROL[r.rol]
          const marcado = r.rol === elegido
          return (
            <button
              key={r.rol}
              type="button"
              role="radio"
              aria-checked={marcado}
              disabled={bloqueado && !marcado}
              onClick={() => onElegir(r.rol)}
              className={cn(claseDeTarjeta(marcado, bloqueado && !marcado), 'flex-col')}
            >
              <span
                aria-hidden="true"
                className={cn('flex h-10 w-10 items-center justify-center rounded-lg', marcado ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600')}
              >
                <IconoDelRol size={22} weight={marcado ? 'fill' : 'regular'} />
              </span>
              <span className="text-base font-semibold text-tinta">{r.etiqueta}</span>
              <span className="text-xs leading-5 text-slate-500">{r.descripcion}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function SalasParaElegir({
  salas,
  error,
  elegida,
  onElegir,
}: {
  salas: Sala[] | null
  error: string | null
  elegida: string | null
  onElegir: (salaId: string | null) => void
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-tinta">¿Dónde opera?</legend>
      {error ? <p className="mb-2 text-sm text-amber-700">{error}</p> : null}
      <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
        {(salas ?? []).map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={elegida === s.id} onClick={() => onElegir(s.id)} className={claseDeTarjeta(elegida === s.id)}>
            <MapPin size={20} weight={elegida === s.id ? 'fill' : 'regular'} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-tinta">{s.nombre}</span>
              <span className="block text-xs text-slate-500">{s.piso ?? 'Sin piso'}</span>
            </span>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={elegida === null} onClick={() => onElegir(null)} className={claseDeTarjeta(elegida === null)}>
          <span className="min-w-0">
            <span className="block font-semibold text-tinta">No tiene sala fija</span>
            <span className="block text-xs text-slate-500">Elige la sala cada vez que entra.</span>
          </span>
        </button>
      </div>
      {salas !== null && salas.length === 0 && !error ? (
        <p className="mt-2 text-xs text-slate-500">Aún no hay salas. Créalas en Admisiones.</p>
      ) : null}
    </fieldset>
  )
}

/** La ventanilla de la admisionista (SPEC-50): aqui solo se dice; se asigna en Admisiones. */
export function VentanillaDeLaAdmisionista({ suya }: { suya: VentanillaDeLaPersona | null }) {
  return (
    <div className="rounded-xl border border-borde px-4 py-3">
      <p className="text-sm font-semibold text-tinta">{suya ? `Atiende en ${suya.ventanilla.nombre}, ${suya.sala.nombre}` : 'Todavía no tiene ventanilla'}</p>
      <p className="mt-0.5 text-sm text-slate-600">
        {suya ? 'Se cambia en ' : 'Mientras tanto elige una libre al entrar. Se la asignas en '}
        <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold text-brand-700 hover:underline">
          Admisiones
        </Link>
        .
      </p>
    </div>
  )
}

/** "Consultorios a los que envía" (SPEC-47): casillas por servicio, con buscador y «Marcar todos». */
export function ConsultoriosParaEnviar({
  consultorios,
  error,
  elegidos,
  onChange,
}: {
  /** null = todavia no cargan. */
  consultorios: readonly ConsultorioElegible[] | null
  error: string | null
  elegidos: readonly string[]
  onChange: (ids: string[]) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-tinta">Consultorios a los que envía</legend>
      <p className="mb-3 mt-1 text-xs leading-5 text-slate-500">Después de atender a una persona, puede mandarla a la fila de estos consultorios.</p>
      {elegidos.length === 0 ? (
        <p role="note" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          Sin consultorios asignados no podrá enviar personas a un médico.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-amber-700">
          {error}
        </p>
      ) : consultorios ? (
        <SelectorDeConsultorios consultorios={consultorios} elegidos={elegidos} onChange={onChange} />
      ) : (
        <p className="text-sm text-slate-500">Cargando los consultorios…</p>
      )}
    </fieldset>
  )
}

export function QueHaceLaAdmisionista({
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
  const [abiertas, setAbiertas] = useState(false)
  const cuantas = avanzadas.flatMap((g) => g.items).filter((s) => marcadas.includes(s.href)).length
  return (
    <div className="space-y-3">
      <InterruptorConAyuda
        titulo="También registra personas"
        ayuda={motivoDeRegistrar}
        activo={registra}
        onChange={onRegistra}
        etiqueta="También registra personas"
      />
      <InterruptorConAyuda
        titulo="Puede llamar en cualquier orden"
        ayuda="Si está apagado, siempre llama por orden de llegada."
        activo={cualquierOrden}
        onChange={onCualquierOrden}
        etiqueta="Puede llamar en cualquier orden"
      />
      <div className="rounded-lg border border-slate-200">
        <button
          type="button"
          aria-expanded={abiertas}
          onClick={() => setAbiertas((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
        >
          <span>
            <span className="block text-sm font-medium text-slate-900">Opciones avanzadas</span>
            <span className="block text-xs text-slate-500">
              Otras secciones del menú · {cuantas === 0 ? 'ninguna marcada' : cuantas === 1 ? '1 marcada' : `${cuantas} marcadas`}
            </span>
          </span>
          <CaretDown size={16} weight="bold" className={cn('shrink-0 text-slate-500 transition-transform', abiertas && 'rotate-180')} aria-hidden="true" />
        </button>
        {abiertas ? (
          <div className="space-y-3 border-t border-slate-200 p-3.5">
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
        ) : null}
      </div>
    </div>
  )
}
