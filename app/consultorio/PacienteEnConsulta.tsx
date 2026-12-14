'use client'

/**
 * El paciente en atención (SPEC-45, segunda vuelta con la imagen del dueño):
 * una tarjeta blanca grande con el estado arriba ("Consultorio libre" /
 * "En consulta") y, al centro, quien esta en consulta o el aviso de que no
 * hay nadie. Debajo, cuatro botones grandes siempre en el mismo sitio:
 * Llamar siguiente paciente, Atendido, Repetir llamado y No se presentó.
 * Cada uno dice en una linea que va a pasar. Los apagados se ven tenues.
 */
import type { ReactNode } from 'react'
import { ArrowClockwise, CalendarCheck, CaretRight, CheckCircle, Clock, MegaphoneSimple, Stethoscope, UserMinus } from '@phosphor-icons/react/dist/ssr'
import type { EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import { documentoLegible, filaDelTicket, horaLegible, iniciales, nombreLegible, quienSigue, tiempoEsperando, vecesLlamado } from '@/lib/consultorio/vista-del-medico'
import { cn } from '@/lib/ui'

export interface AccionesEnConsulta {
  repetir: () => void
  terminar: () => void
  noSePresento: () => void
  /** Sin nadie en consulta: llama al siguiente. Con alguien: termina su consulta y llama al siguiente. */
  llamarSiguiente: () => void
}

/** Las dos primeras palabras del nombre: "Ana Carolina". */
const nombreCorto = (nombre: string) => nombreLegible(nombre).split(' ').slice(0, 2).join(' ')

type Tono = 'principal' | 'verde' | 'gris' | 'rojo'

const TONO: Record<Tono, { caja: string; circulo: string; texto: string; detalle: string; flecha: string }> = {
  principal: {
    caja: 'border-transparent bg-brand-700 hover:bg-brand-800 shadow-sm',
    circulo: 'bg-white/15 text-white',
    texto: 'text-white',
    detalle: 'text-white/80',
    flecha: 'text-white/80',
  },
  verde: {
    caja: 'border-emerald-100 bg-emerald-50 hover:border-emerald-200 hover:bg-emerald-100/70',
    circulo: 'bg-emerald-500 text-white',
    texto: 'text-emerald-900',
    detalle: 'text-emerald-800/70',
    flecha: 'text-emerald-700/60',
  },
  gris: {
    caja: 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-100',
    circulo: 'bg-white text-slate-600 shadow-sm',
    texto: 'text-slate-800',
    detalle: 'text-slate-500',
    flecha: 'text-slate-400',
  },
  rojo: {
    caja: 'border-red-100 bg-red-50/70 hover:border-red-200 hover:bg-red-50',
    circulo: 'bg-white text-red-500 shadow-sm',
    texto: 'text-red-700',
    detalle: 'text-red-700/60',
    flecha: 'text-red-400',
  },
}

function BotonGrande({
  tono,
  icono,
  titulo,
  detalle,
  tecla,
  ayuda,
  apagado,
  alTocar,
}: {
  tono: Tono
  icono: ReactNode
  titulo: string
  detalle: string
  tecla: string
  ayuda: string
  apagado: boolean
  alTocar: () => void
}) {
  const t = TONO[tono]
  return (
    <button
      type="button"
      onClick={alTocar}
      disabled={apagado}
      title={`${ayuda} (tecla ${tecla})`}
      aria-keyshortcuts={tecla}
      className={cn(
        'group flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none',
        t.caja,
        tono === 'principal' && 'disabled:bg-slate-400 disabled:hover:bg-slate-400',
      )}
    >
      <span aria-hidden className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', t.circulo)}>
        {icono}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[15px] font-semibold', t.texto)}>{titulo}</span>
        <span className={cn('block truncate text-xs', t.detalle)}>{detalle}</span>
      </span>
      <CaretRight size={16} weight="bold" aria-hidden className={cn('shrink-0 transition group-enabled:group-hover:translate-x-0.5', t.flecha)} />
    </button>
  )
}

function Dato({ icono, titulo, valor }: { icono: ReactNode; titulo: string; valor: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5">
      <span aria-hidden className="shrink-0 text-brand-700">
        {icono}
      </span>
      <div className="min-w-0 text-left">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{titulo}</p>
        <p className="truncate text-sm font-semibold text-slate-900">{valor}</p>
      </div>
    </div>
  )
}

export function PacienteEnConsulta({
  escritorio,
  ahora,
  ocupado,
  acciones,
}: {
  escritorio: EscritorioDelBackend
  ahora: number
  ocupado: boolean
  acciones: AccionesEnConsulta
}) {
  const actual = escritorio.currentTicket
  const apagado = escritorio.outOfUse !== null
  const siguiente = quienSigue(escritorio)
  const fila = actual ? filaDelTicket(escritorio.agenda, actual) : null
  const nombre = actual ? nombreLegible(actual.patientName) || 'Paciente sin nombre' : ''

  const detalleDeLlamar = !siguiente
    ? 'Nadie en espera'
    : actual
      ? `Termina esta consulta y llama a ${nombreCorto(siguiente.ticket.patientName)}`
      : `Sigue: ${nombreCorto(siguiente.ticket.patientName)}`

  return (
    <section aria-labelledby="titulo-en-consulta" className="space-y-4">
      <div className="rounded-3xl bg-white px-5 pb-8 pt-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] sm:px-7">
        <h2 id="titulo-en-consulta" className="sr-only">
          Paciente en atención
        </h2>
        <span
          className={cn(
            'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold',
            actual ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-700',
          )}
        >
          {actual ? <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-brand-600" /> : null}
          {actual ? 'En consulta' : 'Consultorio libre'}
        </span>

        {actual ? (
          <div className="mx-auto mt-3 max-w-3xl text-center">
            <span aria-hidden className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-2xl font-bold text-brand-700">
              {iniciales(nombre)}
            </span>
            <p className="mt-4 text-2xl font-bold tracking-[-0.01em] text-slate-900 sm:text-[28px]">{nombre}</p>
            <p className="mt-1 text-[15px] text-slate-500">
              {fila?.document ? `Documento ${documentoLegible(fila.document)} · ` : ''}Turno <strong className="font-semibold text-slate-800">{actual.code}</strong>
              {actual.late ? <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Llegó tarde</span> : null}
            </p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <Dato icono={<CalendarCheck size={20} />} titulo="Hora de la cita" valor={horaLegible(actual.appointmentTime) ?? 'Sin cita'} />
              <Dato icono={<Clock size={20} />} titulo="Llegó" valor={horaLegible(actual.arrivedAt) ?? '—'} />
              <Dato icono={<Stethoscope size={20} />} titulo="Consulta" valor={escritorio.service?.name ?? '—'} />
              <Dato icono={<MegaphoneSimple size={20} />} titulo="En la sala" valor={vecesLlamado(actual.timesCalled) ?? 'Aún no llamado'} />
            </div>
          </div>
        ) : (
          <div className="mx-auto mt-2 max-w-md text-center">
            <span aria-hidden className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-slate-100 text-slate-500">
              <Stethoscope size={34} />
            </span>
            <p className="mt-4 text-lg font-bold text-slate-900">Sin paciente en atención</p>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              {siguiente
                ? `${nombreLegible(siguiente.ticket.patientName)} está esperando${tiempoEsperando(siguiente.ticket.arrivedAt, ahora) ? ` (${tiempoEsperando(siguiente.ticket.arrivedAt, ahora)?.toLowerCase()})` : ''}. Toca «Llamar siguiente paciente» para llamarlo a la sala.`
                : 'No hay pacientes esperando. Aparecen aquí en cuanto registran su llegada en admisiones.'}
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <BotonGrande
          tono="principal"
          icono={<MegaphoneSimple size={22} weight="bold" />}
          titulo="Llamar siguiente paciente"
          detalle={detalleDeLlamar}
          tecla="S"
          ayuda={actual ? 'Deja al paciente actual como atendido y llama al siguiente' : 'Llama al siguiente paciente en el televisor de la sala'}
          apagado={ocupado || apagado || !siguiente}
          alTocar={acciones.llamarSiguiente}
        />
        <BotonGrande
          tono="verde"
          icono={<CheckCircle size={22} weight="bold" />}
          titulo="Atendido"
          detalle={actual ? 'Terminar esta consulta' : 'Sin paciente'}
          tecla="A"
          ayuda="Ya atendiste al paciente: queda como atendido"
          apagado={ocupado || !actual}
          alTocar={acciones.terminar}
        />
        <BotonGrande
          tono="gris"
          icono={<ArrowClockwise size={22} weight="bold" />}
          titulo="Repetir llamado"
          detalle={actual ? 'Anunciarlo otra vez en la sala' : 'Sin paciente'}
          tecla="R"
          ayuda="Vuelve a anunciar al paciente en el televisor de la sala"
          apagado={ocupado || apagado || !actual}
          alTocar={acciones.repetir}
        />
        <BotonGrande
          tono="rojo"
          icono={<UserMinus size={22} weight="bold" />}
          titulo="No se presentó"
          detalle={actual ? 'No entró al consultorio' : 'Sin paciente'}
          tecla="N"
          ayuda="El paciente no entró al consultorio"
          apagado={ocupado || !actual}
          alTocar={acciones.noSePresento}
        />
      </div>
    </section>
  )
}
