'use client'

/**
 * Piezas de la ficha de un usuario (SPEC-39, SPEC-53): el rol en tarjetas grandes, a
 * que admisiones manda el portero, en que ventanilla atiende y que hace una admisionista, con dos interruptores
 * claros y el resto plegado en "Opciones avanzadas".
 */

import { useState } from 'react'
import Link from 'next/link'
import { CaretDown, DoorOpen, Microphone, ShieldCheck } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Campo, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { Casilla } from '@/components/ui/casilla'
import { cn } from '@/lib/ui'
import SelectorDeConsultorios, { type ConsultorioElegible } from '@/app/admin/pantallas/SelectorDeConsultorios'
import type { RolDisponible } from '@/lib/usuarios/backend'
import type { RolDelNegocioLocal } from '@/lib/usuarios/types'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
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
    <fieldset className="min-w-0">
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

/** Una admisión: la sala con al menos una ventanilla activa. */
const conVentanillas = (s: Sala) => s.puestos.some((p) => p.activo)

const enlaceAAdmisiones = (
  <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold text-brand-700 hover:underline">
    Admisiones
  </Link>
)

function OpcionGrande({ elegida, titulo, ayuda, onElegir, disabled = false }: { elegida: boolean; titulo: string; ayuda: string; onElegir: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={elegida} disabled={disabled} onClick={onElegir} className={claseDeTarjeta(elegida, disabled)}>
      <span className="min-w-0">
        <span className="block font-semibold text-tinta">{titulo}</span>
        <span className="block text-xs leading-5 text-slate-500">{ayuda}</span>
      </span>
    </button>
  )
}

/** «¿A qué admisiones puede mandar?» del portero (SPEC-53): todas, o las marcadas. */
export function AdmisionesDelPortero({
  salas,
  error,
  elegidas,
  onChange,
}: {
  salas: Sala[] | null
  error: string | null
  /** null = a todas. */
  elegidas: readonly string[] | null
  onChange: (ids: string[] | null) => void
}) {
  if (error) return <p className="text-sm text-amber-700">{error}</p>
  if (salas === null) return <p className="text-sm text-slate-500">Cargando las admisiones…</p>
  // Una marcada que se quedó sin ventanillas se sigue viendo, para poder quitarla.
  const admisiones = salas.filter((s) => conVentanillas(s) || elegidas?.includes(s.id))
  if (admisiones.length === 0) {
    return <p className="text-sm text-slate-600">Todavía no hay admisiones. Créalas en {enlaceAAdmisiones} y vuelve a esta ficha si quieres limitarlo a algunas.</p>
  }
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-tinta">¿A qué admisiones puede mandar?</legend>
      <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
        <OpcionGrande elegida={elegidas === null} titulo="A todas" ayuda="También a las que se creen después." onElegir={() => onChange(null)} />
        <OpcionGrande elegida={elegidas !== null} titulo="Solo a algunas" ayuda="Por ejemplo, las de su piso." onElegir={() => onChange(elegidas ? [...elegidas] : [])} />
      </div>
      {elegidas !== null ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {admisiones.map((s) => (
            <label
              key={s.id}
              className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60"
            >
              <Casilla checked={elegidas.includes(s.id)} onChange={(e) => onChange(e.target.checked ? [...elegidas, s.id] : elegidas.filter((id) => id !== s.id))} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-tinta">{s.nombre}</span>
                <span className="block text-xs text-slate-500">
                  {s.piso ?? 'Sin piso'}
                  {conVentanillas(s) ? '' : ' · sin ventanillas activas'}
                </span>
              </span>
            </label>
          ))}
        </div>
      ) : null}
      <p className="mt-2.5 text-xs leading-5 text-slate-500">
        {elegidas?.length === 1 ? 'Con una sola no se le pregunta: todos van a esa.' : 'Al registrar a cada persona, toca a cuál de ellas va.'}
      </p>
    </fieldset>
  )
}

export interface DondeAtiende {
  /** true = siempre en la misma ventanilla; false = la elige cada vez que entra. */
  fija: boolean
  ventanillaId: string | null
  /** Si la elige al entrar: solo entre las de esta admisión; null = entre todas. */
  salaId: string | null
}

/** «¿En qué ventanilla atiende?» de la admisionista (SPEC-53). Es el mismo dato que se ve en Admisiones. */
export function VentanillaDeLaAdmisionista({
  salas,
  error,
  usuarioId,
  falta = false,
  valor,
  onChange,
}: {
  salas: Sala[] | null
  error: string | null
  /** Se intento guardar sin elegir ninguna. */
  falta?: boolean
  /** La cuenta que se edita; null = es nueva. */
  usuarioId: string | null
  valor: DondeAtiende
  onChange: (valor: DondeAtiende) => void
}) {
  if (error) return <p className="text-sm text-amber-700">{error}</p>
  if (salas === null) return <p className="text-sm text-slate-500">Cargando las ventanillas…</p>
  const admisiones = salas.filter(conVentanillas)
  const sinVentanillas = admisiones.length === 0
  const elegida = admisiones.flatMap((s) => s.puestos).find((p) => p.id === valor.ventanillaId)
  const otraPersona = elegida?.asignadaA && elegida.asignadaA.usuarioId !== usuarioId ? elegida.asignadaA.nombre : null
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-tinta">¿En qué ventanilla atiende?</legend>
      <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
        <OpcionGrande
          elegida={valor.fija}
          disabled={sinVentanillas}
          titulo="Siempre en la misma"
          ayuda="Entra directo a su ventanilla, sin elegir nada."
          onElegir={() => onChange({ ...valor, fija: true })}
        />
        <OpcionGrande elegida={!valor.fija} titulo="La elige cada vez que entra" ayuda="Se le pregunta al iniciar sesión, entre las que no son de nadie." onElegir={() => onChange({ ...valor, fija: false })} />
      </div>
      {sinVentanillas ? (
        <p className="mt-2.5 text-sm text-slate-600">Todavía no hay ventanillas. Créalas en {enlaceAAdmisiones}.</p>
      ) : valor.fija ? (
        <div className="mt-3 space-y-3">
          {falta ? (
            <p role="alert" className="text-sm font-medium text-red-600">
              Toca la ventanilla donde va a atender.
            </p>
          ) : null}
          {admisiones.map((s) => (
            <div key={s.id}>
              <p className="mb-1.5 text-xs font-medium text-slate-500">{[s.nombre, s.piso].filter(Boolean).join(' · ')}</p>
              <div role="radiogroup" aria-label={`Ventanillas de ${s.nombre}`} className="grid gap-2 sm:grid-cols-3">
                {s.puestos
                  .filter((p) => p.activo)
                  .map((p) => {
                    const marcada = p.id === valor.ventanillaId
                    const suya = p.asignadaA?.usuarioId === usuarioId
                    return (
                      <button key={p.id} type="button" role="radio" aria-checked={marcada} onClick={() => onChange({ ...valor, ventanillaId: p.id })} className={claseDeTarjeta(marcada)}>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-tinta">{p.nombre}</span>
                          <span className="block truncate text-xs text-slate-500">{!p.asignadaA ? 'Libre' : suya ? 'La que tiene ahora' : `De ${p.asignadaA.nombre}`}</span>
                        </span>
                      </button>
                    )
                  })}
              </div>
            </div>
          ))}
          {otraPersona ? (
            <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
              Al guardar, {otraPersona} se queda sin {elegida?.nombre} y elegirá una al entrar.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-3">
          <Campo etiqueta="¿De qué admisión?">
            <Seleccion value={valor.salaId ?? ''} onChange={(e) => onChange({ ...valor, salaId: e.target.value || null })}>
              <option value="">De cualquiera</option>
              {salas
                .filter((s) => conVentanillas(s) || s.id === valor.salaId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {[s.nombre, s.piso].filter(Boolean).join(' · ')}
                  </option>
                ))}
            </Seleccion>
          </Campo>
        </div>
      )}
    </fieldset>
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
    <fieldset className="min-w-0">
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
