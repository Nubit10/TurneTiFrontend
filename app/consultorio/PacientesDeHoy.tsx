'use client'

/**
 * "Pacientes de hoy" (SPEC-45): pestañas En espera / Ya llamados / Aún no
 * llegan, buscador y una tabla con lo que se puede hacer en cada fila
 * (llamar, confirmar si entro, volver a llamar). Solo la agenda de hoy: el
 * medico llama a los pacientes del dia (sin selector de fecha).
 *
 * `EnviadasPorAdmisiones` (SPEC-47): quien llega sin cita y mandaron a este
 * medico, con las mismas filas y botones. La fila de espera es una sola: el
 * numero y «Sigue» cuentan a todos.
 */
import { useState, type ReactNode } from 'react'
import { ArrowCounterClockwise, CalendarCheck, Check, CheckCircle, Hourglass, MegaphoneSimple, SignIn, User, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import type { EscritorioDelBackend, FilaDeLaAgendaDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { estadoDeLaFila, panelDeLaFila, type EstadoDeLaFila } from '@/lib/consultorio/escritorio'
import {
  documentoLegible,
  esQuienSigue,
  filasEnviadas,
  filtrarPorTexto,
  horaLegible,
  nombreLegible,
  pestanasDelMedico,
  tiempoEsperando,
  type PestanaDelMedico,
} from '@/lib/consultorio/vista-del-medico'
import { cn } from '@/lib/ui'
import estilos from './pacientes-de-hoy.module.css'

function EncabezadoDeTarjeta({ icono, titulo, descripcion, children }: { icono: ReactNode; titulo: string; descripcion: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
        {icono}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold leading-tight text-slate-900">{titulo}</h2>
        <p className="text-sm text-slate-500">{descripcion}</p>
      </div>
      {children}
    </div>
  )
}

export interface AccionesDeLaFila {
  llamar: (fila: FilaDeLaAgendaDelMedico) => void
  confirmarCierre: (fila: FilaDeLaAgendaDelMedico, entro: boolean) => void
  /** Mientras el Backend lo permita (`recoverable`): Por confirmar, No se presentó o Atendido. */
  volverALlamar: (fila: FilaDeLaAgendaDelMedico) => void
}

const ESTADO: Record<EstadoDeLaFila, { texto: string; clase: string }> = {
  'en-atencion': { texto: 'En consulta', clase: 'bg-brand-50 text-brand-700' },
  'en-espera': { texto: 'En espera', clase: 'bg-brand-50 text-brand-700' },
  'sin-confirmar': { texto: 'Por confirmar', clase: 'bg-amber-50 text-amber-800' },
  ausente: { texto: 'No se presentó', clase: 'bg-red-50 text-red-700' },
  atendido: { texto: 'Atendido', clase: 'bg-emerald-50 text-emerald-700' },
  'no-ha-llegado': { texto: 'No ha llegado', clase: 'bg-slate-100 text-slate-600' },
}

const PESTANAS: { clave: PestanaDelMedico; texto: string; icono: typeof UsersThree; vacia: string }[] = [
  { clave: 'espera', texto: 'En espera', icono: UsersThree, vacia: 'Ningún paciente con cita está esperando. Cuando registren su llegada, aparece aquí solo.' },
  // Tambien trae a quien no se presento y a quien falta por confirmar: "Atendidos" los contaba como vistos.
  { clave: 'atendidos', texto: 'Ya llamados', icono: CheckCircle, vacia: 'Todavía no has llamado a nadie hoy.' },
  { clave: 'sin-llegar', texto: 'Aún no llegan', icono: Hourglass, vacia: 'Todos los pacientes con cita ya llegaron.' },
]

export function PacientesDeHoy({
  escritorio,
  ahora,
  ocupado,
  acciones,
}: {
  escritorio: EscritorioDelBackend
  ahora: number
  ocupado: boolean
  acciones: AccionesDeLaFila
}) {
  const [pestana, setPestana] = useState<PestanaDelMedico>('espera')
  const [busqueda, setBusqueda] = useState('')
  const apagado = escritorio.outOfUse !== null
  const grupos = pestanasDelMedico(escritorio.agenda)
  const porPestana: Record<PestanaDelMedico, FilaDeLaAgendaDelMedico[]> = { espera: grupos.espera, atendidos: grupos.atendidos, 'sin-llegar': grupos.sinLlegar }
  const visibles = filtrarPorTexto(porPestana[pestana], busqueda)
  const buscando = busqueda.trim() !== ''
  // Lo buscado esta en otra pestaña: se ofrece ir alli.
  const enOtra = buscando && visibles.length === 0 ? PESTANAS.find((p) => p.clave !== pestana && filtrarPorTexto(porPestana[p.clave], busqueda).length > 0) : undefined

  return (
    <section aria-labelledby="titulo-pacientes-de-hoy" className="rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] sm:p-7">
      <div id="titulo-pacientes-de-hoy">
        <EncabezadoDeTarjeta
          icono={<CalendarCheck size={26} weight="duotone" />}
          titulo="Pacientes con cita hoy"
          descripcion="Tu agenda del día, por estado."
        >
          <div className="w-full sm:w-72">
            <EntradaDeBusqueda
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar paciente o documento…"
              aria-label="Buscar paciente por nombre o documento"
            />
          </div>
        </EncabezadoDeTarjeta>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Pacientes por estado" className="flex flex-wrap gap-2">
          {PESTANAS.map(({ clave, texto, icono: Icono }) => {
            const activa = pestana === clave
            const total = porPestana[clave].length
            return (
              <button
                key={clave}
                type="button"
                role="tab"
                aria-selected={activa}
                onClick={() => setPestana(clave)}
                className={cn(
                  'inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                  activa ? 'bg-brand-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                )}
              >
                <Icono size={18} weight={activa ? 'bold' : 'regular'} aria-hidden />
                {texto} ({total})
                {clave === 'atendidos' && grupos.porConfirmar > 0 ? (
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', activa ? 'bg-white text-amber-800' : 'bg-amber-100 text-amber-800')}>
                    {grupos.porConfirmar} por confirmar
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <div role="tabpanel" className="mt-4">
        <div className={cn(estilos.titulos, 'rounded-xl bg-slate-50 px-4 py-3 text-[14px] font-semibold text-slate-800')}>
          <span>#</span>
          <span>Paciente</span>
          <span>Hora de la cita</span>
          <span>Hora de llegada</span>
          <span>Estado</span>
          <span className="sr-only">Acciones</span>
        </div>

        {visibles.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            {buscando ? (
              <>
                <p>No hay nadie que coincida con «{busqueda.trim()}» en esta pestaña.</p>
                {enOtra ? (
                  <button type="button" onClick={() => setPestana(enOtra.clave)} className="mt-2 font-semibold text-brand-700 hover:underline">
                    Está en «{enOtra.texto}»: ver
                  </button>
                ) : null}
              </>
            ) : (
              PESTANAS.find((p) => p.clave === pestana)?.vacia
            )}
          </div>
        ) : (
          <ol className="divide-y divide-slate-100">
            {visibles.map((fila, i) => (
              <FilaDelPaciente
                key={fila.appointmentId}
                fila={fila}
                numero={pestana === 'espera' ? (fila.queuePosition ?? i + 1) : i + 1}
                sigue={esQuienSigue(escritorio, fila)}
                ahora={ahora}
                ocupado={ocupado}
                apagado={apagado}
                acciones={acciones}
              />
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

/** Las que envió admisiones, sin cita. Sin ninguna, no ocupa lugar. */
export function EnviadasPorAdmisiones({ escritorio, ahora, ocupado, acciones }: { escritorio: EscritorioDelBackend; ahora: number; ocupado: boolean; acciones: AccionesDeLaFila }) {
  const filas = filasEnviadas(escritorio)
  if (filas.length === 0) return null
  const enEspera = filas.filter((f) => f.group === 'WAITING')
  const ordenadas = [...enEspera, ...filas.filter((f) => f.group !== 'WAITING')]
  return (
    <section aria-label="Enviadas por admisiones" className="rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] sm:p-7">
      <EncabezadoDeTarjeta
        icono={<SignIn size={26} weight="duotone" />}
        titulo="Enviadas por admisiones"
        descripcion={`Sin cita. ${enEspera.length === 0 ? 'Nadie en espera.' : enEspera.length === 1 ? '1 en espera.' : `${enEspera.length} en espera.`} Comparten la misma fila con tus citas.`}
      />
      <ol className="mt-3 divide-y divide-slate-100">
        {ordenadas.map((fila) => (
          <FilaDelPaciente
            key={fila.appointmentId}
            fila={fila}
            numero={fila.group === 'WAITING' ? fila.queuePosition : null}
            sigue={esQuienSigue(escritorio, fila)}
            ahora={ahora}
            ocupado={ocupado}
            apagado={escritorio.outOfUse !== null}
            acciones={acciones}
          />
        ))}
      </ol>
    </section>
  )
}

export const ETIQUETA_DE_ADMISIONES = 'rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600'

const BOTON_FILA =
  'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50'

function FilaDelPaciente({
  fila,
  numero,
  sigue,
  ahora,
  ocupado,
  apagado,
  acciones,
}: {
  fila: FilaDeLaAgendaDelMedico
  /** Su lugar en la fila; null = ya no espera. */
  numero: number | null
  sigue: boolean
  ahora: number
  ocupado: boolean
  apagado: boolean
  acciones: AccionesDeLaFila
}) {
  const estado = estadoDeLaFila(fila)
  const panel = panelDeLaFila(fila, apagado)
  const ticket = fila.ticket
  const llegada = horaLegible(ticket?.arrivedAt)
  const esperando = estado === 'en-espera' ? tiempoEsperando(ticket?.arrivedAt ?? null, ahora, { corto: true }) : null
  const nombre = nombreLegible(fila.patientName) || 'Paciente sin nombre'
  const { texto, clase } = estado === 'sin-confirmar' && ticket?.closedByEndOfDay ? { texto: 'Cerrado al terminar el día', clase: ESTADO['sin-confirmar'].clase } : ESTADO[estado]

  return (
    <li
      className={cn(estilos.fila, 'px-4 py-3 transition', sigue ? 'bg-brand-50/70' : 'hover:bg-slate-50/70')}
      aria-label={sigue ? `Sigue: ${nombre}` : undefined}
    >
      <span className={cn(estilos.numero, 'text-[15px] font-semibold tabular-nums text-slate-800')}>{numero ?? '—'}</span>

      <div className={cn(estilos.paciente, 'flex items-center gap-2.5')}>
        <User size={20} className="shrink-0 text-brand-600" aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-slate-900">{nombre}</p>
          <p className="truncate text-xs text-slate-500">{ticket?.fromAdmissions ? <span className={ETIQUETA_DE_ADMISIONES}>De admisiones</span> : fila.document ? documentoLegible(fila.document) : 'Sin documento'}</p>
        </div>
      </div>

      <div className={cn(estilos.datos, 'text-sm text-slate-700')}>
        <span className={cn(estilos.cita, 'tabular-nums')}>
          <span className="sr-only">Hora de la cita: </span>
          {horaLegible(fila.appointmentTime) ?? 'Sin cita'}
        </span>
        <span className={cn(estilos.llegada, 'min-w-0')}>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="sr-only">Hora de llegada: </span>
            {llegada ?? '—'}
            {ticket?.late ? <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Tarde</span> : null}
          </span>
          {esperando ? <span className="block whitespace-nowrap text-xs text-slate-500">{esperando}</span> : null}
        </span>
      </div>

      <span className={estilos.estado}>
        <span className={cn('inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1 text-[14px] font-semibold', clase)}>
          <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
          {sigue ? 'Sigue' : texto}
        </span>
      </span>

      <div className={estilos.acciones}>
        {panel.acciones.includes('llamar') ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => acciones.llamar(fila)}
            title={sigue ? 'Llamarlo ahora' : 'Llamar a este paciente antes que a los demás'}
            className={cn(BOTON_FILA, sigue ? 'bg-brand-700 text-white hover:bg-brand-800' : 'border border-slate-200 bg-white text-brand-800 hover:bg-brand-50')}
          >
            <MegaphoneSimple size={15} weight="bold" aria-hidden />
            Llamar
          </button>
        ) : null}
        {panel.acciones.includes('si-vino') ? (
          <>
            {/* Cerrado al llamar a otro: el medico dice si de verdad entro. */}
            <button
              type="button"
              disabled={ocupado}
              onClick={() => acciones.confirmarCierre(fila, true)}
              title="¿Entró a la consulta? Sí: queda como atendido"
              aria-label={`${nombre} sí entró a la consulta`}
              className={cn(BOTON_FILA, 'bg-emerald-600 text-white hover:bg-emerald-700')}
            >
              <Check size={15} weight="bold" aria-hidden />
              Sí entró
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => acciones.confirmarCierre(fila, false)}
              title="¿Entró a la consulta? No: queda como «No se presentó»"
              aria-label={`${nombre} no vino`}
              className={cn(BOTON_FILA, 'border border-slate-200 bg-white text-red-700 hover:bg-red-50')}
            >
              No vino
            </button>
          </>
        ) : null}
        {panel.acciones.includes('volver-a-llamar') ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => acciones.volverALlamar(fila)}
            title={panel.pregunta ?? 'Lo llama otra vez al televisor de la sala'}
            className={cn(BOTON_FILA, 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50')}
          >
            <ArrowCounterClockwise size={15} weight="bold" aria-hidden />
            Volver a llamar
          </button>
        ) : null}
        {/* Vencido el plazo del Backend: hasta qué hora se podía volver a llamar. */}
        {!panel.acciones.length && panel.plazo ? <span className="self-center text-xs leading-snug text-slate-500">{panel.plazo}</span> : null}
      </div>
    </li>
  )
}
