'use client'

/**
 * El paciente que el doctor tiene al frente: quien es (nombre completo y
 * documento: aqui SI se muestran, es su medico tratante), que turno lleva y
 * desde cuando se le llamo. Si no hay nadie, cuantos esperan.
 */
import {
  ClipboardText,
  Clock,
  FirstAid,
  IdentificationCard,
  Info,
  MapPin,
  Stethoscope,
  UserCircle,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { horaCorta } from '@/lib/api/cliente'
import { datosDeLoQueAtiende, type DatoDeLoQueAtiende, type LoQueAtiende } from '@/lib/catalogo-del-medico/lo-que-atiende'
import { documentoLegible, iniciales } from '@/lib/consultorio/presentacion'
import type { Turno } from '@/lib/turnos/types'

const ICONO_DE_LO_QUE_ATIENDE: Record<DatoDeLoQueAtiende['tipo'], Icon> = {
  especialidad: FirstAid,
  programa: ClipboardText,
}

function Dato({ icono: Icono, etiqueta, valor, detalle }: { icono: Icon; etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icono size={21} />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="text-xs font-medium text-slate-500">{etiqueta}</p>
        <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-slate-900" title={valor}>
          {valor}
        </p>
        {detalle ? <p className="text-xs font-medium text-slate-500">{detalle}</p> : null}
      </div>
    </div>
  )
}

export function TarjetaPaciente({
  turno,
  documento,
  especialidad,
  atiende,
  consultorio,
  enEspera,
  sinCodigo = false,
}: {
  /** Especialidades y programas vigentes del medico: un dato mas por cada lista que tenga algo. */
  atiende: LoQueAtiende
  /** Con la cartelera de nombres el codigo no se muestra (el paciente no lo conoce). */
  sinCodigo?: boolean
  turno: Turno | null
  documento: string | null
  especialidad: string | null
  consultorio: string | null
  enEspera: number
}) {
  const nombre = turno?.nombrePaciente?.trim() || null
  const documentoVisible = documentoLegible(documento)

  return (
    <section
      aria-label="Paciente en atencion"
      className="overflow-hidden rounded-[1.75rem] border border-white bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(20,108,140,0.18)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-7 sm:pt-6">
        {turno ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-white shadow-sm shadow-brand-600/25">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            En consulta
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
            Consultorio libre
          </span>
        )}

      </div>

      {turno ? (
        // La llave es el turno: al cambiar de paciente la tarjeta entra de
        // nuevo, un leve deslizamiento que dice "esto cambio" sin distraer.
        <div key={turno.id} className="consultorio-aparece grid gap-6 px-5 pb-6 pt-5 sm:px-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-0">
          <div className="flex min-w-0 items-center gap-5 lg:pr-7">
            <span
              aria-hidden="true"
              className="grid h-20 w-20 shrink-0 place-items-center rounded-full border border-brand-200 bg-brand-50 text-2xl font-semibold tracking-[-0.02em] text-brand-800 sm:h-24 sm:w-24 sm:text-3xl"
            >
              {nombre ? iniciales(nombre) : <UserCircle size={44} weight="fill" />}
            </span>
            <div className="min-w-0">
              <p className="text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.025em] text-slate-900 sm:text-[2rem]">
                {nombre ?? 'Paciente de ventanilla'}
              </p>
              {documentoVisible ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium tabular-nums text-slate-500">
                  <IdentificationCard size={16} />
                  Documento {documentoVisible}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {sinCodigo ? null : (
                  <span className="inline-flex items-center rounded-full bg-brand-50 px-3.5 py-1.5 text-sm font-semibold tabular-nums text-brand-700 ring-1 ring-brand-100">
                    Turno {turno.codigo}
                  </span>
                )}
                {turno.horaCita ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-medium tabular-nums text-slate-600">
                    Cita {horaCorta(turno.horaCita)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid content-center gap-4 border-slate-100 lg:border-l lg:px-7">
            <Dato icono={Stethoscope} etiqueta="Servicio" valor={especialidad ?? '—'} />
            {datosDeLoQueAtiende(atiende).map((dato) => (
              <Dato key={dato.tipo} icono={ICONO_DE_LO_QUE_ATIENDE[dato.tipo]} etiqueta={dato.etiqueta} valor={dato.valor} />
            ))}
            <Dato
              icono={Clock}
              etiqueta="Llamado"
              valor={horaCorta(turno.horaLlamado)}
              detalle={turno.vecesLlamado > 1 ? `Llamado ${turno.vecesLlamado} veces` : 'Llamado 1 vez'}
            />
            <Dato icono={MapPin} etiqueta="Consultorio" valor={consultorio ?? '—'} />
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 lg:ml-2 lg:self-center">
            <Info size={20} className="mt-0.5 shrink-0 text-brand-600" />
            <p>
              Cuando termines, pulsa <strong className="font-semibold text-slate-900">Atendido</strong>. Si llamas al
              siguiente, o si termina tu jornada sin marcarlo, este paciente se cierra solo y queda{' '}
              <strong className="font-semibold text-slate-900">Sin confirmar</strong> en tu lista: tócalo ahí el mismo día para decir
              si vino.
            </p>
          </div>
        </div>
      ) : (
        <div key="libre" className="consultorio-aparece flex flex-col items-center px-6 pb-8 pt-4 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-slate-100 text-slate-400">
            <Stethoscope size={38} />
          </span>
          <p className="mt-4 text-xl font-semibold tracking-[-0.02em] text-slate-900">Sin paciente en atención</p>
          <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
            {enEspera > 0
              ? `Tienes ${enEspera} ${enEspera === 1 ? 'paciente esperando' : 'pacientes esperando'}. Pulsa "Llamar siguiente paciente" cuando estes listo.`
              : 'No hay pacientes esperando. Aparecen aqui en cuanto registran su llegada en admisiones.'}
          </p>
        </div>
      )}
    </section>
  )
}
