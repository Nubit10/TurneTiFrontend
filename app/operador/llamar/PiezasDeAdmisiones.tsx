'use client'

/**
 * Piezas de Admisiones (SPEC-39, SPEC-47): la persona actual en grande con sus
 * botones y a que consultorio va, el boton enorme "Llamar siguiente: María
 * Gómez" y la fila del modulo.
 */

import { useState, type ReactNode } from 'react'
import { ArrowClockwise, ArrowsLeftRight, Bell, BellSlash, CheckCircle, Megaphone, UserMinus, Users } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/ui'
import { minutosLegibles } from '@/lib/ventanilla/backend'
import { useMinutosDesde } from '@/app/operador/ventanilla/PiezasDeLaVentanilla'
import { BotonesDePersona, EditarPersona } from '@/components/admisiones/MisRegistros'
import { avisoDeEnvio, type PersonaEnAdmision, type SalaParaRegistrar } from '@/lib/admisiones/backend'
import estilos from './admisiones.module.css'

export type AccionDeAdmision = 'siguiente' | 'repeat' | 'attended' | 'absent'

function Tecla({ children }: { children: string }) {
  return (
    <kbd className="ml-1 hidden h-6 items-center rounded-md border border-white/40 bg-white/15 px-1.5 font-sans text-xs font-semibold leading-none lg:inline-flex">
      {children}
    </kbd>
  )
}

export function TarjetaDeLaPersona({
  abierta,
  siguiente,
  enVuelo,
  enviando,
  destinos,
  onAccion,
}: {
  abierta: PersonaEnAdmision | null
  siguiente: PersonaEnAdmision | null
  enVuelo: AccionDeAdmision | null
  /** Se esta enviando a un consultorio. */
  enviando: boolean
  /**
   * Las tarjetas de "¿A dónde va?". null = no envia a consultorios: se llama a
   * la siguiente con un toque, aunque haya alguien abierto.
   */
  destinos: ReactNode
  onAccion: (accion: AccionDeAdmision) => void
}) {
  const llamadaHace = useMinutosDesde(abierta?.llamadaEn ?? null)
  const ocupado = enVuelo !== null || enviando

  return (
    <section aria-label="Persona que atiendes" className={cn(estilos.tarjeta, !abierta && estilos.tarjetaLibre)}>
      {abierta ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-white" />
              Atendiendo ahora
            </span>
          </div>
          <p className={estilos.nombre} aria-live="polite">
            {abierta.nombreCompleto}
          </p>
          <div className="flex flex-wrap justify-center gap-2 text-sm font-medium text-brand-900">
            <span className="rounded-full bg-white/70 px-3 py-1">Esperó {minutosLegibles(abierta.minutosEsperando)}</span>
            <span className="rounded-full bg-white/70 px-3 py-1">
              {abierta.vecesLlamada <= 1 ? 'Llamada 1 vez' : `Llamada ${abierta.vecesLlamada} veces`}
            </span>
            {llamadaHace !== null ? <span className="rounded-full bg-white/70 px-3 py-1">Hace {minutosLegibles(llamadaHace)}</span> : null}
          </div>
          <div className={estilos.acciones}>
            <Button variant="secondary" size="lg" className="min-h-14 border-brand-200 bg-white" loading={enVuelo === 'repeat'} disabled={ocupado} onClick={() => onAccion('repeat')}>
              <Megaphone size={18} weight="bold" aria-hidden="true" />
              Volver a llamar
            </Button>
            <Button variant="secondary" size="lg" className="min-h-14 border-brand-200 bg-white" loading={enVuelo === 'absent'} disabled={ocupado} onClick={() => onAccion('absent')}>
              <UserMinus size={18} weight="bold" aria-hidden="true" />
              No se presentó
            </Button>
          </div>
          {destinos ? (
            <div className="space-y-2.5">
              <h2 className="text-lg font-semibold text-brand-900">¿A dónde va?</h2>
              {destinos}
            </div>
          ) : null}
          <Button size="lg" className="min-h-14 bg-emerald-600 hover:bg-emerald-700" loading={enVuelo === 'attended'} disabled={ocupado} onClick={() => onAccion('attended')}>
            <CheckCircle size={18} weight="bold" aria-hidden="true" />
            {destinos ? 'Atendido, no va a consultorio' : 'Atendido'}
          </Button>
        </>
      ) : (
        <div className="py-2 text-center">
          <p className="text-lg font-semibold text-tinta">Ventanilla libre</p>
          <p className="mt-1 text-sm text-slate-500">{siguiente ? 'Llama a la siguiente persona cuando quieras.' : 'No hay nadie esperando. Te avisamos cuando llegue alguien.'}</p>
        </div>
      )}

      {abierta && destinos ? null : (
        <Button
          size="lg"
          className={estilos.llamar}
          loading={enVuelo === 'siguiente'}
          disabled={ocupado || !siguiente}
          onClick={() => onAccion('siguiente')}
          title="Barra espaciadora"
        >
          {siguiente ? (
            <>
              <span className="min-w-0 whitespace-normal break-words sm:truncate">Llamar siguiente: {siguiente.nombreCompleto}</span>
              <Tecla>Espacio</Tecla>
            </>
          ) : (
            'Nadie en espera'
          )}
        </Button>
      )}
      {abierta && siguiente && !destinos ? <p className="-mt-2 text-center text-xs text-brand-900/70">Al llamar a la siguiente, {abierta.nombre} queda como atendida.</p> : null}
    </section>
  )
}

/** "Ana Pérez va para CONS 02 con la Dra. Ruiz", con «Cambiar destino» mientras espera. */
export function AvisoDeEnvio({ persona, ocupado, onCambiar }: { persona: PersonaEnAdmision; ocupado: boolean; onCambiar: () => void }) {
  if (!persona.envio) return null
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
      <p className="flex min-w-0 items-center gap-2.5 text-lg font-semibold text-emerald-900">
        <CheckCircle size={24} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
        {avisoDeEnvio(persona.nombreCompleto, persona.envio)}
      </p>
      {persona.envio.estado === 'en-fila' ? (
        <Button variant="secondary" className="min-h-12" disabled={ocupado} onClick={onCambiar}>
          <ArrowsLeftRight size={16} weight="bold" aria-hidden="true" />
          Cambiar destino
        </Button>
      ) : null}
    </div>
  )
}

export function FilaDeLaSala({
  fila,
  salas,
  ordenLibre,
  enVuelo,
  onLlamar,
  alCambiar,
  sonido,
  onSonido,
}: {
  fila: PersonaEnAdmision[]
  salas: SalaParaRegistrar[]
  ordenLibre: boolean
  enVuelo: boolean
  onLlamar: (persona: PersonaEnAdmision) => void
  alCambiar: () => void
  sonido: boolean
  onSonido: (v: boolean) => void
}) {
  const [editando, setEditando] = useState<string | null>(null)

  return (
    <section aria-labelledby="fila-de-la-sala" className="rounded-2xl border border-borde bg-superficie">
      <header className="flex items-center justify-between gap-3 border-b border-borde px-5 py-3.5">
        <div>
          <h2 id="fila-de-la-sala" className="flex items-center gap-2 text-base font-semibold text-tinta">
            <Users size={18} weight="bold" className="text-brand-600" aria-hidden="true" />
            En espera
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-sm font-semibold text-brand-800">{fila.length}</span>
          </h2>
          <p className="text-xs text-slate-500">{ordenLibre ? 'Puedes llamar a cualquiera de la fila.' : 'Se llama por orden de llegada.'}</p>
        </div>
        <button
          type="button"
          onClick={() => onSonido(!sonido)}
          aria-pressed={sonido}
          title={sonido ? 'Sonido al llegar alguien: encendido' : 'Sonido al llegar alguien: apagado'}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
        >
          {sonido ? <Bell size={20} weight="fill" className="text-brand-600" /> : <BellSlash size={20} />}
          <span className="sr-only">Sonido al llegar alguien</span>
        </button>
      </header>
      {fila.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">No hay nadie esperando. Te avisamos cuando llegue alguien.</p>
      ) : (
        <ol className={cn('divide-y divide-borde', estilos.lista)}>
          {fila.map((p, i) => (
            <li key={p.id} className={cn('px-5 py-3', i === 0 && 'bg-brand-50/40')}>
              {editando === p.id ? (
                <EditarPersona
                  persona={p}
                  salas={salas}
                  onListo={() => {
                    setEditando(null)
                    alCambiar()
                  }}
                  onCancelar={() => setEditando(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="w-6 shrink-0 text-center text-sm font-semibold text-slate-400">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-tinta">
                      <span className="min-w-0 break-words">{p.nombreCompleto}</span>
                      {i === 0 ? <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold uppercase text-white">Sigue</span> : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span className={cn('font-semibold', p.minutosEsperando >= 25 ? 'text-red-600' : p.minutosEsperando >= 10 ? 'text-amber-600' : 'text-emerald-700')}>
                        {minutosLegibles(p.minutosEsperando)}
                      </span>
                      {p.registradaPor ? ` · la registró ${p.registradaPor.nombre}` : ''}
                    </p>
                  </div>
                  {ordenLibre ? (
                    <Button size="sm" variant={i === 0 ? 'primary' : 'secondary'} className="min-h-11" disabled={enVuelo} onClick={() => onLlamar(p)}>
                      <Megaphone size={15} weight="bold" aria-hidden="true" />
                      Llamar
                    </Button>
                  ) : null}
                  <BotonesDePersona persona={p} onEditar={() => setEditando(p.id)} alCambiar={alCambiar} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function SinConexionAlPuesto({ mensaje, onReintentar, onCambiar }: { mensaje: string; onReintentar: () => void; onCambiar: () => void }) {
  return (
    <div className="rounded-2xl border border-borde bg-superficie p-6 text-center">
      <p className="text-base font-semibold text-tinta">No se pudo abrir la ventanilla</p>
      <p className="mt-1 text-sm text-slate-500">{mensaje}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="secondary" onClick={onReintentar}>
          <ArrowClockwise size={16} weight="bold" aria-hidden="true" />
          Intentar de nuevo
        </Button>
        <Button variant="ghost" onClick={onCambiar}>
          Cambiar de ventanilla
        </Button>
      </div>
    </div>
  )
}
