'use client'

/**
 * El paciente en atención (SPEC-45, tercera vuelta con la imagen del dueño):
 * tarjeta blanca con el título y, dentro, una franja azul clara con el
 * paciente a la izquierda (nombre, documento, turno, consulta), la pastilla
 * «En consulta» y a la derecha la hora de la cita y la de llegada. Sin nadie,
 * la misma franja dice «Sin paciente en atención» y quién espera.
 * Debajo, cuatro botones en una fila, siempre en el mismo sitio: Llamar
 * siguiente paciente, Marcar como atendido, Repetir llamado y No se presentó.
 * Los apagados se ven tenues; lo que hace cada uno va en su ayuda.
 */
import type { ReactNode } from 'react'
import { ArrowClockwise, CalendarCheck, CaretRight, CheckCircle, Flag, IdentificationCard, Play, Stethoscope, User, UserMinus } from '@phosphor-icons/react/dist/ssr'
import type { EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import { documentoLegible, filaDelTicket, horaLegible, nombreLegible, quienSigue, tiempoEsperando, vecesLlamado } from '@/lib/consultorio/vista-del-medico'
import { cn } from '@/lib/ui'
import { ETIQUETA_DE_ADMISIONES } from './PacientesDeHoy'

export interface AccionesEnConsulta {
  repetir: () => void
  terminar: () => void
  noSePresento: () => void
  /** Sin nadie en consulta: llama al siguiente. Con alguien: termina su consulta y llama al siguiente. */
  llamarSiguiente: () => void
}

/** Las dos primeras palabras del nombre: "Ana Carolina". */
const nombreCorto = (nombre: string) => nombreLegible(nombre).split(' ').slice(0, 2).join(' ')

type Tono = 'azul' | 'verde' | 'blanco' | 'rojo'

const TONO: Record<Tono, { caja: string; icono: string; flecha: string }> = {
  azul: {
    caja: 'border-transparent bg-brand-600 text-white shadow-sm hover:bg-brand-700 disabled:bg-slate-300 disabled:text-white',
    icono: 'text-white',
    flecha: 'text-white/80',
  },
  verde: {
    caja: 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50',
    icono: 'text-emerald-600',
    flecha: 'text-emerald-600/70',
  },
  blanco: {
    caja: 'border-slate-200 bg-white text-brand-900 hover:border-slate-300 hover:bg-slate-50',
    icono: 'text-brand-800',
    flecha: 'text-brand-800/60',
  },
  rojo: {
    caja: 'border-red-200 bg-red-50/70 text-red-600 hover:border-red-300 hover:bg-red-50',
    icono: 'text-red-500',
    flecha: 'text-red-400',
  },
}

function BotonDeAccion({
  tono,
  icono,
  titulo,
  tecla,
  ayuda,
  apagado,
  alTocar,
}: {
  tono: Tono
  icono: ReactNode
  titulo: string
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
        'group flex h-[58px] w-full items-center gap-3.5 rounded-xl border px-5 text-left transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none',
        t.caja,
      )}
    >
      <span aria-hidden className={cn('shrink-0', t.icono)}>
        {icono}
      </span>
      <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{titulo}</span>
      <CaretRight size={18} weight="bold" aria-hidden className={cn('shrink-0 transition group-enabled:group-hover:translate-x-0.5', t.flecha)} />
    </button>
  )
}

/** "Hora de la cita" / "Hora de llegada": ícono en un cuadro blanco y la hora en su cajita. */
function Hora({ icono, titulo, valor }: { icono: ReactNode; titulo: string; valor: string }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-sm">
        {icono}
      </span>
      <div>
        <p className="text-[13px] text-slate-600">{titulo}</p>
        <p className="mt-1 rounded-lg bg-white px-3 py-1.5 text-lg font-bold tabular-nums text-slate-900 shadow-sm">{valor}</p>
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
  const servicio = escritorio.service?.name ?? null

  const ayudaDeLlamar = !siguiente
    ? 'Nadie en espera'
    : actual
      ? `Deja a ${nombreCorto(actual.patientName)} como atendido y llama a ${nombreCorto(siguiente.ticket.patientName)}`
      : `Llama a ${nombreCorto(siguiente.ticket.patientName)} en el televisor de la sala`

  return (
    <section aria-labelledby="titulo-en-consulta" className="space-y-4">
      <div className="rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] sm:p-5">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Stethoscope size={24} />
          </span>
          <span aria-hidden className="h-8 w-[3px] rounded-full bg-brand-600" />
          <h2 id="titulo-en-consulta" className="text-xl font-bold text-slate-900">
            Paciente en atención
          </h2>
        </div>

        <div className="mt-4 rounded-2xl border border-brand-100/70 bg-gradient-to-br from-brand-50/90 via-sky-50/60 to-brand-50/90 p-4 sm:p-6">
          {actual ? (
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                <span aria-hidden className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-brand-100/80 text-brand-700">
                  <User size={36} />
                </span>
                <div className="min-w-0">
                  <p className="text-2xl font-bold tracking-[-0.01em] text-slate-900 sm:text-[28px]">{nombre}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-slate-700">
                    {fila?.document ? (
                      <span className="inline-flex items-center gap-1.5">
                        <IdentificationCard size={18} className="text-brand-700" aria-hidden />
                        Documento: {documentoLegible(fila.document)}
                      </span>
                    ) : null}
                    {actual.fromAdmissions ? <span className={ETIQUETA_DE_ADMISIONES}>De admisiones</span> : null}
                    {actual.late ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Llegó tarde</span> : null}
                  </p>
                  {servicio ? (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[15px] text-slate-700">
                      <Stethoscope size={18} className="text-brand-700" aria-hidden />
                      Consulta: {servicio}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col items-start gap-1">
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100/80 px-4 py-1.5 text-[15px] font-semibold text-emerald-700">
                  <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />
                  En consulta
                </span>
                {vecesLlamado(actual.timesCalled) ? <span className="pl-1 text-xs text-slate-500">{vecesLlamado(actual.timesCalled)}</span> : null}
              </div>

              <div className="flex flex-wrap items-center gap-6 xl:gap-0">
                <span aria-hidden className="hidden h-16 w-px bg-brand-200/70 xl:mx-6 xl:block" />
                <Hora icono={<CalendarCheck size={24} />} titulo="Hora de la cita" valor={horaLegible(actual.appointmentTime) ?? 'Sin cita'} />
                <span aria-hidden className="hidden h-16 w-px bg-brand-200/70 xl:mx-6 xl:block" />
                <Hora icono={<Flag size={24} />} titulo="Hora de llegada" valor={horaLegible(actual.arrivedAt) ?? '—'} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span aria-hidden className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white/80 text-slate-400">
                <User size={36} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold text-slate-900">Sin paciente en atención</p>
                <p className="mt-1 text-[15px] leading-6 text-slate-600">
                  {siguiente
                    ? `${nombreLegible(siguiente.ticket.patientName)} está esperando${tiempoEsperando(siguiente.ticket.arrivedAt, ahora) ? ` (${tiempoEsperando(siguiente.ticket.arrivedAt, ahora)?.toLowerCase()})` : ''}. Toca «Llamar siguiente paciente» para llamarlo a la sala.`
                    : 'No hay pacientes esperando. Aparecen aquí en cuanto registran su llegada en admisiones.'}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white/90 px-4 py-1.5 text-sm font-semibold text-slate-600 sm:self-center">
                <span aria-hidden className="h-2 w-2 rounded-full bg-slate-400" />
                Consultorio libre
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.15fr_1.1fr_1fr_1.05fr]">
        <BotonDeAccion
          tono="azul"
          icono={<Play size={22} weight="fill" />}
          titulo="Llamar siguiente paciente"
          tecla="S"
          ayuda={ayudaDeLlamar}
          apagado={ocupado || apagado || !siguiente}
          alTocar={acciones.llamarSiguiente}
        />
        <BotonDeAccion
          tono="verde"
          icono={<CheckCircle size={26} />}
          titulo="Marcar como atendido"
          tecla="A"
          ayuda={actual ? 'Ya atendiste al paciente: queda como atendido' : 'Sin paciente en atención'}
          apagado={ocupado || !actual}
          alTocar={acciones.terminar}
        />
        <BotonDeAccion
          tono="blanco"
          icono={<ArrowClockwise size={24} weight="bold" />}
          titulo="Repetir llamado"
          tecla="R"
          ayuda={actual ? 'Vuelve a anunciar al paciente en el televisor de la sala' : 'Sin paciente en atención'}
          apagado={ocupado || apagado || !actual}
          alTocar={acciones.repetir}
        />
        <BotonDeAccion
          tono="rojo"
          icono={<UserMinus size={26} />}
          titulo="No se presentó"
          tecla="N"
          ayuda={actual ? 'El paciente no entró al consultorio' : 'Sin paciente en atención'}
          apagado={ocupado || !actual}
          alTocar={acciones.noSePresento}
        />
      </div>
    </section>
  )
}
