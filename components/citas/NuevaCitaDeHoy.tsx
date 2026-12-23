'use client'

/**
 * "Nueva cita para hoy": el paciente que se presenta en el mostrador sin cita
 * y se le da una para HOY, sin buscar la tarjeta de su medico.
 *
 * UN MODAL, DOS PASOS. Primero quien es y con quien (cedula, nombre, medico);
 * despues a que hora. "Atras" no borra nada: el estado vive aqui arriba y los
 * pasos solo lo pintan. La fecha queda fijada al abrir (`celdaDeAgenda`).
 *
 * Todo sale del horario de hoy leido al abrir (`useHorarioParaAgendar`):
 * escribir la cedula o buscar al medico no pide nada al servidor. Guardar y
 * el "¿ya llego?" son los mismos de la tarjeta: los hace quien abre el modal.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { CheckCircle, Stethoscope, Warning } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { PasosDeVentana, PieDeVentana } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { BuscadorDeMedico } from './BuscadorDeMedico'
import { AvisoQueNoBloquea, PasoDeHora } from './PasoDeHoraNuevaCita'
import { estilosEstado } from './estilos-de-cita'
import { hoyEnColombia } from '@/lib/api/cliente'
import { fechaLarga } from '@/lib/api/dia-elegido'
import { aLaHora, horaEn12 } from '@/lib/turnos/tiempo'
import { useHoraDeColombiaQueAvanza } from '@/lib/hooks'
import { celdaDeAgenda, type CeldaDeAgenda } from '@/lib/citas/cita-a-mano'
import {
  citaConElMismoMedico,
  citasDeHoyDelDocumento,
  medicosDelDia,
  nombreTrasCambiarDocumento,
  proximaFranjaLibre,
  type CitaConMedico,
  type MedicoDelDia,
  type NombreDelPaciente,
} from '@/lib/citas/nueva-cita-de-hoy'
import type { CitaEnHorario, HorarioDia } from '@/lib/turnos/types'

type Paciente = { documento: string; nombre: string }

type Props = {
  /** El horario de HOY con todos sus medicos; `null` mientras llega (si se miraba otro dia, la agenda vuelve a hoy). */
  horario: HorarioDia | null
  /** No llego el horario de hoy: en vez de esperar sin fin, se dice y se ofrece reintentar. */
  falloLaCarga: boolean
  /** Tiene la seccion Profesionales: sin medicos se le ofrece ir a crearlos. */
  veProfesionales: boolean
  onReintentar: () => void
  guardando: boolean
  onCerrar: () => void
  onAgendar: (celda: CeldaDeAgenda, paciente: Paciente) => void
  /** El paciente ya tenia cita hoy y viene por ella: se confirma su llegada. */
  onConfirmarLlegada: (cita: CitaEnHorario) => void
}

export default function NuevaCitaDeHoy({ horario, falloLaCarga, veProfesionales, onReintentar, guardando, onCerrar, onAgendar, onConfirmarLlegada }: Props) {
  const formulario = useFormularioDeNuevaCita(horario)
  const enviar = () => {
    const { medico, hora } = formulario
    if (!medico) return
    onAgendar(celdaDeAgenda(formulario.hoy, { id: medico.profesionalId, nombre: medico.profesionalNombre }, hora), formulario.paciente)
  }

  return (
    <Modal
      open
      onClose={onCerrar}
      title="Nueva cita para hoy"
      description={fechaLarga(formulario.hoy)}
    >
      {horario && formulario.medicos.length > 0 ? (
        <PasosDeVentana pasos={['Paciente y médico', 'Hora de la cita']} actual={formulario.paso === 'paciente' ? 1 : 2} className="mb-5" />
      ) : null}
      {!horario ? (
        <SinHorarioDeHoy falloLaCarga={falloLaCarga} onReintentar={onReintentar} />
      ) : formulario.medicos.length === 0 ? (
        <SinMedicos veProfesionales={veProfesionales} />
      ) : formulario.paso === 'paciente' ? (
        <PasoDelPaciente formulario={formulario} onCerrar={onCerrar} onConfirmarLlegada={onConfirmarLlegada} />
      ) : formulario.medico ? (
        <PasoDeHora
          horario={horario}
          medico={formulario.medico}
          paciente={formulario.paciente}
          hora={formulario.hora}
          ahora={formulario.ahora}
          propuesta={formulario.propuesta}
          guardando={guardando}
          onHora={formulario.setHora}
          onAtras={() => formulario.setPaso('paciente')}
          onAgendar={enviar}
        />
      ) : null}
    </Modal>
  )
}

function SinHorarioDeHoy({ falloLaCarga, onReintentar }: Pick<Props, 'falloLaCarga' | 'onReintentar'>) {
  if (falloLaCarga) {
    return (
      <EmptyState
        icon={Warning}
        title="No se pudo cargar la agenda de hoy"
        description="Revisa la conexión. Se sigue intentando solo; también puedes reintentar ahora."
        action={
          <Button variant="secondary" onClick={onReintentar}>
            Reintentar
          </Button>
        }
      />
    )
  }
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Cargando la agenda de hoy">
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

/** Ningun medico atiende hoy: se dice que falta y donde se arregla, no un formulario que no se puede terminar. */
function SinMedicos({ veProfesionales }: Pick<Props, 'veProfesionales'>) {
  return (
    <EmptyState
      icon={Stethoscope}
      title="Hoy no hay médicos para agendar"
      description={`Un médico aparece aquí cuando está activo y su servicio trabaja con citas.${veProfesionales ? '' : ' Pide a quien administra el sistema que lo revise en Profesionales.'}`}
      action={
        veProfesionales ? (
          <Link href="/admin/profesionales" className={buttonVariants({ variant: 'primary' })}>
            Ir a Profesionales
          </Link>
        ) : undefined
      }
    />
  )
}

type Formulario = ReturnType<typeof useFormularioDeNuevaCita>

/** El minimo de letras del nombre que pide el servidor (`POST /api/appointments`). */
const MINIMO_DE_NOMBRE = 3

function useFormularioDeNuevaCita(horario: HorarioDia | null) {
  // El dia se fija al abrir: la cita es de este dia. La hora actual avanza cada
  // minuto para no ofrecer franjas ya pasadas; la hora que el operador ya puso
  // (`hora`) no se toca, solo se propone una al cambiar de medico.
  const [hoy] = useState(hoyEnColombia)
  const ahora = useHoraDeColombiaQueAvanza()
  const [paso, setPaso] = useState<'paciente' | 'hora'>('paciente')
  const [documento, setDocumento] = useState('')
  const [nombreDelPaciente, setNombreDelPaciente] = useState<NombreDelPaciente>({ nombre: '', deDocumento: null })
  const [medicoId, setMedicoId] = useState<string | null>(null)
  const [hora, setHora] = useState('')
  const [horaDeMedico, setHoraDeMedico] = useState<string | null>(null)
  const [faltaMedico, setFaltaMedico] = useState(false)

  const medicos = useMemo(() => (horario ? medicosDelDia(horario.bloques) : []), [horario])
  const citasDeHoy = useMemo(() => (horario ? citasDeHoyDelDocumento(horario, documento) : []), [horario, documento])
  const medico = medicos.find((m) => m.profesionalId === medicoId) ?? null
  const propuesta = useMemo(
    () => (horario && medicoId ? proximaFranjaLibre({ bloques: horario.bloques, profesionalId: medicoId, desde: ahora }) : null),
    [horario, medicoId, ahora],
  )

  // Ver `nombreTrasCambiarDocumento`: el nombre completado de una cita no
  // sobrevive a otra cedula, aunque se haya retocado.
  const escribirDocumento = (texto: string) => {
    setDocumento(texto)
    const citasDeLaCedula = horario ? citasDeHoyDelDocumento(horario, texto) : []
    setNombreDelPaciente((actual) => nombreTrasCambiarDocumento(actual, texto, citasDeLaCedula))
  }
  const escribirNombre = (texto: string) => setNombreDelPaciente((actual) => ({ ...actual, nombre: texto }))
  const elegirMedico = (elegido: MedicoDelDia) => {
    setMedicoId(elegido.profesionalId)
    setFaltaMedico(false)
  }
  // La hora propuesta se pone al llegar al paso 2, y solo si cambio el medico:
  // volver atras a corregir el nombre no pisa la hora que ya se eligio.
  const irAHora = () => {
    if (!medico) return setFaltaMedico(true)
    if (horaDeMedico !== medico.profesionalId) {
      setHora(propuesta?.hora ?? '')
      setHoraDeMedico(medico.profesionalId)
    }
    setPaso('hora')
  }
  // Una recarga en vivo puede sacar al medico elegido (se desactivo su
  // consultorio): el paso 2 no se queda vacio, se vuelve a elegir medico.
  // Se ajusta el estado al pintar, no en un efecto: asi no se ve un cuadro vacio.
  if (horario && paso === 'hora' && !medico) {
    setPaso('paciente')
    setMedicoId(null)
    setHoraDeMedico(null)
    setFaltaMedico(true)
  }
  const { nombre } = nombreDelPaciente

  return {
    hoy, ahora, paso, setPaso, documento, nombre, medicos, medico, citasDeHoy, hora, setHora, propuesta, faltaMedico,
    paciente: { documento, nombre },
    escribirDocumento, escribirNombre, elegirMedico, quitarMedico: () => setMedicoId(null), irAHora,
  }
}

/** Foco al abrir. Dos cuadros de espera: el modal enfoca su ventana en el primero. */
function useFocoAlAbrir(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    let segundo = 0
    const primero = requestAnimationFrame(() => {
      segundo = requestAnimationFrame(() => ref.current?.focus())
    })
    return () => {
      cancelAnimationFrame(primero)
      cancelAnimationFrame(segundo)
    }
  }, [ref])
}

/** Enter en un campo pasa al siguiente en vez de enviar el formulario a medias. */
function pasarAlSiguiente(e: React.KeyboardEvent, destino: React.RefObject<HTMLInputElement | null>) {
  if (e.key !== 'Enter') return
  e.preventDefault()
  destino.current?.focus()
}

function PasoDelPaciente({ formulario, onCerrar, onConfirmarLlegada }: { formulario: Formulario; onCerrar: () => void; onConfirmarLlegada: (cita: CitaEnHorario) => void }) {
  const cedulaRef = useRef<HTMLInputElement>(null)
  const nombreRef = useRef<HTMLInputElement>(null)
  const medicoRef = useRef<HTMLInputElement>(null)
  useFocoAlAbrir(cedulaRef)
  const conElMismo = citaConElMismoMedico(formulario.citasDeHoy, formulario.medico?.profesionalId ?? null)

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        formulario.irAHora()
      }}
    >
      <Campo etiqueta="Cédula del paciente">
        <Entrada
          ref={cedulaRef}
          inputMode="numeric"
          autoComplete="off"
          value={formulario.documento}
          onChange={(e) => formulario.escribirDocumento(e.target.value)}
          onKeyDown={(e) => pasarAlSiguiente(e, nombreRef)}
          placeholder="1067890123"
          required
          minLength={4}
          maxLength={20}
        />
      </Campo>

      <CitasDeHoyDelPaciente citas={formulario.citasDeHoy} onConfirmarLlegada={onConfirmarLlegada} />

      <Campo etiqueta="Nombre del paciente">
        <Entrada
          ref={nombreRef}
          autoComplete="off"
          value={formulario.nombre}
          onChange={(e) => formulario.escribirNombre(e.target.value)}
          onKeyDown={(e) => pasarAlSiguiente(e, medicoRef)}
          placeholder="Juan Carlos Pérez"
          required
          minLength={MINIMO_DE_NOMBRE}
          maxLength={80}
        />
      </Campo>

      <BuscadorDeMedico
        medicos={formulario.medicos}
        elegidoId={formulario.medico?.profesionalId ?? null}
        onElegir={formulario.elegirMedico}
        onQuitar={formulario.quitarMedico}
        campoRef={medicoRef}
        error={formulario.faltaMedico ? 'Elige el médico que va a atender al paciente.' : null}
      />

      {conElMismo ? (
        <AvisoQueNoBloquea>
          Ya tiene cita hoy {aLaHora(conElMismo.hora)} con este médico. Si viene por esa, confirma su llegada arriba en lugar
          de agendarle otra.
        </AvisoQueNoBloquea>
      ) : null}

      <PieDeVentana>
        <Button type="button" variant="secondary" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="submit">Siguiente</Button>
      </PieDeVentana>
    </form>
  )
}

/**
 * Las citas que el paciente ya tiene hoy. No se bloquea otra: el servidor la
 * permite (una consulta y luego odontologia es normal). Pero si viene por una
 * de estas, lo que toca es confirmar su llegada, no agendarle de nuevo.
 */
function CitasDeHoyDelPaciente({ citas, onConfirmarLlegada }: { citas: readonly CitaConMedico[]; onConfirmarLlegada: (cita: CitaEnHorario) => void }) {
  if (citas.length === 0) return null
  return (
    <section aria-label="Citas de hoy del paciente" className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="flex items-start gap-2 text-sm font-semibold text-amber-900">
        <Warning size={18} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
        {citas.length === 1 ? 'Este paciente ya tiene una cita hoy.' : `Este paciente ya tiene ${citas.length} citas hoy.`} Si viene por
        {citas.length === 1 ? ' ella' : ' una de ellas'}, confirma su llegada; si necesita otra cita, sigue.
      </p>
      <ul className="space-y-2">
        {citas.map((cita) => (
          <CitaYaAgendada key={cita.id} cita={cita} onConfirmarLlegada={onConfirmarLlegada} />
        ))}
      </ul>
    </section>
  )
}

function CitaYaAgendada({ cita, onConfirmarLlegada }: { cita: CitaConMedico; onConfirmarLlegada: (cita: CitaEnHorario) => void }) {
  const estilo = estilosEstado[cita.estado]
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-100 bg-white px-3 py-2">
      <span className="min-w-0">
        <span className="block text-sm font-semibold tabular-nums text-slate-900">
          {horaEn12(cita.hora)} · {cita.profesionalNombre}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
          {cita.moduloNombre ?? 'Sin consultorio'}
          <Badge tone={estilo.tono}>{estilo.etiqueta}</Badge>
        </span>
      </span>
      {cita.estado === 'PROGRAMADA' ? (
        <Button
          type="button"
          size="sm"
          onClick={() => onConfirmarLlegada(cita)}
          disabled={!!cita.noSeAdmisionaPorque}
          title={cita.noSeAdmisionaPorque ?? undefined}
        >
          <CheckCircle size={16} weight="bold" aria-hidden />
          Registrar llegada
        </Button>
      ) : null}
    </li>
  )
}
