'use client'

/**
 * «Soporte técnico» para quien pide ayuda (SPEC-66): administrador, admisionista,
 * portero y medico. A la izquierda sus tickets y a la derecha la conversacion; en
 * el celular, una cosa a la vez. Lo abierto va en la direccion (`?ticket=`,
 * `?nuevo=1`): «atras» vuelve a la lista y un enlace abre el ticket.
 */
import { useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CalendarX, ChatsCircle, Clock, Plus, WarningCircle } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import type { BaseDeSoporte, HorarioDeSoporte, TicketDeSoporte } from '@/lib/contratos/soporte'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import { ESTADOS, conPunto, cuandoFue, nombreDelRol, nombreDelTema, textoDelHorario } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { CargandoConversacion, ConversacionDelUsuario, FalloDeLaConversacion } from './Conversacion'
import { ICONO_DEL_TEMA, NuevoTicket } from './NuevoTicket'
import { useAhora, useAltoQueQueda, useEscribiendo, useTicket, useTickets } from './useSoporte'
import estilos from './soporte.module.css'

const CUANTOS = 100

export function irA(parametros: Record<string, string>, { reemplazar = false } = {}) {
  const consulta = new URLSearchParams(parametros).toString()
  const direccion = window.location.pathname + (consulta ? `?${consulta}` : '')
  // Next sigue estos cambios (`useSearchParams`) sin volver a pedir la pagina.
  if (reemplazar) window.history.replaceState(null, '', direccion)
  else window.history.pushState(null, '', direccion)
}

export function FranjaDelHorario({ horario, ahora }: { horario: HorarioDeSoporte; ahora: Date }) {
  const { titulo, detalle } = textoDelHorario(horario, ahora)
  return (
    <div className="flex items-start gap-2.5 border-b border-borde px-4 py-3">
      <span aria-hidden="true" className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', horario.attending ? 'bg-emerald-500' : 'bg-amber-500')} />
      <div className="min-w-0 text-[13px] leading-5">
        <p className="text-tinta">
          <strong className="font-semibold">{titulo}.</strong> {conPunto(detalle)}
        </p>
        <p className="flex items-start gap-1 text-tinta-suave">
          <Clock size={14} className="mt-[3px] shrink-0" aria-hidden="true" />
          {horario.hours}
        </p>
        {horario.upcoming ? (
          <p className="flex items-start gap-1 font-medium text-tinta">
            <CalendarX size={14} className="mt-[3px] shrink-0 text-amber-600" aria-hidden="true" />
            {horario.upcoming}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function FilaDelTicket({ ticket, abierto, ahora, escribiendo, alAbrir }: { ticket: TicketDeSoporte; abierto: boolean; ahora: Date; escribiendo: boolean; alAbrir: () => void }) {
  const Icono = ICONO_DEL_TEMA[ticket.topic]
  const sinLeer = ticket.unread > 0
  return (
    <li>
      <button
        type="button"
        onClick={alAbrir}
        aria-current={abierto ? 'true' : undefined}
        className={cn(
          'flex w-full items-start gap-3 border-b border-borde px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
          abierto ? 'bg-primario-suave' : 'hover:bg-canvas',
        )}
      >
        <span className={cn('mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg', abierto ? 'bg-superficie text-brand-700' : 'bg-canvas text-slate-500')}>
          <Icono size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn('truncate text-sm text-tinta', sinLeer ? 'font-bold' : 'font-semibold')}>{nombreDelTema(ticket.topic)}</span>
            <time dateTime={ticket.last.at} className={cn('shrink-0 text-xs tabular-nums', sinLeer ? 'font-semibold text-brand-700' : 'text-tinta-suave')}>
              {cuandoFue(ticket.last.at, ahora)}
            </time>
          </span>
          {ticket.mine ? null : (
            <span className="block truncate text-[13px] text-tinta-suave">
              {ticket.requester.name} · {nombreDelRol(ticket.requester.role)}
            </span>
          )}
          <span className={cn('block truncate text-[13px] leading-5', sinLeer ? 'font-medium text-tinta' : 'text-tinta-suave')}>
            {escribiendo ? (
              <span className="font-semibold text-emerald-700">Soporte está escribiendo…</span>
            ) : (
              <>
                {ticket.last.fromSupport ? 'Soporte: ' : ticket.mine ? 'Tú: ' : ''}
                {ticket.last.text}
              </>
            )}
          </span>
          <span className="mt-1.5 flex items-center justify-between gap-2">
            <Badge tone={ESTADOS[ticket.state].tono}>{ESTADOS[ticket.state].nombre}</Badge>
            {sinLeer ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primario px-1.5 text-[11px] font-bold tabular-nums text-white">
                {ticket.unread}
                <span className="sr-only"> sin leer</span>
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  )
}

function TicketAbierto({ base, id, ahora, escribiendo, alVolver, alAbrirOtro }: { base: BaseDeSoporte; id: string; ahora: Date; escribiendo: boolean; alVolver: () => void; alAbrirOtro: () => void }) {
  const { detalle, error, recargar, poner } = useTicket(base, id)
  if (error && !detalle) return <FalloDeLaConversacion error={error} alReintentar={recargar} />
  if (!detalle) return <CargandoConversacion />
  return (
    <ConversacionDelUsuario
      base={base}
      detalle={detalle}
      ahora={ahora}
      escribiendo={escribiendo}
      alCambiar={(nuevo) => {
        poner(nuevo)
        avisarSoporteCambiado({ ticketId: id, cambio: 'read' })
      }}
      alVolver={alVolver}
      alAbrirOtro={alAbrirOtro}
    />
  )
}

export default function SoporteDelUsuario({ base, veTodaLaInstitucion = false }: { base: BaseDeSoporte; veTodaLaInstitucion?: boolean }) {
  const parametros = useSearchParams()
  const abierto = parametros.get('ticket')
  const creando = parametros.get('nuevo') !== null
  const [todos, setTodos] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const ahora = useAhora()
  const escribiendo = useEscribiendo('answered')
  useAltoQueQueda(caja)
  const { lista, error, recargar } = useTickets(base, { scope: todos ? 'all' : 'mine', limit: CUANTOS })

  const sinTickets = lista !== null && lista.total === 0 && !todos
  const formulario = creando || (sinTickets && !abierto)
  const alVolver = () => irA({})

  let derecha
  if (abierto) {
    derecha = <TicketAbierto key={abierto} base={base} id={abierto} ahora={ahora} escribiendo={escribiendo.has(abierto)} alVolver={alVolver} alAbrirOtro={() => irA({ nuevo: '1' })} />
  } else if (formulario && lista) {
    derecha = (
      <NuevoTicket
        base={base}
        horario={lista.schedule}
        limites={lista.limits}
        ahora={ahora}
        alAbrir={(detalle) => {
          avisarSoporteCambiado({ ticketId: detalle.ticket.id, cambio: 'read' })
          irA({ ticket: detalle.ticket.id }, { reemplazar: true })
        }}
        alVolver={sinTickets ? null : alVolver}
      />
    )
  } else {
    derecha = (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div>
          <ChatsCircle size={40} weight="duotone" className="mx-auto text-brand-300" aria-hidden="true" />
          <p className="mt-3 text-sm text-tinta-suave">Elige un ticket para ver la conversación.</p>
        </div>
      </div>
    )
  }

  let contenido
  if (error && !lista) {
    contenido = (
      <div className="p-4">
        <EmptyState
          icon={WarningCircle}
          title="No se pudieron cargar tus tickets"
          description={error}
          action={
            <Button variant="secondary" onClick={recargar}>
              Reintentar
            </Button>
          }
        />
      </div>
    )
  } else if (!lista) {
    contenido = (
      <div aria-hidden="true" className="space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    )
  } else if (lista.items.length === 0) {
    contenido = <p className="px-4 py-10 text-center text-sm text-tinta-suave">{todos ? 'Nadie de la institución ha abierto tickets.' : 'Aquí quedan los tickets que abras.'}</p>
  } else {
    contenido = (
      <ul>
        {lista.items.map((ticket) => (
          <FilaDelTicket key={ticket.id} ticket={ticket} abierto={ticket.id === abierto} ahora={ahora} escribiendo={escribiendo.has(ticket.id)} alAbrir={() => irA({ ticket: ticket.id })} />
        ))}
      </ul>
    )
  }

  return (
    <div
      ref={caja}
      data-abierto={abierto ? 'conversacion' : formulario ? 'formulario' : undefined}
      className={cn(estilos.bandeja, 'overflow-hidden rounded-xl border border-borde bg-superficie')}
    >
      <section className={cn(estilos.panel, estilos.panelLista)} aria-label="Tickets">
        <div className="flex min-h-16 items-center justify-between gap-3 border-b border-borde px-4 py-3">
          <h2 className="text-base font-semibold text-tinta">Soporte técnico</h2>
          {/* Sin tickets, el formulario ya esta a la vista: el boton no llevaria a ninguna parte. */}
          {sinTickets ? null : (
            <Button onClick={() => irA({ nuevo: '1' })} disabled={creando || lista?.schedule.receiving === false}>
              <Plus size={16} weight="bold" aria-hidden="true" />
              Nuevo ticket
            </Button>
          )}
        </div>
        {lista ? <FranjaDelHorario horario={lista.schedule} ahora={ahora} /> : null}
        {veTodaLaInstitucion ? (
          <div className="flex gap-1 border-b border-borde p-2" role="group" aria-label="Qué tickets ver">
            {[
              { valor: false, texto: 'Mis tickets' },
              { valor: true, texto: 'Toda la institución' },
            ].map(({ valor, texto }) => (
              <button
                key={texto}
                type="button"
                aria-pressed={todos === valor}
                onClick={() => setTodos(valor)}
                className={cn(
                  'h-9 flex-1 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  todos === valor ? 'bg-primario-suave text-brand-800' : 'text-tinta-suave hover:bg-canvas hover:text-tinta',
                )}
              >
                {texto}
              </button>
            ))}
          </div>
        ) : null}
        <div className={cn(estilos.lista, 'custom-scrollbar')}>{contenido}</div>
      </section>
      <section className={cn(estilos.panel, estilos.panelAbierto)} aria-label="Conversación">
        {derecha}
      </section>
    </div>
  )
}
