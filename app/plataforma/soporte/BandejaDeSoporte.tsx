'use client'

/**
 * Los tickets de todas las instituciones (SPEC-66): de que institucion es, con el
 * nombre completo, y quien escribe con su cargo (SPEC-72). Primero los de prioridad.
 */
import { useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Bell, BellRinging, Buildings, CalendarX, ChatsCircle, CheckCircle, Clock, Lightning, Lock, MapPin, PauseCircle, WarningCircle } from '@phosphor-icons/react'
import { BotonDeVolver, CargandoConversacion, FalloDeLaConversacion, NotaDelTicket } from '@/components/soporte/Conversacion'
import { Mensajes } from '@/components/soporte/Mensajes'
import { EstadoDelOtro } from '@/components/soporte/EnVivo'
import { EtiquetaDelRol } from '@/components/soporte/EtiquetaDelRol'
import { ICONO_DEL_TEMA } from '@/components/soporte/NuevoTicket'
import { Redactor } from '@/components/soporte/Redactor'
import { irA } from '@/components/soporte/SoporteDelUsuario'
import { useAvisosEnEsteEquipo } from '@/components/soporte/useAvisosEnEsteEquipo'
import { useAhora, useAltoQueQueda, useEscribiendo, useTicket, useTickets } from '@/components/soporte/useSoporte'
import { VentanaDeAvisos } from '@/components/soporte/VentanaDeAvisos'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { cambiarPrioridad, cerrarTicket } from '@/lib/api/soporte'
import { RUTA_SOPORTE_DE_LA_PLATAFORMA, type DetalleDelTicket, type HorarioDeSoporte, type TicketDeSoporte } from '@/lib/contratos/soporte'
import { useValorConRetraso } from '@/lib/hooks'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import { archivosDe, conPunto, cuandoFue, cuandoSeAtiende, ESTADOS, horaDe, institucionDe, nombreDelTema, sedeDe } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { VentanaDelHorario } from './VentanaDelHorario'
import estilos from '@/components/soporte/soporte.module.css'

const BASE = RUTA_SOPORTE_DE_LA_PLATAFORMA
const CUANTOS = 100

function porQueNoSeAtiende({ closure, holiday }: HorarioDeSoporte): string {
  if (closure) return closure.note ? `Cerrado hoy (${closure.note}).` : 'Cerrado hoy.'
  return holiday ? 'Festivo.' : 'Fuera de jornada.'
}

/** Que pasa con los tickets mientras no se atiende: cerrados, o guardados si el dueño los recibe. */
function mientrasTanto({ receiving, opensAt }: HorarioDeSoporte, ahora: Date): string {
  const hasta = opensAt ? ` hasta ${cuandoSeAtiende(opensAt, ahora)}` : ''
  return `${receiving ? 'Los tickets quedan guardados' : 'No se reciben tickets'}${hasta}; los de prioridad siguen.`
}

function Jornada({ horario, ahora }: { horario: HorarioDeSoporte; ahora: Date }) {
  return (
    <div className="space-y-1 border-b border-borde px-4 py-2.5 text-[13px] leading-5 text-tinta-suave">
      <p className="flex items-start gap-2.5">
        <span aria-hidden="true" className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', horario.attending ? 'bg-emerald-500' : 'bg-amber-500')} />
        {horario.attending ? (
          <span>
            <strong className="font-semibold text-tinta">En jornada</strong>
            {horario.until ? ` hasta las ${horaDe(horario.until)}` : ''}
          </span>
        ) : (
          <span>
            <strong className="font-semibold text-tinta">{porQueNoSeAtiende(horario)}</strong> {mientrasTanto(horario, ahora)}
          </span>
        )}
      </p>
      {horario.upcoming ? (
        <p className="flex items-start gap-1.5">
          <CalendarX size={14} className="-ml-[3px] mt-[3px] shrink-0 text-amber-600" aria-hidden="true" />
          {horario.upcoming}
        </p>
      ) : null}
    </div>
  )
}

function Fila({ ticket, abierto, ahora, escribiendo, alAbrir }: { ticket: TicketDeSoporte; abierto: boolean; ahora: Date; escribiendo: boolean; alAbrir: () => void }) {
  const Icono = ICONO_DEL_TEMA[ticket.topic]
  const sinLeer = ticket.unread > 0
  const sede = sedeDe(ticket.business)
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
          {/* El nombre va completo: es lo que dice desde donde escriben. */}
          <span className={cn('block break-words text-sm leading-5 text-tinta', sinLeer ? 'font-bold' : 'font-semibold')}>{institucionDe(ticket.business)}</span>
          {sede ? (
            <span className="mt-0.5 flex items-start gap-1 text-[13px] leading-5 text-tinta-suave">
              <MapPin size={14} className="mt-[3px] shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{sede}</span>
            </span>
          ) : null}
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <EtiquetaDelRol rol={ticket.requester.role} />
            <span className="min-w-0 break-words text-[13px] leading-5 text-tinta">{ticket.requester.name}</span>
          </span>
          <span className={cn('mt-1.5 block truncate text-[13px] leading-5', sinLeer ? 'font-medium text-tinta' : 'text-tinta-suave')}>
            {escribiendo ? (
              <span className="font-semibold text-emerald-700">Escribiendo…</span>
            ) : (
              <>
                {ticket.last.fromSupport ? 'Tú: ' : ''}
                {ticket.last.text}
              </>
            )}
          </span>
          <span className="mt-1 flex min-h-5 items-center justify-between gap-3">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2">
              {ticket.isPriority ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                  <Lightning size={14} weight="fill" aria-hidden="true" />
                  Prioridad
                </span>
              ) : null}
              <span className="text-xs text-tinta-suave">{nombreDelTema(ticket.topic)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <time dateTime={ticket.last.at} className={cn('text-xs tabular-nums', sinLeer ? 'font-semibold text-brand-700' : 'text-tinta-suave')}>
                {cuandoFue(ticket.last.at, ahora)}
              </time>
              {sinLeer ? (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primario px-1.5 text-[11px] font-bold tabular-nums text-white">
                  {ticket.unread}
                  <span className="sr-only"> sin leer</span>
                </span>
              ) : null}
            </span>
          </span>
        </span>
      </button>
    </li>
  )
}

/** Quien pide ayuda, a la vista mientras se responde. */
function QuienEscribe({ ticket, enLinea, escribiendo }: { ticket: TicketDeSoporte; enLinea: boolean; escribiendo: boolean }) {
  return (
    <div className="min-w-0 flex-1 basis-60">
      <h2 className="flex items-start gap-2 text-base font-semibold leading-6 text-tinta">
        <Buildings size={18} className="mt-[3px] shrink-0 text-brand-700" aria-hidden="true" />
        <span className="min-w-0 break-words">{institucionDe(ticket.business)}</span>
      </h2>
      <p className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-tinta-suave">
        <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{sedeDe(ticket.business) ?? 'Sin municipio'}</span>
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-tinta-suave">
        <EtiquetaDelRol rol={ticket.requester.role} />
        <span className="min-w-0 break-words font-medium text-tinta">{ticket.requester.name}</span>
        {ticket.state === 'closed' ? null : (
          <span role="status" className="ml-1">
            <EstadoDelOtro enLinea={enLinea} escribiendo={escribiendo} ausente="No está en el chat" />
          </span>
        )}
      </div>
    </div>
  )
}

function TicketAbierto({ id, ahora, escribiendo, alVolver }: { id: string; ahora: Date; escribiendo: boolean; alVolver: () => void }) {
  const { detalle, error, recargar, poner } = useTicket(BASE, id)
  const [ocupado, setOcupado] = useState(false)
  const [cerrando, setCerrando] = useState(false)

  if (error && !detalle) return <FalloDeLaConversacion error={error} alReintentar={recargar} />
  if (!detalle) return <CargandoConversacion />

  const { ticket, schedule, other } = detalle
  const nombre = ticket.requester.name.split(' ')[0]
  const archivos = archivosDe(ticket.messages)

  function alCambiar(nuevo: DetalleDelTicket) {
    poner(nuevo)
    avisarSoporteCambiado({ ticketId: id, cambio: 'read' })
  }

  async function hacer(accion: () => Promise<DetalleDelTicket>, siFalla: string) {
    setOcupado(true)
    try {
      alCambiar(await accion())
      return true
    } catch (falla) {
      toast.error(siFalla, mensajeDeError(falla))
      return false
    } finally {
      setOcupado(false)
    }
  }

  const priorizar = (conPrioridad: boolean) => void hacer(() => cambiarPrioridad(id, conPrioridad), 'No se pudo cambiar la prioridad')

  async function cerrar() {
    if (await hacer(() => cerrarTicket(id), 'No se pudo cerrar el ticket')) {
      setCerrando(false)
      toast.success(`Ticket ${ticket.number} cerrado`, archivos ? 'Los archivos se borraron.' : undefined)
    }
  }

  let pie
  if (ticket.state === 'closed') {
    pie = (
      <NotaDelTicket icono={Lock}>
        {conPunto(ticket.closedAt ? `Cerrado: ${cuandoFue(ticket.closedAt, ahora).toLowerCase()}` : 'Cerrado')} Queda la conversación; los archivos se borraron.
      </NotaDelTicket>
    )
  } else if (ticket.state === 'paused') {
    pie = (
      <NotaDelTicket
        icono={PauseCircle}
        accion={
          <Button loading={ocupado} onClick={() => priorizar(true)}>
            <Lightning size={16} weight="fill" aria-hidden="true" />
            Dar prioridad
          </Button>
        }
      >
        <strong className="font-semibold text-tinta">{conPunto(`En pausa hasta la próxima jornada${schedule.opensAt ? `, ${cuandoSeAtiende(schedule.opensAt, ahora)}` : ''}`)}</strong> Para responder ahora, dale prioridad.
      </NotaDelTicket>
    )
  } else {
    pie = <Redactor key={ticket.id} base={BASE} detalle={detalle} alEnviar={alCambiar} sugerencia={`Responde a ${nombre}`} />
  }

  return (
    <>
      <header className="border-b border-borde px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
            <BotonDeVolver alVolver={alVolver} texto="Volver a los tickets" />
            <QuienEscribe ticket={ticket} enLinea={other.online} escribiendo={escribiendo} />
          </div>
          {ticket.state === 'closed' ? (
            <Badge tone="slate">Cerrado</Badge>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="secondary" disabled={ocupado} aria-pressed={ticket.isPriority} onClick={() => priorizar(!ticket.isPriority)} className={cn(ticket.isPriority && 'border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 hover:text-red-800')}>
                <Lightning size={16} weight={ticket.isPriority ? 'fill' : 'regular'} aria-hidden="true" />
                {ticket.isPriority ? 'Con prioridad' : 'Prioridad'}
              </Button>
              <Button variant="secondary" disabled={ocupado} onClick={() => setCerrando(true)}>
                <CheckCircle size={17} aria-hidden="true" />
                Cerrar ticket
              </Button>
            </div>
          )}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-tinta-suave">
          <span className="font-medium text-tinta">{nombreDelTema(ticket.topic)}</span>· Ticket {ticket.number} · Abierto {cuandoFue(ticket.createdAt, ahora).toLowerCase()}
          {ticket.state === 'paused' ? <Badge tone={ESTADOS.paused.tono}>{ESTADOS.paused.nombre}</Badge> : null}
        </p>
      </header>
      <Mensajes mensajes={ticket.messages} base={BASE} soySoporte puedoEscribir ahora={ahora} escribe={escribiendo ? nombre : null} />
      {pie}
      <ConfirmModal
        open={cerrando}
        onClose={() => setCerrando(false)}
        onConfirm={() => void cerrar()}
        loading={ocupado}
        title={`¿Cerrar el ticket ${ticket.number}?`}
        description={
          archivos
            ? `Se ${archivos === 1 ? 'borra para siempre el archivo' : `borran para siempre los ${archivos} archivos`} de este ticket. La conversación se conserva y nadie podrá escribir más en ella.`
            : 'La conversación se conserva, pero nadie podrá escribir más en ella.'
        }
        confirmLabel="Cerrar ticket"
        danger={archivos > 0}
      />
    </>
  )
}

type Vista = 'OPEN' | 'CLOSED'

export default function BandejaDeSoporte() {
  const abierto = useSearchParams().get('ticket')
  const [vista, setVista] = useState<Vista>('OPEN')
  const [busqueda, setBusqueda] = useState('')
  const [ventana, setVentana] = useState<'avisos' | 'horario' | null>(null)
  const q = useValorConRetraso(busqueda.trim())
  const caja = useRef<HTMLDivElement>(null)
  const ahora = useAhora()
  const escribiendo = useEscribiendo('asked')
  useAltoQueQueda(caja)
  const { lista, error, recargar } = useTickets(BASE, { status: vista, limit: CUANTOS, ...(q ? { q } : {}) })
  const avisos = useAvisosEnEsteEquipo()
  const sinAvisos = avisos.estado !== null && avisos.puede !== null && !avisos.esteId

  let contenido
  if (error && !lista) {
    contenido = (
      <div className="p-4">
        <EmptyState
          icon={WarningCircle}
          title="No se pudieron cargar los tickets"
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
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    )
  } else if (lista.items.length === 0) {
    const vacio = vista === 'OPEN' ? 'Nadie está esperando ayuda.' : 'Todavía no hay tickets cerrados.'
    contenido = <p className="px-4 py-10 text-center text-sm text-tinta-suave">{q ? 'Ningún ticket coincide con la búsqueda.' : vacio}</p>
  } else {
    contenido = (
      <>
        <ul>
          {lista.items.map((ticket) => (
            <Fila key={ticket.id} ticket={ticket} abierto={ticket.id === abierto} ahora={ahora} escribiendo={escribiendo.has(ticket.id)} alAbrir={() => irA({ ticket: ticket.id })} />
          ))}
        </ul>
        {lista.total > lista.items.length ? <p className="px-4 py-3 text-center text-xs text-tinta-suave">Se ven los {lista.items.length} más recientes de {lista.total}. Usa el buscador para llegar a los demás.</p> : null}
      </>
    )
  }

  return (
    <>
      <div ref={caja} data-abierto={abierto ? 'conversacion' : undefined} className={cn(estilos.bandeja, 'overflow-hidden rounded-xl border border-borde bg-superficie')}>
        <section className={cn(estilos.panel, estilos.panelLista)} aria-label="Tickets">
          <div className="space-y-3 border-b border-borde p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-tinta">Tickets</h2>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setVentana('horario')}>
                  <Clock size={16} aria-hidden="true" />
                  Horario
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setVentana('avisos')}>
                  {avisos.esteId ? <BellRinging size={16} weight="fill" className="text-emerald-600" aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}
                  Avisos
                </Button>
              </div>
            </div>
            <EntradaDeBusqueda value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Institución, municipio, persona o número" aria-label="Buscar ticket" />
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Qué tickets ver">
              {(['OPEN', 'CLOSED'] as const).map((valor) => (
                <button
                  key={valor}
                  type="button"
                  aria-pressed={vista === valor}
                  onClick={() => setVista(valor)}
                  className={cn(
                    'h-9 flex-1 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    vista === valor ? 'bg-superficie text-tinta' : 'text-tinta-suave hover:text-tinta',
                  )}
                >
                  {valor === 'OPEN' ? 'Abiertos' : 'Cerrados'}
                  {vista === valor && lista ? <span className="ml-1.5 tabular-nums text-tinta-suave">{lista.total}</span> : null}
                </button>
              ))}
            </div>
          </div>
          {sinAvisos ? (
            <button type="button" onClick={() => setVentana('avisos')} className="flex items-center gap-2.5 border-b border-brand-100 bg-primario-suave px-4 py-2.5 text-left text-[13px] leading-5 text-brand-900 transition-colors hover:bg-brand-100">
              <BellRinging size={18} weight="fill" className="shrink-0 text-brand-700" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Activa los avisos en este equipo</strong> para enterarte aunque Turnetix esté cerrado.
              </span>
            </button>
          ) : null}
          {lista ? <Jornada horario={lista.schedule} ahora={ahora} /> : null}
          <div className={cn(estilos.lista, 'custom-scrollbar')}>{contenido}</div>
        </section>
        <section className={cn(estilos.panel, estilos.panelAbierto)} aria-label="Conversación">
          {abierto ? (
            <TicketAbierto key={abierto} id={abierto} ahora={ahora} escribiendo={escribiendo.has(abierto)} alVolver={() => irA({})} />
          ) : (
            <div className="grid flex-1 place-items-center p-6 text-center">
              <div>
                <ChatsCircle size={40} weight="duotone" className="mx-auto text-brand-300" aria-hidden="true" />
                <p className="mt-3 text-sm text-tinta-suave">Elige un ticket para responderlo.</p>
              </div>
            </div>
          )}
        </section>
      </div>
      {ventana === 'avisos' ? <VentanaDeAvisos avisos={avisos} alCerrar={() => setVentana(null)} /> : null}
      {ventana === 'horario' ? <VentanaDelHorario alCerrar={() => setVentana(null)} /> : null}
    </>
  )
}
