'use client'

/**
 * Piezas de la pantalla del consultorio (SPEC-19): encabezado, paciente en
 * atencion, fila de espera y la pregunta de `confirm_call`.
 */
import { ArrowClockwise, Check, Clock, MegaphoneSimple, SignOut, SpeakerHigh, Warning, X } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { EscritorioDelBackend, TicketDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { detallesDeLaConfirmacion } from '@/lib/consultorio/escritorio'
import type { PreguntaDeLlamado } from './useEscritorio'

export function Encabezado({ escritorio, alSalir }: { escritorio: EscritorioDelBackend; alSalir: () => void }) {
  const { professional, office, service } = escritorio
  const consultorio = office ? (office.number !== null ? `${office.name} · N.º ${office.number}` : office.name) : 'Sin consultorio asignado'
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-tinta-suave">{service?.name ?? 'Sin servicio'}</p>
        <h1 className="mt-0.5 truncate text-2xl font-semibold tracking-[-0.02em] text-tinta">{professional.name}</h1>
        <p className="mt-1 text-sm font-semibold text-primario">{consultorio}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={alSalir}>
        <SignOut size={16} weight="bold" />
        Salir
      </Button>
    </header>
  )
}

export function AvisoFueraDeUso({ texto }: { texto: string }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
      <Warning size={18} weight="fill" className="mt-0.5 shrink-0" />
      <p>{texto} No se puede llamar pacientes mientras tanto.</p>
    </div>
  )
}

export function AvisoDeLectura({ texto, alReintentar }: { texto: string; alReintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      <p>{texto}</p>
      <Button variant="secondary" size="sm" onClick={alReintentar}>
        <ArrowClockwise size={15} weight="bold" />
        Reintentar
      </Button>
    </div>
  )
}

const vecesLlamado = (n: number) => (n === 1 ? 'Llamado 1 vez' : `Llamado ${n} veces`)

interface AccionesEnAtencion {
  apagado: boolean
  ocupado: boolean
  alRepetir: () => void
  alAtendido: () => void
  alAusente: () => void
}

export function PacienteEnAtencion({ ticket, ...acciones }: { ticket: TicketDelMedico | null } & AccionesEnAtencion) {
  if (!ticket) {
    return (
      <section aria-label="Paciente en atención" className="rounded-2xl border border-dashed border-borde bg-superficie px-6 py-10 text-center">
        <p className="text-base font-semibold text-tinta">No hay nadie en atención</p>
        <p className="mt-1 text-sm text-tinta-suave">Llama al siguiente paciente de la fila.</p>
      </section>
    )
  }
  const { apagado, ocupado } = acciones
  return (
    <section aria-label="Paciente en atención" className="rounded-2xl border border-borde bg-superficie p-6 shadow-[var(--sombra-sm)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">En atención</p>
          <p className="mt-1 text-5xl font-bold tabular-nums tracking-[-0.03em] text-primario">{ticket.code}</p>
          <p className="mt-2 truncate text-xl font-semibold text-tinta">{ticket.patientName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-tinta-suave">
            {ticket.appointmentTime && (
              <span className="inline-flex items-center gap-1">
                <Clock size={15} />
                Cita {ticket.appointmentTime}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <SpeakerHigh size={15} />
              {vecesLlamado(ticket.timesCalled)}
            </span>
            {ticket.late && <Badge tone="amber">Llegó tarde</Badge>}
          </div>
        </div>
      </div>
      <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
        <Button variant="secondary" size="lg" onClick={acciones.alRepetir} disabled={apagado || ocupado}>
          <MegaphoneSimple size={18} weight="bold" />
          Repetir
        </Button>
        <Button size="lg" onClick={acciones.alAtendido} disabled={ocupado} className="bg-emerald-600 hover:bg-emerald-700">
          <Check size={18} weight="bold" />
          Atendido
        </Button>
        <Button variant="secondary" size="lg" onClick={acciones.alAusente} disabled={ocupado} className="text-red-700 hover:text-red-800">
          <X size={18} weight="bold" />
          No se presentó
        </Button>
      </div>
    </section>
  )
}

export function FilaDeEspera({
  fila,
  apagado,
  ocupado,
  alLlamarSiguiente,
}: {
  fila: TicketDelMedico[]
  apagado: boolean
  ocupado: boolean
  alLlamarSiguiente: () => void
}) {
  return (
    <section aria-labelledby="titulo-fila" className="rounded-2xl border border-borde bg-superficie p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="titulo-fila" className="text-base font-semibold text-tinta">
          Fila de espera <span className="font-medium text-tinta-suave">({fila.length})</span>
        </h2>
      </div>
      <Button size="lg" className="mt-4 w-full" onClick={alLlamarSiguiente} disabled={apagado || ocupado} loading={ocupado}>
        <MegaphoneSimple size={18} weight="bold" />
        Llamar siguiente
      </Button>
      {fila.length === 0 ? (
        <p className="mt-4 text-center text-sm text-tinta-suave">No hay pacientes en espera.</p>
      ) : (
        <ol className="mt-4 divide-y divide-borde">
          {fila.map((ticket, i) => (
            <li key={ticket.id} className="flex items-center gap-3 py-2.5">
              <span className="w-6 text-right text-sm font-semibold tabular-nums text-tinta-suave">{i + 1}</span>
              <span className="w-16 font-semibold tabular-nums text-tinta">{ticket.code}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-tinta">{ticket.patientName}</span>
              {ticket.late && <Badge tone="amber">Tarde</Badge>}
              {ticket.appointmentTime && <span className="text-sm tabular-nums text-tinta-suave">{ticket.appointmentTime}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function PreguntaAntesDeLlamar({
  pregunta,
  alAceptar,
  alCancelar,
}: {
  pregunta: PreguntaDeLlamado | null
  alAceptar: () => void
  alCancelar: () => void
}) {
  const c = pregunta?.confirmacion
  return (
    <Modal
      open={pregunta !== null}
      onClose={alCancelar}
      title="¿Llamarlo de todas formas?"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={alCancelar}>
            Cancelar
          </Button>
          <Button onClick={alAceptar}>Sí, llamarlo</Button>
        </>
      }
    >
      {pregunta && c && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-tinta">{pregunta.mensaje}</p>
          <div className="rounded-xl bg-canvas px-4 py-3">
            <p className="text-lg font-bold tabular-nums text-primario">{c.code}</p>
            <p className="text-sm font-semibold text-tinta">{c.patientName}</p>
            <ul className="mt-2 space-y-1 text-sm text-tinta-suave">
              {detallesDeLaConfirmacion(c).map((linea) => (
                <li key={linea}>{linea}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Modal>
  )
}
