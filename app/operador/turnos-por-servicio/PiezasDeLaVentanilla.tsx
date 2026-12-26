'use client'

/**
 * Piezas de la pantalla de la Ventanilla (SPEC-32, T-32.6): el turno que se
 * atiende en grande, la fila con quien sigue y los atajos de teclado.
 *
 * Solo presentacion: las acciones llegan por props desde `VentanillaClient`.
 */

import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle,
  CircleNotch,
  Clock,
  Hourglass,
  Keyboard,
  Megaphone,
  SpeakerHigh,
  Storefront,
  UserMinus,
  Users,
} from '@phosphor-icons/react/dist/ssr'

import { cn } from '@/lib/utils'
import { minutosLegibles, type TurnoAbierto, type TurnoEnLaFila } from '@/lib/ventanilla/backend'
import { contarCerrados, type TurnoCerrado } from '@/lib/ventanilla/atendidos-del-equipo'
import type { AccionSobreTurno } from '@/lib/contratos/ventanilla'
import estilos from './ventanilla.module.css'

export type AccionDeVentanilla = 'siguiente' | AccionSobreTurno

/** Tecla de cada accion (sin modificadores, fuera de campos de texto). */
export const ATAJOS: Record<AccionDeVentanilla, string> = {
  siguiente: 'S',
  repeat: 'R',
  attended: 'A',
  absent: 'N',
}

/** Minutos desde una hora ISO; avanza solo cada 20 s. `null` sin hora. */
export function useMinutosDesde(iso: string | null): number | null {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!iso) return
    setAhora(Date.now())
    const id = window.setInterval(() => setAhora(Date.now()), 20_000)
    return () => window.clearInterval(id)
  }, [iso])
  if (!iso) return null
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return null
  return Math.max(0, Math.floor((ahora - ms) / 60_000))
}

/**
 * Atajos de teclado: S, R, A, N. No actuan si se escribe en un campo, con
 * Ctrl/Alt/Cmd, ni con una ventana abierta.
 */
export function useAtajosDeVentanilla(hacer: (accion: AccionDeVentanilla) => void, activo: boolean) {
  const ultima = useRef(hacer)
  useEffect(() => {
    ultima.current = hacer
  })
  useEffect(() => {
    if (!activo) return
    function alPresionar(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const destino = e.target as HTMLElement | null
      if (destino && (destino.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(destino.tagName))) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      const tecla = e.key.toUpperCase()
      const accion = (Object.keys(ATAJOS) as AccionDeVentanilla[]).find((a) => ATAJOS[a] === tecla)
      if (!accion) return
      e.preventDefault()
      ultima.current(accion)
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [activo])
}

function Tecla({ children, clara = false }: { children: string; clara?: boolean }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border px-1 font-sans text-[11px] font-semibold leading-none',
        clara ? 'border-white/30 bg-white/15 text-white' : 'border-slate-200 bg-white text-slate-500 shadow-[0_1px_0_rgb(15_23_42/0.08)]',
      )}
    >
      {children}
    </kbd>
  )
}

/** Tono del tiempo de espera: verde hasta 10 min, ambar hasta 25, rojo despues. */
function tonoDeEspera(min: number): string {
  if (min >= 25) return 'bg-red-50 text-red-700 ring-red-200'
  if (min >= 10) return 'bg-amber-50 text-amber-800 ring-amber-200'
  return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
}

// ---------------------------------------------------------------------------
// El llamado
// ---------------------------------------------------------------------------

export function TarjetaDelLlamado({
  abierto,
  siguiente,
  enFila,
  enVuelo,
  onAccion,
}: {
  abierto: TurnoAbierto | null
  siguiente: TurnoEnLaFila | null
  enFila: number
  enVuelo: AccionDeVentanilla | null
  onAccion: (accion: AccionDeVentanilla) => void
}) {
  const ocupado = enVuelo !== null
  const minutosLlamado = useMinutosDesde(abierto?.llamadoEn ?? null)
  const sinNadie = !abierto && enFila === 0
  const barra = (
    <LlamarSiguiente abierto={abierto} siguiente={siguiente} sinNadie={sinNadie} enVuelo={enVuelo} onLlamar={() => onAccion('siguiente')} />
  )

  if (!abierto) {
    return (
      <section aria-label="Punto de atención libre" className={`${estilos.tarjeta} ${estilos.tarjetaLibre}`}>
        <div className={`flex flex-col items-center py-2 text-center ${estilos.centro}`}>
          <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 ring-4 ring-brand-50/60">
            <Storefront size={26} weight="duotone" />
          </span>
          <h2 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-tinta">Punto de atención libre</h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-500">
            {sinNadie
              ? 'Nadie está esperando. Cuando llegue alguien a este servicio, aparece en la fila de la derecha.'
              : enFila === 1
                ? 'Hay 1 persona esperando. Llámala cuando quieras.'
                : `Hay ${enFila} personas esperando. Llama a la siguiente cuando quieras.`}
          </p>
        </div>
        {barra}
      </section>
    )
  }

  return (
    <section aria-labelledby="turno-en-ventanilla" className={estilos.tarjeta}>
      {/* Adorno de fondo. */}
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/50" />

      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-brand-700 shadow-sm">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Atendiendo ahora
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
          <Megaphone size={16} weight="fill" aria-hidden="true" />
          {abierto.vecesLlamado <= 1 ? 'Llamado 1 vez' : `Llamado ${abierto.vecesLlamado} veces`}
        </span>
      </div>

      <div className={`relative ${estilos.centro}`}>
      <p id="turno-en-ventanilla" key={`${abierto.id}:${abierto.vecesLlamado}`} className={`animate-pop-in ${estilos.nombre}`}>
        {abierto.nombre}
      </p>

      <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-slate-700 shadow-sm">
          <Hourglass size={15} weight="bold" aria-hidden="true" />
          Esperó {minutosLegibles(abierto.minutosEsperando)}
        </span>
        {minutosLlamado !== null ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-slate-700 shadow-sm">
            <Clock size={15} weight="bold" aria-hidden="true" />
            {minutosLlamado < 1 ? 'Llamado hace un momento' : `Llamado hace ${minutosLegibles(minutosLlamado)}`}
          </span>
        ) : null}
      </div>

      </div>

      <div className={`relative mt-6 ${estilos.acciones}`}>
        <BotonEnElLlamado
          onClick={() => onAccion('repeat')}
          cargando={enVuelo === 'repeat'}
          disabled={ocupado}
          tecla={ATAJOS.repeat}
          tono="claro"
          icono={<SpeakerHigh size={20} weight="bold" aria-hidden="true" />}
        >
          Repetir llamado
        </BotonEnElLlamado>
        <BotonEnElLlamado
          onClick={() => onAccion('attended')}
          cargando={enVuelo === 'attended'}
          disabled={ocupado}
          tecla={ATAJOS.attended}
          tono="verde"
          icono={<CheckCircle size={20} weight="fill" aria-hidden="true" />}
        >
          Atendido
        </BotonEnElLlamado>
        <BotonEnElLlamado
          onClick={() => onAccion('absent')}
          cargando={enVuelo === 'absent'}
          disabled={ocupado}
          tecla={ATAJOS.absent}
          tono="claro"
          icono={<UserMinus size={20} weight="bold" aria-hidden="true" />}
        >
          No se presentó
        </BotonEnElLlamado>
      </div>

      <div className="relative">{barra}</div>
    </section>
  )
}

function BotonEnElLlamado({
  children,
  icono,
  tecla,
  tono,
  cargando,
  disabled,
  onClick,
}: {
  children: string
  icono: React.ReactNode
  tecla: string
  tono: 'claro' | 'verde'
  cargando: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-keyshortcuts={tecla}
      title={`${children} (tecla ${tecla})`}
      className={cn(
        'inline-flex h-12 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-[15px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        tono === 'verde'
          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700'
          : 'border border-brand-200 bg-white text-brand-800 hover:bg-brand-50',
      )}
    >
      {cargando ? <CircleNotch size={20} className="animate-spin" aria-hidden="true" /> : icono}
      {children}
    </button>
  )
}

function LlamarSiguiente({
  abierto,
  siguiente,
  sinNadie,
  enVuelo,
  onLlamar,
}: {
  abierto: TurnoAbierto | null
  siguiente: TurnoEnLaFila | null
  sinNadie: boolean
  enVuelo: AccionDeVentanilla | null
  onLlamar: () => void
}) {
  const explicacion = abierto
    ? siguiente
      ? `Al llamar, ${abierto.nombre} queda como atendido.`
      : `${abierto.nombre} queda como atendido. Si no vino, usa antes «No se presentó».`
    : siguiente
      ? 'Su nombre sale en el televisor y se anuncia en la sala.'
      : 'Cuando llegue alguien se activa solo.'

  return (
    <div className={estilos.siguiente}>
      <div className={estilos.siguienteTexto}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{siguiente ? 'Sigue en la fila' : 'Fila vacía'}</p>
          {siguiente ? <p className="mt-0.5 break-words text-lg font-semibold leading-tight text-tinta">{siguiente.nombre}</p> : null}
          <p className="mt-0.5 text-sm text-slate-600">{explicacion}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onLlamar}
        disabled={enVuelo !== null || sinNadie}
        aria-keyshortcuts={ATAJOS.siguiente}
        title={`Llamar siguiente (tecla ${ATAJOS.siguiente})`}
        className={cn(
          estilos.llamar,
          'inline-flex h-12 items-center justify-center gap-2.5 rounded-xl px-6 text-base font-semibold text-white transition-[background-color,transform] duration-150 active:scale-[0.98]',
          'bg-brand-600 shadow-[0_10px_24px_-10px_rgb(37_99_235/0.9)] hover:bg-brand-700',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none',
        )}
      >
        {enVuelo === 'siguiente' ? <CircleNotch size={20} className="animate-spin" aria-hidden="true" /> : <Megaphone size={22} weight="fill" aria-hidden="true" />}
        {sinNadie ? 'Nadie en espera' : 'Llamar siguiente'}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// La fila
// ---------------------------------------------------------------------------

type PestanaDeLaFila = 'espera' | 'atendidos'

const HORA = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })

function horaCorta(iso: string): string {
  const fecha = new Date(iso)
  return Number.isNaN(fecha.getTime()) ? '' : HORA.format(fecha)
}

/**
 * La fila de hoy en dos pestañas: "En espera" (del Backend, por orden de
 * llegada) y "Atendidos" (lo que este equipo cerro hoy en esta ventanilla,
 * `lib/ventanilla/atendidos-del-equipo.ts`).
 */
export function PanelDeLaFila({
  fila,
  cerrados,
  nombresDeCerrados,
}: {
  fila: TurnoEnLaFila[]
  cerrados: TurnoCerrado[]
  /** turnoId -> nombre, mientras la pagina este abierta. */
  nombresDeCerrados: Record<string, string>
}) {
  const [pestana, setPestana] = useState<PestanaDeLaFila>('espera')
  const masLarga = fila.reduce((max, t) => Math.max(max, t.minutosEsperando), 0)
  const cuenta = contarCerrados(cerrados)

  const pestanas: { id: PestanaDeLaFila; titulo: string; numero: number }[] = [
    { id: 'espera', titulo: 'En espera', numero: fila.length },
    { id: 'atendidos', titulo: 'Atendidos', numero: cuenta.atendidos },
  ]

  function alTeclear(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const otra = pestana === 'espera' ? 'atendidos' : 'espera'
    setPestana(otra)
    document.getElementById(`fila-pestana-${otra}`)?.focus()
  }

  return (
    <div className={estilos.columnaFila}>
      <div className={estilos.indicadores}>
        <Indicador icono={<Users size={18} weight="bold" />} rotulo="En espera" valor={String(fila.length)} />
        <Indicador
          icono={<Hourglass size={18} weight="bold" />}
          rotulo="Espera máx."
          valor={fila.length ? minutosLegibles(masLarga) : '—'}
          alerta={masLarga >= 25}
        />
        <Indicador icono={<CheckCircle size={18} weight="bold" />} rotulo="Atendidos hoy" valor={String(cuenta.atendidos)} tono="verde" />
      </div>

      <section aria-label="Fila de hoy" className={`overflow-hidden rounded-2xl border border-borde bg-white ${estilos.panelFila}`}>
        <header className="border-b border-slate-100 px-3 pt-3">
          <div role="tablist" aria-label="Fila de hoy" onKeyDown={alTeclear} className="flex gap-1">
            {pestanas.map((p) => {
              const elegida = p.id === pestana
              return (
                <button
                  key={p.id}
                  id={`fila-pestana-${p.id}`}
                  type="button"
                  role="tab"
                  aria-selected={elegida}
                  aria-controls="fila-panel"
                  tabIndex={elegida ? 0 : -1}
                  onClick={() => setPestana(p.id)}
                  className={cn(
                    '-mb-px inline-flex items-center gap-2 border-b-2 px-3 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                    elegida ? 'border-brand-600 text-tinta' : 'border-transparent text-slate-500 hover:text-slate-700',
                  )}
                >
                  {p.titulo}
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums',
                      elegida ? (p.id === 'espera' ? 'bg-brand-600 text-white' : 'bg-emerald-600 text-white') : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    {p.numero}
                  </span>
                </button>
              )
            })}
          </div>
        </header>

        <div id="fila-panel" role="tabpanel" aria-labelledby={`fila-pestana-${pestana}`}>
          {pestana === 'espera' ? <ListaEnEspera fila={fila} /> : <ListaDeAtendidos cerrados={cerrados} nombres={nombresDeCerrados} noVinieron={cuenta.noVinieron} />}
        </div>
      </section>

      <p className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
        <Keyboard size={16} aria-hidden="true" />
        Atajos: <Tecla>{ATAJOS.siguiente}</Tecla> llamar · <Tecla>{ATAJOS.repeat}</Tecla> repetir · <Tecla>{ATAJOS.attended}</Tecla> atendido ·{' '}
        <Tecla>{ATAJOS.absent}</Tecla> no vino
      </p>
    </div>
  )
}

function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Users size={22} weight="duotone" />
      </span>
      <p className="mt-3 text-sm font-medium text-tinta">{titulo}</p>
      <p className="mt-1 max-w-[17rem] text-xs text-slate-500">{texto}</p>
    </div>
  )
}

function ListaEnEspera({ fila }: { fila: TurnoEnLaFila[] }) {
  if (fila.length === 0) return <Vacio titulo="Nadie en espera" texto="Cuando llegue alguien a este servicio, aparece aquí solo." />
  return (
    <>
      <p className="px-5 pt-3 text-xs font-medium text-slate-500">Por orden de llegada</p>
      <ol className={`p-2 ${estilos.lista}`}>
        {fila.map((t, i) => {
          const esElSiguiente = i === 0
          return (
            <li
              key={t.id}
              className={cn(
                'flex animate-fade-in items-center justify-between gap-3 rounded-xl px-3 py-2.5',
                esElSiguiente ? 'bg-primario-suave/70 ring-1 ring-inset ring-brand-200' : 'hover:bg-slate-50',
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    esElSiguiente ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500',
                  )}
                >
                  {i + 1}
                </span>
                {/* La marca va debajo: al lado le quitaba el ancho a los nombres largos. */}
                <span className="flex min-w-0 flex-col items-start gap-1">
                  <span className="min-w-0 max-w-full break-words text-base font-semibold leading-tight text-tinta">{t.nombre}</span>
                  {esElSiguiente ? (
                    <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-white">Sigue</span>
                  ) : null}
                </span>
              </span>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset',
                  tonoDeEspera(t.minutosEsperando),
                )}
                title="Tiempo esperando"
              >
                <Clock size={12} weight="bold" aria-hidden="true" />
                {minutosLegibles(t.minutosEsperando)}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function ListaDeAtendidos({ cerrados, nombres, noVinieron }: { cerrados: TurnoCerrado[]; nombres: Record<string, string>; noVinieron: number }) {
  if (cerrados.length === 0) {
    return <Vacio titulo="Aún no has cerrado turnos hoy" texto="Al marcar «Atendido» o «No se presentó» el turno pasa aquí, con la hora." />
  }
  return (
    <>
      <p className="px-5 pt-3 text-xs font-medium text-slate-500">
        Hoy en este punto de atención, lo más reciente arriba
        {noVinieron > 0 ? ` · ${noVinieron === 1 ? '1 no se presentó' : `${noVinieron} no se presentaron`}` : ''}
      </p>
      <ol className={`p-2 ${estilos.lista}`}>
        {cerrados.map((t) => {
          const atendido = t.resultado === 'atendido'
          return (
            <li key={t.turnoId} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50">
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                    atendido ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
                  )}
                >
                  {atendido ? <CheckCircle size={16} weight="fill" /> : <UserMinus size={15} weight="bold" />}
                </span>
                {/* Tras recargar no hay nombre: no se guarda en el equipo. */}
                <span className="min-w-0 break-words text-base font-semibold leading-tight text-tinta">{nombres[t.turnoId] ?? 'Paciente'}</span>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                    atendido ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
                  )}
                >
                  {atendido ? 'Atendido' : 'No se presentó'}
                </span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500">{horaCorta(t.hora)}</span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function Indicador({
  icono,
  rotulo,
  valor,
  alerta = false,
  tono = 'azul',
}: {
  icono: React.ReactNode
  rotulo: string
  valor: string
  alerta?: boolean
  tono?: 'azul' | 'verde'
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-borde bg-white px-3 py-3">
      <p className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-500" title={rotulo}>
        <span aria-hidden="true" className={alerta ? 'text-red-500' : tono === 'verde' ? 'text-emerald-600' : 'text-brand-600'}>
          {icono}
        </span>
        <span className="truncate">{rotulo}</span>
      </p>
      <p className={cn('mt-1 text-2xl font-semibold tabular-nums tracking-[-0.02em]', alerta ? 'text-red-700' : 'text-tinta')}>{valor}</p>
    </div>
  )
}
