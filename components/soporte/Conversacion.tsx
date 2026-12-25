'use client'

/** Un ticket abierto en pantalla (SPEC-66): quien, que pasa y donde responder. */
import type { ReactNode } from 'react'
import { ArrowLeft, ChatCircleDots, Lock, PauseCircle, WarningCircle } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import type { BaseDeSoporte, DetalleDelTicket } from '@/lib/contratos/soporte'
import { ESTADOS, conPunto, cuandoFue, nombreDelRol, nombreDelTema, textoDelHorario } from '@/lib/soporte/textos'
import { EstadoDelOtro } from './EnVivo'
import { Mensajes } from './Mensajes'
import { Redactor } from './Redactor'

export function CargandoConversacion() {
  return (
    <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col gap-4 p-6">
      <div className="h-6 w-56 animate-pulse rounded-md bg-slate-100" />
      <div className="h-16 w-3/5 animate-pulse rounded-2xl bg-slate-100" />
      <div className="ml-auto h-16 w-2/5 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  )
}

export function FalloDeLaConversacion({ error, alReintentar }: { error: string; alReintentar: () => void }) {
  return (
    <div className="p-5">
      <EmptyState
        icon={WarningCircle}
        title="No se pudo abrir el ticket"
        description={error}
        action={
          <Button variant="secondary" onClick={alReintentar}>
            Reintentar
          </Button>
        }
      />
    </div>
  )
}

export function BotonDeVolver({ alVolver, texto }: { alVolver: () => void; texto: string }) {
  return (
    <button type="button" onClick={alVolver} aria-label={texto} className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-tinta-suave transition-colors hover:bg-canvas hover:text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden">
      <ArrowLeft size={20} aria-hidden="true" />
    </button>
  )
}

/** La linea que ocupa el sitio del texto cuando no se puede escribir, o la que lo acompaña. */
export function NotaDelTicket({ icono: Icono, children, accion }: { icono: typeof Lock; children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-borde bg-superficie px-4 py-3 text-sm leading-6 text-tinta-suave sm:px-6">
      <Icono size={19} className="shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 basis-56">{children}</p>
      {accion}
    </div>
  )
}

export function ConversacionDelUsuario({
  base,
  detalle,
  ahora,
  escribiendo,
  alCambiar,
  alVolver,
  alAbrirOtro,
}: {
  base: BaseDeSoporte
  detalle: DetalleDelTicket
  ahora: Date
  escribiendo: boolean
  alCambiar: (detalle: DetalleDelTicket) => void
  alVolver: () => void
  alAbrirOtro: () => void
}) {
  const { ticket, schedule, other } = detalle
  const estado = ESTADOS[ticket.state]
  const respondio = ticket.messages.some((m) => m.fromSupport && !m.automatic)
  const horario = textoDelHorario(schedule, ahora)
  const cerrado = ticket.state === 'paused' && !schedule.receiving

  let loQuePuedeHacer = 'Si quieres agregar algo, escríbelo: queda guardado.'
  if (cerrado) loQuePuedeHacer = schedule.opensAt ? 'Desde esa hora sigues escribiendo aquí mismo.' : ''

  let pie
  if (ticket.state === 'closed') {
    pie = (
      <NotaDelTicket
        icono={Lock}
        accion={
          schedule.receiving ? (
            <Button variant="secondary" onClick={alAbrirOtro}>
              Abrir otro ticket
            </Button>
          ) : null
        }
      >
        Este ticket se cerró{ticket.closedAt ? ` (${cuandoFue(ticket.closedAt, ahora).toLowerCase()})` : ''}. La conversación queda guardada; los archivos se borraron.
      </NotaDelTicket>
    )
  } else if (!ticket.mine) {
    pie = (
      <NotaDelTicket icono={ChatCircleDots}>
        Lo abrió {ticket.requester.name}. Puedes leerlo, pero solo esa persona puede escribir aquí.
      </NotaDelTicket>
    )
  } else {
    pie = (
      <>
        {ticket.state === 'paused' ? (
          <NotaDelTicket icono={PauseCircle}>
            <strong className="font-semibold text-tinta">{horario.titulo}.</strong> {conPunto(horario.detalle)} {loQuePuedeHacer}
          </NotaDelTicket>
        ) : null}
        <Redactor key={ticket.id} base={base} detalle={detalle} alEnviar={alCambiar} sugerencia={respondio ? 'Escribe tu respuesta' : 'Agrega algo más'} cerrado={cerrado} />
      </>
    )
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-borde px-4 py-3 sm:px-6">
        <BotonDeVolver alVolver={alVolver} texto="Volver a mis tickets" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-tinta">{nombreDelTema(ticket.topic)}</h2>
          <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-tinta-suave">
            <span className="truncate">
              Ticket {ticket.number} · {ticket.mine ? 'Soporte Turnetix' : `${ticket.requester.name}, ${nombreDelRol(ticket.requester.role).toLowerCase()}`}
            </span>
            {ticket.mine && ticket.state === 'open' ? (
              <span className="shrink-0" role="status">
                <EstadoDelOtro enLinea={other.online} escribiendo={escribiendo} />
              </span>
            ) : null}
          </p>
        </div>
        <Badge tone={estado.tono}>{estado.nombre}</Badge>
      </header>
      <Mensajes mensajes={ticket.messages} base={base} soySoporte={false} puedoEscribir={ticket.mine} ahora={ahora} escribe={escribiendo ? 'Soporte Turnetix' : null} />
      {pie}
    </>
  )
}
