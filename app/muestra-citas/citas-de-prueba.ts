/**
 * Citas de mentira para `/muestra-citas` (SPEC-58): la agenda, la busqueda de
 * la llegada, la carga de un archivo y los formatos guardados. Lo demas lo
 * contesta el Backend de prueba comun. Los pacientes son inventados.
 */
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'
import { hoyEnColombia } from '@/lib/api/cliente'
import type { FormatoDelArchivo } from '@/lib/contratos/carga-de-agenda'

type Objeto = Record<string, unknown>

const json = (cuerpo: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
const error = (status: number, message: string, extra: Objeto = {}) => json({ statusCode: status, message, ...extra }, status)

interface CitaDePrueba {
  id: string
  hora: string
  paciente: string
  documento: string | null
  medico: { id: string; nombre: string; consultorio: string }
  dia: string
  ticketId?: string
}

const RUIZ = { id: 'med-1', nombre: 'DRA. ANA RUIZ', consultorio: 'CONS 01' }
const LEON = { id: 'med-2', nombre: 'DR. CARLOS LEON', consultorio: 'CONS 02' }
const hoy = hoyEnColombia()
const OTRO_DIA = new Date(Date.parse(`${hoy}T12:00:00-05:00`) + 5 * 86_400_000).toISOString().slice(0, 10)

/** Dos "Ana María Pérez": se distinguen por la hora y el medico. */
const CITAS: CitaDePrueba[] = [
  { id: 'c-1', hora: '08:00', paciente: 'Lázaro Pérez Gómez', documento: null, medico: RUIZ, dia: hoy },
  { id: 'c-2', hora: '08:20', paciente: 'Ana María Pérez', documento: null, medico: RUIZ, dia: hoy },
  { id: 'c-3', hora: '09:00', paciente: 'Carlos Mario Rodríguez Castellanos de la Hoz', documento: '1067890123', medico: RUIZ, dia: hoy },
  { id: 'c-4', hora: '08:40', paciente: 'Ana María Pérez', documento: '1067111222', medico: LEON, dia: hoy },
  { id: 'c-5', hora: '14:20', paciente: 'Luisa Fernanda Ríos', documento: null, medico: LEON, dia: hoy },
  { id: 'c-6', hora: '10:00', paciente: 'Pedro Pablo Pérez', documento: null, medico: LEON, dia: OTRO_DIA },
]

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const deLaAgenda = (c: CitaDePrueba) => ({
  id: c.id,
  time: c.hora,
  patientName: c.paciente,
  patientDocument: c.documento,
  status: c.ticketId ? 'PRESENTED' : 'SCHEDULED',
  ticket: c.ticketId ? { id: c.ticketId, status: 'WAITING', late: false } : null,
})

const deLaBusqueda = (c: CitaDePrueba) => ({
  ...deLaAgenda(c),
  scheduledAt: `${c.dia}T${c.hora}:00-05:00`,
  professionalId: c.medico.id,
  professionalName: c.medico.nombre,
  serviceName: 'Consulta externa',
  office: c.medico.consultorio,
})

function agenda(cuerpo: Objeto) {
  const manana = cuerpo.shift !== 'AFTERNOON'
  const buscado = sinTildes(String(cuerpo.q ?? ''))
  const delDia = CITAS.filter((c) => c.dia === cuerpo.date)
  const deJornada = (c: CitaDePrueba, m: boolean) => c.hora < '12:00' === m
  const cards = [RUIZ, LEON].flatMap((medico) => {
    const suyas = delDia.filter((c) => c.medico === medico && deJornada(c, manana) && sinTildes(c.paciente).includes(buscado))
    if (suyas.length === 0) return []
    return [{
      professionalId: medico.id, name: medico.nombre, serviceId: 'srv-1', service: 'Consulta externa', officeId: `ofi-${medico.id}`, office: medico.consultorio,
      officeServiceId: 'srv-1', officeService: 'Consulta externa', officeNumber: Number(medico.consultorio.slice(-2)), temporary: false,
      matchedBy: buscado ? 'patient' : null, total: suyas.length, attended: 0, appointments: suyas.map(deLaAgenda), hasMore: false,
    }]
  })
  const jornada = (shift: string, label: string, from: string, to: string, m: boolean) => ({ shift, label, from, to, appointments: delDia.filter((c) => deJornada(c, m)).length, slots: [] })
  return {
    date: cuerpo.date,
    shift: cuerpo.shift ?? 'MORNING',
    summary: { appointments: delDia.length, attended: 0, professionals: 2 },
    shifts: [jornada('MORNING', 'Jornada de la mañana', '07:00', '12:00', true), jornada('AFTERNOON', 'Jornada de la tarde', '14:00', '18:00', false)],
    cards,
  }
}

const COLUMNAS = [
  { header: 'Día', samples: ['01/13/2027', '01/14/2027'] },
  { header: 'Desde', samples: ['14:30', '15:00', '15:30'] },
  { header: 'Médico tratante', samples: ['Luis Díaz', 'Marta Gil'] },
  { header: 'Nombres', samples: ['Ana María', 'Eva', 'Juan Camilo'] },
  { header: 'Apellidos', samples: ['Pérez Gómez', 'Ríos', 'Vargas'] },
  { header: 'Especialidad', samples: ['Cardiología'] },
  { header: 'Observaciones', samples: [] },
]

const formatos: (Required<FormatoDelArchivo> & { id: string; updatedAt: string })[] = [
  {
    id: 'for-1',
    name: 'Excel de la clínica del norte',
    columns: { date: 'Fecha', time: 'Hora', professional: 'Doctor', patientName: 'Paciente', document: 'Cédula' },
    dateOrder: 'DMY',
    nameOrder: 'LAST_NAME_FIRST',
    updatedAt: new Date().toISOString(),
  },
]

const SIN_CONSULTORIO = [
  { id: 'med-1', name: 'ANA MARIA RUIZ DIAZ' },
  { id: 'med-2', name: 'CARLOS LEON PADILLA' },
]

const cargada = (format: { name: string; source: string }) =>
  json(
    {
      format,
      moved: 2,
      toConfigure: SIN_CONSULTORIO,
      result: {
        title: 'Agenda cargada',
        message: 'Agenda del martes cargada: 41 pacientes.',
        tone: 'success',
        hiddenNotice: null,
        notices: ['2 citas cambiaron de hora y se movieron.', '2 médicos no tienen consultorio y no pueden llamar.'],
      },
      errors: [],
    },
    201,
  )

function cargar(cuerpo: FormData): Response {
  const archivo = (cuerpo.get('file') as File).name.toLowerCase()
  const texto = cuerpo.get('format')
  const formato = typeof texto === 'string' ? (JSON.parse(texto) as FormatoDelArchivo) : null
  const guardado = formatos.find((f) => f.columns.date === 'Día')
  if (!formato && !guardado && !archivo.includes('kubapp')) {
    const mensaje = 'Este archivo tiene un formato nuevo.'
    if (new URLSearchParams(window.location.search).get('admin') === '0') {
      return error(409, `${mensaje} Pide al administrador que lo configure.`, { requiresConfirmation: 'unknown-format' })
    }
    return error(409, `${mensaje} Indica qué es cada columna.`, {
      requiresConfirmation: 'unknown-format',
      columns: COLUMNAS,
      suggested: { columns: { date: 'Día', time: 'Desde', professional: 'Médico tratante', patientFirstName: 'Nombres' }, dateOrder: 'DMY', nameOrder: 'FIRST_NAME_FIRST' },
    })
  }
  if (archivo.includes('pasado') && !cuerpo.get('confirmPastDays')) {
    return error(409, 'El archivo trae días que ya pasaron.', { requiresConfirmation: 'past-day', dates: ['2026-12-01'] })
  }
  if (formato?.name) formatos.push({ ...formato, name: formato.name, id: `for-${Date.now()}`, updatedAt: new Date().toISOString() })
  return cargada(formato?.name ? { name: formato.name, source: 'saved' } : { name: 'Kubapp', source: 'builtin' })
}

function vistaPrevia(cuerpo: FormData): Response {
  const formato = JSON.parse(String(cuerpo.get('format'))) as FormatoDelArchivo
  if (!formato.columns.time) return error(400, 'La columna "Día" no trae la hora. Di qué columna la trae.')
  // 01/13/2027 no existe como dia/mes: con ese orden no se lee ninguna.
  const mal = formato.dateOrder !== 'MDY'
  const nombre = (nombres: string, apellidos: string) => (formato.nameOrder === 'FIRST_NAME_FIRST' ? `${nombres} ${apellidos}` : `${apellidos} ${nombres}`)
  return json({
    format: { name: 'Vista previa', source: 'saved' },
    valid: mal ? 0 : 41,
    rejected: mal ? 42 : 1,
    dates: mal ? [] : ['2027-01-13', '2027-01-14'],
    rows: mal
      ? []
      : [
          { row: 2, date: '2027-01-13', time: '14:30', patientName: nombre('Ana María', 'Pérez Gómez'), patientDocument: null, professional: nombre('Luis', 'Díaz') },
          { row: 3, date: '2027-01-13', time: '15:00', patientName: nombre('Juan Camilo', 'Vargas'), patientDocument: null, professional: nombre('Luis', 'Díaz') },
          { row: 4, date: '2027-01-14', time: '15:30', patientName: nombre('Sofía', 'Herrera Castellanos'), patientDocument: null, professional: nombre('Marta', 'Gil') },
        ],
    errors: mal ? [{ row: 2, patient: 'Ana María Pérez Gómez', reason: 'La fecha "01/13/2027" no existe.' }] : [{ row: 9, patient: 'Eva Ríos', reason: 'La hora "3:0" no se entiende.' }],
  })
}

const comprobante = (c: CitaDePrueba) => ({
  ticketId: c.ticketId, service: 'Consulta externa', professional: c.medico.nombre, professionalId: c.medico.id, office: c.medico.consultorio, officeId: null,
  officeNumber: null, appointmentTime: c.hora, patientName: c.paciente, ticketStatus: 'WAITING', late: false, ahead: 1,
})

function atender(ruta: string, metodo: string, init: RequestInit | undefined): Response | null {
  const cuerpo: Objeto = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
  if (ruta === '/api/appointments/schedule/search') return json(agenda(cuerpo))
  if (ruta === '/api/appointments/import' && init?.body instanceof FormData) return cargar(init.body)
  if (ruta === '/api/appointments/import/preview' && init?.body instanceof FormData) return vistaPrevia(init.body)
  if (ruta === '/api/appointment-import-formats') return json(formatos)
  if (ruta.startsWith('/api/appointment-import-formats/') && metodo === 'DELETE') {
    const i = formatos.findIndex((f) => ruta.endsWith(`/${f.id}`))
    if (i < 0) return error(404, 'Ese formato ya no existe.')
    formatos.splice(i, 1)
    return json(null, 204)
  }
  if (ruta === '/api/appointments/search') {
    const palabras = sinTildes(String(cuerpo.name ?? '')).split(' ').filter(Boolean)
    const halladas = CITAS.filter((c) =>
      cuerpo.document ? c.documento?.includes(String(cuerpo.document).replace(/\D/g, '')) : palabras.every((p) => sinTildes(c.paciente).includes(p)),
    )
    return json({ today: halladas.filter((c) => c.dia === hoy).map(deLaBusqueda), upcoming: halladas.filter((c) => c.dia !== hoy).map(deLaBusqueda) })
  }
  const llegada = ruta.match(/^\/api\/appointments\/([^/]+)\/arrival$/)
  const cita = CITAS.find((c) => c.id === llegada?.[1])
  if (cita) {
    const yaEstaba = Boolean(cita.ticketId)
    cita.ticketId ??= `t-${cita.id}`
    return json({ ticket: { id: cita.ticketId, status: 'WAITING', late: false }, receipt: comprobante(cita), alreadyRegistered: yaEstaba }, 201)
  }
  return null
}

let instalado = false

export function instalarCitasDePrueba() {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  instalarBackendDePrueba()
  const elComun = window.fetch
  window.fetch = async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url, window.location.origin)
    const respuesta = url.origin === window.location.origin ? atender(url.pathname, (init?.method ?? 'GET').toUpperCase(), init) : null
    if (!respuesta) return elComun(entrada, init)
    await new Promise((r) => setTimeout(r, 250))
    return respuesta
  }
}
