'use client'

/**
 * Paso 2 de "Nueva cita para hoy": la hora.
 *
 * Es el mismo selector del alta desde la tarjeta (`SelectorDeHora`), con la
 * proxima franja libre del medico ya puesta y sin las horas que ya pasaron
 * (`ocultarPasadas`). Al medico de las dos jornadas se le elige primero
 * "Mañana" o "Tarde" (`JornadaDeLaNuevaCita`). Se puede cambiar a cualquier
 * minuto de SU jornada: las horas de una jornada en que el medico no atiende
 * hoy se avisan antes de enviar (`problemaConLaHoraDelMedico`), porque el
 * servidor tambien las rechaza.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, IdentificationCard, Stethoscope } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { PieDeVentana } from '@/components/ui/PasosDeVentana'
import { SelectorDeHora } from './SelectorDeHora'
import { JornadaDeLaNuevaCita } from './JornadaDeLaNuevaCita'
import { opcionesDelSelectorDeHora } from '@/lib/citas/cita-a-mano'
import {
  bloquesDelMedico,
  jornadaActiva,
  jornadasParaElegir,
  lugarDelMedico,
  jornadaParaElegirHora,
  NOMBRE_DE_JORNADA,
  primeraFranjaDeLaJornada,
  problemaConLaHoraDelMedico,
  type MedicoDelDia,
} from '@/lib/citas/nueva-cita-de-hoy'
import { horaEn12 } from '@/lib/turnos/tiempo'
import type { BloqueHorario, HorarioDia } from '@/lib/turnos/types'

type Jornada = BloqueHorario['jornada']

type Props = {
  horario: HorarioDia
  medico: MedicoDelDia
  paciente: { documento: string; nombre: string }
  hora: string
  /** La hora actual (avanza cada minuto con el modal abierto): las franjas anteriores no se sugieren. */
  ahora: string
  propuesta: { hora: string; jornada: BloqueHorario['jornada'] } | null
  guardando: boolean
  onHora: (hora: string) => void
  onAtras: () => void
  onAgendar: () => void
}

const SIN_JORNADA = { desde: '', hasta: '' }
const ID_HORA = 'hora-nueva-cita'
const ID_AGENDAR = 'agendar-nueva-cita'

/**
 * Con la hora ya propuesta, el foco espera en "Agendar cita" y Enter agenda;
 * sin propuesta, en la hora, para escribirla. Solo al llegar al paso: despues
 * el foco es de quien esta escribiendo.
 */
function useFocoDelPaso(hayPropuesta: boolean) {
  const alLlegar = useRef(hayPropuesta)
  useEffect(() => {
    document.getElementById(alLlegar.current ? ID_AGENDAR : ID_HORA)?.focus()
  }, [])
}

export function PasoDeHora(props: Props) {
  const { horario, medico, hora, ahora, propuesta } = props
  const jornada = useJornadaDeLaCita(props)
  const opciones = useOpcionesDeHora(props, jornada.activa)
  const problema = problemaConLaHoraDelMedico(hora, { bloques: horario.bloques, profesionalId: medico.profesionalId, doctor: medico.profesionalNombre })
  useFocoDelPaso(!!propuesta)

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        // Enter repetido mientras se guarda no crea una segunda cita.
        if (!problema && !props.guardando) props.onAgendar()
      }}
    >
      <ResumenDeLaCita medico={medico} paciente={props.paciente} />
      {propuesta ? null : (
        <AvisoQueNoBloquea>
          A {medico.profesionalNombre} no le quedan franjas libres hoy desde las {horaEn12(ahora)}. Puedes escribir cualquier minuto
          de su jornada; el paciente que llega tarde tambien se agenda.
        </AvisoQueNoBloquea>
      )}
      {jornada.sinFranja ? (
        <AvisoQueNoBloquea>
          A {medico.profesionalNombre} no le quedan franjas libres en {NOMBRE_DE_JORNADA[jornada.activa]} desde las {horaEn12(ahora)}. Puedes
          escribir cualquier minuto de esa jornada o elegir la otra.
        </AvisoQueNoBloquea>
      ) : null}
      <JornadaDeLaNuevaCita jornadas={jornada.jornadas} activa={jornada.activa} onElegir={jornada.elegir} />
      <div>
        <SelectorDeHora
          valor={hora}
          onCambio={props.onHora}
          jornada={opciones.jornada ?? SIN_JORNADA}
          ocupadas={opciones.ocupadas}
          sugeridas={opciones.sugeridas}
          minimo={ahora}
          ocultarPasadas
          pasoDeMinutos={horario.duracionCitaMinutos}
          id={ID_HORA}
          invalido={!!problema}
          descritoPor={problema ? 'problema-hora-nueva-cita' : undefined}
        />
        {problema ? (
          <p id="problema-hora-nueva-cita" role="alert" className="mt-1.5 text-xs font-medium leading-5 text-rose-700">
            {problema}
          </p>
        ) : null}
      </div>
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
        Al agendar se pregunta si el paciente ya llego: si ya esta aqui, entra a la fila de su medico.
      </p>
      <PieDeVentana>
        <Button type="button" variant="secondary" onClick={props.onAtras}>
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Atras
        </Button>
        <Button id={ID_AGENDAR} type="submit" loading={props.guardando} disabled={!!problema}>
          Agendar cita
        </Button>
      </PieDeVentana>
    </form>
  )
}

/**
 * "Mañana" o "Tarde": abre en la de la hora propuesta y, al tocar la otra, la
 * hora salta a su primera franja libre (o se vacia si no le queda ninguna).
 * La marcada sigue a la hora escrita a mano (`jornadaActiva`).
 */
function useJornadaDeLaCita({ horario, medico, hora, ahora, propuesta, onHora }: Props) {
  const consulta = { bloques: horario.bloques, profesionalId: medico.profesionalId, desde: ahora }
  const [elegida, setElegida] = useState<Jornada>(() => propuesta?.jornada ?? jornadaParaElegirHora(consulta) ?? 'MANANA')
  const jornadas = jornadasParaElegir(consulta)
  const activa = jornadaActiva({ hora, jornadas, elegida })
  const elegir = (jornada: Jornada) => {
    setElegida(jornada)
    onHora(primeraFranjaDeLaJornada({ ...consulta, jornada }) ?? '')
  }
  const sinFranja = !!propuesta && hora === '' && primeraFranjaDeLaJornada({ ...consulta, jornada: activa }) === null
  return { jornadas, activa, elegir, sinFranja }
}

/**
 * Solo las jornadas del medico: asi el selector muestra la elegida y no ofrece
 * franjas de una jornada en la que hoy no atiende.
 */
function useOpcionesDeHora({ horario, medico, hora, ahora }: Props, jornada: Jornada) {
  return useMemo(() => {
    const bloques = bloquesDelMedico(horario.bloques, medico.profesionalId)
    return opcionesDelSelectorDeHora({ bloques, profesionalId: medico.profesionalId, hora, jornada, horaDeCorte: ahora })
  }, [horario, medico.profesionalId, hora, ahora, jornada])
}

function ResumenDeLaCita({ medico, paciente }: Pick<Props, 'medico' | 'paciente'>) {
  return (
    <dl className="grid divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50 text-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0">
      <div className="flex items-start gap-3 px-4 py-3">
        <IdentificationCard size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-500" />
        <dt className="sr-only">Paciente</dt>
        <dd className="min-w-0">
          <span className="block truncate font-semibold text-slate-900">{paciente.nombre.trim()}</span>
          <span className="block tabular-nums text-slate-500">{paciente.documento.trim()}</span>
        </dd>
      </div>
      <div className="flex items-start gap-3 px-4 py-3">
        <Stethoscope size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-500" />
        <dt className="sr-only">Medico</dt>
        <dd className="min-w-0">
          <span className="block truncate font-semibold text-slate-900">{medico.profesionalNombre}</span>
          <span className="block truncate text-slate-500">{lugarDelMedico(medico)}</span>
        </dd>
      </div>
    </dl>
  )
}

/** Aviso que no bloquea: se lee y se sigue. */
export function AvisoQueNoBloquea({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
      {children}
    </p>
  )
}
