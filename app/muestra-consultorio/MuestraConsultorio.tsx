'use client'

/**
 * La vista del medico (SPEC-45) con un escritorio de mentira que cambia como
 * lo haria el Backend. Solo desarrollo.
 */
import { useMemo, useState } from 'react'
import { toast } from '@/components/ui/toast'
import type { EscritorioDelBackend, FilaDeLaAgendaDelMedico, GrupoDeLaAgendaDelMedico, TicketDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { hoyEnColombia } from '@/lib/api/cliente'
import { nombreLegible } from '@/lib/consultorio/vista-del-medico'
import { VistaDelMedico, type AccionesDelMedico } from '@/app/consultorio/VistaDelMedico'

const PACIENTES: [string, string, string, string | null, GrupoDeLaAgendaDelMedico][] = [
  ['MARÍA JOSÉ PÉREZ SUÁREZ', '1067839204', '10:00', '09:27', 'IN_SERVICE'],
  ['Luis Eduardo Martínez Ríos', '1098765432', '09:45', '09:40', 'WAITING'],
  ['Ana Carolina Gómez Barrera', '1123456789', '10:15', '10:12', 'WAITING'],
  ['Jorge Andrés Torres Niño', '1234567890', '10:45', '10:41', 'WAITING'],
  ['Valentina Cuevas Mendoza', '1345678901', '11:15', '11:10', 'WAITING'],
  ['Fernando Alberto Ruiz Pardo', '1456789012', '11:45', '11:43', 'WAITING'],
  ['Carlos Mario Díaz Vega', '1011223344', '07:30', '07:22', 'ATTENDED'],
  ['Luz Marina Ortega Paz', '1022334455', '08:00', '07:58', 'ATTENDED'],
  ['Pedro Pablo Quintero Rojas', '1033445566', '08:30', '08:25', 'ATTENDED'],
  ['Sandra Milena Herrera Cano', '1044556677', '09:00', '08:52', 'NO_ANSWER'],
  ['Andrés Felipe Molina Soto', '1055667788', '12:15', null, 'NOT_ARRIVED'],
  ['Gloria Inés Castaño Mejía', '1066778899', '12:45', null, 'NOT_ARRIVED'],
]

/** Enviadas por admisiones (SPEC-47): sin cita ni documento. */
const ENVIADAS: [string, string, GrupoDeLaAgendaDelMedico][] = [
  ['Rosa Elena Pineda', '09:35', 'WAITING'],
  ['Óscar Iván Lozano', '10:20', 'WAITING'],
  ['Marta Cecilia Vides', '08:10', 'ATTENDED'],
]

const ESTADO: Record<GrupoDeLaAgendaDelMedico, string> = { IN_SERVICE: 'IN_ATTENTION', WAITING: 'WAITING', ATTENDED: 'ATTENDED', NO_ANSWER: 'ABSENT', NOT_ARRIVED: 'WAITING' }

function inicial(sinNadie: boolean): FilaDeLaAgendaDelMedico[] {
  const hoy = hoyEnColombia()
  const enviadas = ENVIADAS.map(([nombre, llegada, grupo], i): FilaDeLaAgendaDelMedico => ({
    appointmentId: `e${i}`,
    patientName: nombre,
    document: '',
    appointmentTime: '',
    group: grupo,
    queuePosition: null,
    recoverable: false,
    recallEndedAt: null,
    ticket: {
      id: `e${i}`,
      status: ESTADO[grupo],
      patientName: nombre,
      appointmentId: null,
      appointmentTime: null,
      arrivedAt: `${hoy}T${llegada}:00-05:00`,
      late: false,
      timesCalled: grupo === 'WAITING' ? 0 : 1,
      firstCalledAt: null,
      calledAt: null,
      servedAt: null,
      closedAt: null,
      autoClosed: false,
      closedByEndOfDay: false,
      officeId: 'o1',
      fromAdmissions: true,
    },
  }))
  const citas = PACIENTES.map(([nombre, documento, cita, llegada, grupoOriginal], i) => {
    const grupo = sinNadie && grupoOriginal === 'IN_SERVICE' ? 'ATTENDED' : grupoOriginal
    const ticket: TicketDelMedico | null = llegada
      ? {
          id: `t${i}`,
          status: ESTADO[grupo],
          patientName: nombre,
          appointmentId: `a${i}`,
          appointmentTime: cita,
          arrivedAt: `${hoy}T${llegada}:00-05:00`,
          late: llegada > cita,
          timesCalled: grupo === 'WAITING' ? 0 : 1,
          firstCalledAt: null,
          calledAt: null,
          servedAt: null,
          closedAt: null,
          autoClosed: i === 8,
          closedByEndOfDay: false,
          officeId: 'o1',
        }
      : null
    return { appointmentId: `a${i}`, patientName: nombre, document: documento, appointmentTime: cita, group: grupo, ticket, queuePosition: null, recoverable: grupo === 'NO_ANSWER', recallEndedAt: null }
  })
  return [...citas, ...enviadas]
}

function escritorioDe(agenda: FilaDeLaAgendaDelMedico[]): EscritorioDelBackend {
  // Una sola fila, por hora de llegada: con cita o enviadas por admisiones.
  const espera = agenda
    .filter((f) => f.group === 'WAITING')
    .sort((x, y) => (x.ticket?.arrivedAt ?? '').localeCompare(y.ticket?.arrivedAt ?? ''))
    .map((f, i) => ({ ...f, queuePosition: i + 1 }))
  const conPuesto = agenda.map((f) => espera.find((e) => e.appointmentId === f.appointmentId) ?? f)
  return {
    professional: { id: 'p1', name: 'Dr. Carlos Ramón de León Castillo' },
    office: { id: 'o1', name: 'Consultorio', number: 1, isActive: true },
    service: { id: 's1', name: 'Medicina General' },
    outOfUse: null,
    date: hoyEnColombia(),
    currentTicket: conPuesto.find((f) => f.group === 'IN_SERVICE')?.ticket ?? null,
    queue: espera.map((f) => f.ticket).filter((t): t is TicketDelMedico => t !== null),
    agenda: conPuesto.filter((f) => !f.ticket?.fromAdmissions),
    referred: conPuesto.flatMap((f) => (f.ticket?.fromAdmissions ? [{ ticket: f.ticket, group: f.group, queuePosition: f.queuePosition, recoverable: f.recoverable, recallEndedAt: f.recallEndedAt }] : [])),
  }
}

type Cambio = (f: FilaDeLaAgendaDelMedico) => FilaDeLaAgendaDelMedico

const a = (grupo: GrupoDeLaAgendaDelMedico, ticket: Partial<TicketDelMedico>): Cambio => (f) => ({
  ...f,
  group: grupo,
  recoverable: grupo === 'NO_ANSWER' || (grupo === 'ATTENDED' && ticket.autoClosed === true),
  ticket: f.ticket ? { ...f.ticket, ...ticket } : f.ticket,
})

export default function MuestraConsultorio({ sinNadie }: { sinNadie: boolean }) {
  const [agenda, setAgenda] = useState(() => inicial(sinNadie))
  const escritorio = useMemo(() => escritorioDe(agenda), [agenda])
  const actual = escritorio.currentTicket

  const cambiar = (id: string | undefined, cambio: Cambio) => setAgenda((filas) => filas.map((f) => (f.ticket?.id === id ? cambio(f) : f)))
  /** Llama a `id`; quien estaba en consulta queda "por confirmar", como en el Backend. */
  const llamarA = (id: string) =>
    setAgenda((filas) =>
      filas.map((f) =>
        f.ticket?.id === id
          ? a('IN_SERVICE', { status: 'IN_ATTENTION', timesCalled: (f.ticket.timesCalled ?? 0) + 1, autoClosed: false })(f)
          : f.group === 'IN_SERVICE'
            ? a('ATTENDED', { status: 'ATTENDED', autoClosed: true })(f)
            : f,
      ),
    )
  const nombre = (t: TicketDelMedico | null | undefined) => (t ? nombreLegible(t.patientName) : '')

  const acciones: AccionesDelMedico = {
    salir: () => toast.info('En la muestra no se sale'),
    repetir: () => {
      cambiar(actual?.id, a('IN_SERVICE', { timesCalled: (actual?.timesCalled ?? 0) + 1 }))
      toast.success(`Se repitió el llamado de ${nombre(actual)}`)
    },
    terminar: () => {
      cambiar(actual?.id, a('ATTENDED', { status: 'ATTENDED', autoClosed: false }))
      toast.success(`${nombre(actual)}: consulta terminada`)
    },
    noSePresento: () => {
      cambiar(actual?.id, a('NO_ANSWER', { status: 'ABSENT' }))
      toast.success(`${nombre(actual)} quedó como «No se presentó»`)
    },
    llamarSiguiente: () => {
      const siguiente = escritorio.queue[0]
      if (!siguiente) return toast.info('No hay pacientes en espera.')
      if (actual) cambiar(actual.id, a('ATTENDED', { status: 'ATTENDED', autoClosed: false }))
      llamarA(siguiente.id)
      toast.success(`Llamaste a ${nombre(siguiente)}`)
    },
    llamar: (fila) => {
      if (!fila.ticket) return
      llamarA(fila.ticket.id)
      toast.success(`Llamaste a ${nombre(fila.ticket)}`)
    },
    confirmarCierre: (fila, entro) => {
      cambiar(fila.ticket?.id, entro ? a('ATTENDED', { status: 'ATTENDED', autoClosed: false }) : a('NO_ANSWER', { status: 'ABSENT', autoClosed: false }))
      toast.success(entro ? `${nombre(fila.ticket)} quedó atendido` : `${nombre(fila.ticket)} quedó como «No se presentó»`)
    },
    volverALlamar: (fila) => {
      if (!fila.ticket) return
      llamarA(fila.ticket.id)
      toast.success(`Llamaste otra vez a ${nombre(fila.ticket)}`)
    },
  }

  return (
    <VistaDelMedico
      escritorio={escritorio}
      negocio={{ nombre: 'ESE Hospital San Rafael de Chinú', logo: null }}
      conexion="en-vivo"
      ocupado={false}
      acciones={acciones}
    />
  )
}
