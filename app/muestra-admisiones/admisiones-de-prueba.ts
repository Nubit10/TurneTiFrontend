/**
 * Backend de mentira de Admisiones (SPEC-39), solo para `/muestra-admisiones`
 * en desarrollo. Va encima de `instalarBackendDePrueba`: responde
 * `/api/admissions/*`, `/api/desk-functions*`, `/api/users*`, `/api/desks/*`, `POST /api/rooms/:id/desks`
 * y le agrega las ventanillas a `GET /api/rooms`. Vive en memoria; se reinicia al
 * recargar. Un registro nuevo llega solo cada 30 s para ver la fila moverse.
 */

/** Una persona enviada a un consultorio (SPEC-47). */
interface Envio {
  ticketId: string
  status: 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'ATTENDED' | 'ABSENT'
  office: { id: string; name: string }
  professional: { id: string; name: string } | null
}

type Estado = 'WAITING' | 'CALLED' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

interface Persona {
  id: string
  firstName: string
  lastName: string
  status: Estado
  roomId: string
  /** Donde la llamaron. */
  deskId: string | null
  /** A cual la mandaron (SPEC-75); null = a cualquiera de su sala. */
  assignedDeskId: string | null
  arrivedAt: string
  calledAt: string | null
  timesCalled: number
  registeredBy: { id: string; name: string; role: 'PORTER' | 'ADMISSIONS' }
  referral?: Envio | null
  closedAt?: string
}

interface Puesto {
  id: string
  roomId: string
  name: string
  number: number
  isActive: boolean
  busyBy: { userId: string; name: string } | null
  functionIds: string[]
}

let funciones = [
  { id: 'f-1', name: 'Reclamar resultados' },
  { id: 'f-2', name: 'Admisionar' },
  { id: 'f-3', name: 'Entrega de medicamentos de alto costo' },
]

const SALAS = [
  { id: 'sala-4', name: 'Laboratorio clínico y toma de muestras', floor: 2 },
  { id: 'sala-1', name: 'Consulta externa', floor: 1 },
]

let puestos: Puesto[] = [
  { id: 'p-1', roomId: 'sala-4', name: 'Ventanilla 1', number: 1, isActive: true, busyBy: null, functionIds: ['f-1'] },
  { id: 'p-2', roomId: 'sala-4', name: 'Ventanilla 2', number: 2, isActive: true, busyBy: { userId: 'u-ana', name: 'Ana' }, functionIds: ['f-2', 'f-3'] },
  { id: 'p-3', roomId: 'sala-1', name: 'Ventanilla 3', number: 3, isActive: true, busyBy: null, functionIds: [] },
]

const PORTERO = { id: 'u-pedro', name: 'Pedro', role: 'PORTER' as const }
const minutos = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
let consecutivo = 8

let personas: Persona[] = [
  ['Carmen', 'Rodríguez', 24],
  ['José', 'Martínez', 15],
  ['Luisa', 'Fernández', 9],
  ['Andrés', 'López', 4],
].map(([firstName, lastName, m], i) => ({
  id: `a-${i + 3}`,
  firstName: firstName as string,
  lastName: lastName as string,
  status: 'WAITING' as Estado,
  roomId: 'sala-4',
  deskId: null,
  assignedDeskId: ['p-1', 'p-2', 'p-1', null][i],
  arrivedAt: minutos(m as number),
  calledAt: null,
  timesCalled: 0,
  registeredBy: PORTERO,
}))
personas.unshift({
  id: 'a-2', firstName: 'Juan', lastName: 'Pérez', status: 'CALLED', roomId: 'sala-4', deskId: 'p-1', assignedDeskId: 'p-1',
  arrivedAt: minutos(19), calledAt: minutos(2), timesCalled: 1, registeredBy: PORTERO,
})

personas.push(
  { id: 'a-90', firstName: 'Elena', lastName: 'Mora', status: 'ATTENDED', roomId: 'sala-4', deskId: 'p-1', assignedDeskId: 'p-1', arrivedAt: minutos(50), calledAt: minutos(30), timesCalled: 1, registeredBy: PORTERO, closedAt: minutos(25), referral: { ticketId: 'c-90', status: 'CALLED', office: { id: 'of-1', name: 'CONS 01' }, professional: { id: 'd-1', name: 'Dr. Mora' } } },
  { id: 'a-91', firstName: 'Raúl', lastName: 'Pineda', status: 'ATTENDED', roomId: 'sala-4', deskId: 'p-1', assignedDeskId: 'p-1', arrivedAt: minutos(45), calledAt: minutos(22), timesCalled: 1, registeredBy: PORTERO, closedAt: minutos(18), referral: null },
)

/**
 * Los consultorios de la admisionista (SPEC-47). Para ver cada caso: la Dra. Ríos
 * no ha entrado; CONS 05 esta fuera de uso; quien se llame "José" tiene cita y
 * quien se llame "Luisa" ya espera. `?destinos=0` ninguno, `?destinos=22` con buscador y scroll.
 */
const CONSULTORIOS = [
  { id: 'of-1', name: 'CONS 01', available: true, reason: null, doctors: [{ id: 'd-1', name: 'Dr. Mora', serviceName: 'Consulta externa', waiting: 3, here: true, hours: { from: '07:00', to: '12:00' } }] },
  { id: 'of-2', name: 'CONS 02', available: true, reason: null, doctors: [{ id: 'd-2', name: 'Dra. Ruiz', serviceName: 'Consulta externa', waiting: 0, here: true, hours: { from: '07:00', to: '12:00' } }, { id: 'd-3', name: 'Dra. Ríos', serviceName: 'Consulta externa', waiting: 1, here: false, hours: { from: '13:00', to: '17:00' } }] },
  { id: 'of-3', name: 'Obstetricia', available: true, reason: null, doctors: [{ id: 'd-4', name: 'Dra. Vega', serviceName: 'Ginecología', waiting: 2, here: true, hours: null }] },
  { id: 'of-5', name: 'CONS 05', available: false, reason: 'Fuera de uso', doctors: [] },
]

function destinos() {
  const cuantos = Number(new URL(window.location.href).searchParams.get('destinos') ?? CONSULTORIOS.length)
  const extra = Array.from({ length: Math.max(0, cuantos - CONSULTORIOS.length) }, (_, i) => ({
    id: `of-x${i}`, name: `CONS ${10 + i}`, available: true, reason: null,
    doctors: [{ id: `d-x${i}`, name: `Dr. Prueba ${i + 1}`, serviceName: 'Odontología', waiting: i % 4, here: i % 3 !== 0, hours: null }],
  }))
  return [...CONSULTORIOS, ...extra].slice(0, cuantos).map(({ id, name, ...resto }) => ({ office: { id, name, number: null, roomName: 'Sala de espera', floor: 1 }, ...resto }))
}

/** El envio, o el error que pide confirmar, como lo da el Backend. */
function enviarA(cuerpo: Record<string, unknown>, nombreDeQuien: string): Envio | Response {
  const destino = destinos().find((d) => d.office.id === cuerpo.officeId)
  const medico = destino?.doctors.find((d) => d.id === cuerpo.professionalId)
  if (!destino || !medico) return error(400, 'Ese consultorio ya no está disponible.')
  if (!medico.here && !cuerpo.confirmNotHere) return error(409, `${medico.name} no ha entrado hoy. ¿Enviarla de todos modos?`, { code: 'doctor_not_here' })
  if (!cuerpo.confirmDuplicate) {
    if (nombreDeQuien.startsWith('José')) return error(409, `${nombreDeQuien} tiene cita hoy a las 10:30 con ${medico.name}.`, { code: 'has_appointment', appointment: { id: 'cita-1', time: '10:30' } })
    if (nombreDeQuien.startsWith('Luisa')) return error(409, `${nombreDeQuien} ya está esperando a ${medico.name}. ¿Enviarla otra vez?`, { code: 'already_waiting' })
  }
  return { ticketId: `c-${Date.now()}`, status: 'WAITING', office: { id: destino.office.id, name: destino.office.name }, professional: { id: medico.id, name: medico.name } }
}

type UsuarioDePrueba = Record<string, unknown> & { id: string; roomId: string | null }

let usuarios: UsuarioDePrueba[] = [
  { id: 'u-admin', fullName: 'Administrador de prueba', username: 'admin', role: 'ADMIN', area: 'Sistemas', isActive: true, createdAt: minutos(60 * 24 * 30), sections: null, roomId: null, room: null },
  { id: 'u-ana', fullName: 'Ana Ruiz', username: 'aruiz', role: 'ADMISSIONS', area: 'Admisiones', isActive: true, createdAt: minutos(60 * 24 * 10), sections: ['admissions', 'agenda'], roomId: 'sala-4', room: SALAS[0] },
  { id: 'u-pedro', fullName: 'Pedro Gómez', username: 'pgomez', role: 'PORTER', area: null, isActive: true, createdAt: minutos(60 * 24 * 3), sections: ['admission-register'], roomId: null, room: null },
]

/** La cuenta con lo que mando el formulario: su ventanilla, su sala y sus consultorios resueltos, como los devuelve el Backend. */
function conLoGuardado(u: UsuarioDePrueba, cuerpo: Record<string, unknown>): UsuarioDePrueba {
  const junto: UsuarioDePrueba = { ...u, ...cuerpo }
  if ('deskId' in cuerpo) junto.desk = puestos.find((d) => d.id === cuerpo.deskId) ?? null
  if (Array.isArray(cuerpo.referralOfficeIds)) junto.referralOffices = cuerpo.referralOfficeIds.map((id) => ({ id, name: String(id), number: null }))
  junto.room = SALAS.find((s) => s.id === junto.roomId) ?? null
  return junto
}

const nombre = (p: Persona) => `${p.firstName} ${p.lastName}`
const salaDe = (id: string) => SALAS.find((s) => s.id === id) ?? null
const enEspera = (roomId: string, deskId?: string) =>
  personas
    .filter((p) => p.roomId === roomId && p.status === 'WAITING' && (deskId === undefined || p.assignedDeskId === null || p.assignedDeskId === deskId))
    .sort((a, b) => a.arrivedAt.localeCompare(b.arrivedAt))

const conNumero = (d: Puesto | undefined) => (d ? { id: d.id, name: d.name, number: d.number } : null)
const loQueHace = (d: Puesto) => funciones.filter((f) => d.functionIds.includes(f.id))
const activasDe = (roomId: string) => puestos.filter((d) => d.roomId === roomId && d.isActive)

/** Moverla, apagarla o borrarla: quienes la esperan pasan a cualquiera de su sala. */
function soltar(deskId: string) {
  for (const p of personas) if (p.assignedDeskId === deskId && p.status === 'WAITING') p.assignedDeskId = null
}

function ticket(p: Persona) {
  const fila = enEspera(p.roomId, p.assignedDeskId ?? undefined)
  const desk = puestos.find((d) => d.id === p.deskId)
  const hasta = p.calledAt ?? new Date().toISOString()
  return {
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    name: nombre(p),
    status: p.status,
    room: salaDe(p.roomId),
    desk: conNumero(desk),
    assignedDesk: conNumero(puestos.find((d) => d.id === p.assignedDeskId)),
    arrivedAt: p.arrivedAt,
    waitingMinutes: Math.max(0, Math.floor((Date.parse(hasta) - Date.parse(p.arrivedAt)) / 60_000)),
    position: p.status === 'WAITING' ? fila.findIndex((x) => x.id === p.id) + 1 : null,
    timesCalled: p.timesCalled,
    calledAt: p.calledAt,
    closedAt: p.closedAt ?? null,
    registeredBy: p.registeredBy,
    calledBy: null,
    referral: p.referral ?? null,
  }
}

function json(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
}

const error = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ statusCode: status, message, ...extra }, status)

function capitalizar(t: string) {
  return t.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, l: string) => a + l.toUpperCase())
}

/** La sala que sugiere la API: la que tiene menos personas esperando. */
const menosLlena = () => [...SALAS].sort((a, b) => enEspera(a.id).length - enEspera(b.id).length)[0].id

function abiertaDe(deskId: string) {
  return personas.find((p) => p.deskId === deskId && p.status === 'CALLED') ?? null
}

function escritorio(deskId: string, url: URL) {
  const desk = puestos.find((d) => d.id === deskId)!
  const libre = url.searchParams.get('libre') === '1'
  return {
    room: salaDe(desk.roomId),
    desk: { ...conNumero(desk), functions: loQueHace(desk) },
    open: abiertaDe(deskId) ? ticket(abiertaDe(deskId)!) : null,
    waiting: enEspera(desk.roomId, desk.id).map(ticket),
    attendedToday: personas.filter((p) => p.roomId === desk.roomId && p.status === 'ATTENDED').length + 11,
    recent: personas
      .filter((p) => p.deskId === deskId && p.status === 'ATTENDED')
      .sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''))
      .slice(0, 10)
      .map(ticket),
    canRegister: true,
    freeOrder: libre,
  }
}

function llamar(deskId: string, persona: Persona | undefined, openTicketId: string | null) {
  const abierta = abiertaDe(deskId)
  if ((abierta?.id ?? null) !== openTicketId) return error(409, 'La pantalla no estaba al día.', { code: 'stale_screen', openTicket: abierta ? ticket(abierta) : null })
  if (!persona) return error(404, 'No hay personas en espera.')
  if (abierta) Object.assign(abierta, { status: 'ATTENDED', closedAt: new Date().toISOString() })
  persona.status = 'CALLED'
  persona.deskId = deskId
  persona.calledAt = new Date().toISOString()
  persona.timesCalled = 1
  return json({ ticket: ticket(persona), closed: abierta ? ticket(abierta) : null })
}

async function cuerpoDe(init?: RequestInit): Promise<Record<string, unknown>> {
  try {
    return typeof init?.body === 'string' ? JSON.parse(init.body) : {}
  } catch {
    return {}
  }
}

export function instalarAdmisionesDePrueba() {
  const w = window as unknown as { __admisionesDePrueba?: boolean }
  if (w.__admisionesDePrueba) return
  w.__admisionesDePrueba = true

  const nuevos = [['Valentina', 'Castro'], ['Miguel', 'Ángel Torres'], ['Daniela', 'Herrera'], ['Santiago', 'Vargas']]
  window.setInterval(() => {
    const [firstName, lastName] = nuevos[consecutivo % nuevos.length]
    personas.push({
      id: `a-${consecutivo}`, firstName, lastName, status: 'WAITING', roomId: 'sala-4',
      deskId: null, assignedDeskId: consecutivo % 2 ? 'p-1' : 'p-2', arrivedAt: new Date().toISOString(), calledAt: null, timesCalled: 0, registeredBy: PORTERO,
    })
    consecutivo += 1
  }, 30_000)

  const anterior = window.fetch.bind(window)
  window.fetch = async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url, window.location.origin)
    const ruta = url.pathname
    const metodo = (init?.method ?? 'GET').toUpperCase()

    // Las salas del Backend de prueba, con sus puestos y cuantos esperan.
    if (ruta === '/api/rooms' && metodo === 'GET') {
      const r = await anterior(entrada, init)
      const datos = (await r.json()) as { rooms?: { id: string }[] }
      const rooms = (datos.rooms ?? []).map((room) => ({
        ...room,
        desks: puestos.filter((d) => d.roomId === room.id).map(({ roomId: _r, functionIds: _f, ...d }) => ({ assignedTo: null, ...d, functions: loQueHace(puestos.find((x) => x.id === d.id)!), waiting: enEspera(room.id, d.id).length, inUse: d.busyBy !== null })),
        admissionsWaiting: enEspera(room.id).length,
      }))
      return json({ ...datos, rooms })
    }

    const deskDeSala = ruta.match(/^\/api\/rooms\/([^/]+)\/desks$/)
    const puestoId = ruta.match(/^\/api\/desks\/([^/]+)$/)?.[1]
    const funcionId = ruta.match(/^\/api\/desk-functions(?:\/([^/]+))?$/)
    const esNuestra = funcionId || ruta.startsWith('/api/admissions') || ruta.startsWith('/api/users') || deskDeSala || puestoId
    if (!esNuestra) return anterior(entrada, init)
    await new Promise((r) => setTimeout(r, 200))
    const cuerpo = await cuerpoDe(init)

    if (funcionId) {
      const como = (f: { id: string; name: string }) => ({ ...f, desks: puestos.filter((d) => d.functionIds.includes(f.id)).length })
      if (metodo === 'GET') return json(funciones.map(como))
      const suya = funciones.find((f) => f.id === funcionId[1])
      if (metodo !== 'POST' && !suya) return error(404, 'Esa función no existe.')
      if (metodo === 'DELETE') {
        funciones = funciones.filter((f) => f !== suya)
        for (const d of puestos) d.functionIds = d.functionIds.filter((id) => id !== funcionId[1])
        return new Response(null, { status: 204 })
      }
      const name = String(cuerpo.name ?? '').trim()
      if (funciones.some((f) => f !== suya && f.name.toLowerCase() === name.toLowerCase())) return error(400, `Ya existe la función «${name}».`)
      if (suya) suya.name = name
      else funciones.push({ id: `f-${Date.now()}`, name })
      return json(como(suya ?? funciones[funciones.length - 1]), suya ? 200 : 201)
    }

    if (deskDeSala && metodo === 'POST') {
      const number = Number(cuerpo.number)
      if (puestos.some((d) => d.isActive && d.number === number)) return error(400, `Ya hay una ventanilla con el número ${number}. Elige otro.`)
      puestos.push({ id: `p-${Date.now()}`, roomId: decodeURIComponent(deskDeSala[1]), name: (cuerpo.name as string) || `Ventanilla ${number}`, number, isActive: true, busyBy: null, functionIds: (cuerpo.functionIds as string[]) ?? [] })
      return json({ room: {} }, 201)
    }
    if (puestoId) {
      const d = puestos.find((x) => x.id === puestoId)
      if (!d) return error(404, 'Esa ventanilla no existe.')
      if (metodo === 'DELETE') {
        if (d.busyBy) return error(409, 'Esa ventanilla está atendiendo a alguien.')
        soltar(d.id)
        puestos = puestos.filter((x) => x.id !== puestoId)
      } else {
        if (cuerpo.isActive === false || (cuerpo.roomId && cuerpo.roomId !== d.roomId)) soltar(d.id)
        Object.assign(d, cuerpo)
      }
      return json({ room: {} })
    }

    if (ruta === '/api/users/roles') {
      return json([
        { role: 'ADMIN', label: 'Administrador', description: 'Configura el negocio y ve todo el sistema.', usesRoom: false, usesReferralOffices: false, defaultSections: [] },
        { role: 'ADMISSIONS', label: 'Admisionista', description: 'Llama desde una ventanilla a quien llega sin cita y lo envía a su consultorio.', usesRoom: true, usesReferralOffices: true, defaultSections: ['admissions', 'agenda'] },
        { role: 'PORTER', label: 'Portero', description: 'Registra con nombre y apellido a quien llega y elige a qué ventanilla va.', usesRoom: true, usesReferralOffices: false, defaultSections: ['admission-register'] },
      ])
    }
    if (ruta === '/api/users' && metodo === 'GET') return json(usuarios)
    if (ruta === '/api/users' && metodo === 'POST') {
      const nuevo = conLoGuardado({ id: `u-${Date.now()}`, isActive: true, createdAt: new Date().toISOString(), roomId: null }, cuerpo)
      usuarios = [...usuarios, nuevo]
      return json(nuevo, 201)
    }
    const usuarioId = ruta.match(/^\/api\/users\/([^/]+)$/)?.[1]
    if (usuarioId) {
      usuarios = usuarios.map((u) => (u.id === usuarioId ? conLoGuardado(u, cuerpo) : u))
      return json(usuarios.find((u) => u.id === usuarioId))
    }

    if (ruta === '/api/admissions/rooms') {
      const lista = SALAS.map((s) => {
        const suyas = activasDe(s.id)
        const desks = suyas.map((d) => ({ ...conNumero(d), functions: loQueHace(d), waiting: enEspera(s.id, d.id).length, inUse: d.busyBy !== null, assignedTo: null }))
        return { ...s, waiting: enEspera(s.id).length, desksActive: suyas.length, desksInUse: suyas.filter((d) => d.busyBy).length, mine: false, desks }
      })
      return json(lista.map((s) => ({ ...s, suggested: s.id === menosLlena() })))
    }
    if (ruta === '/api/admissions/options') {
      return json(
        SALAS.map((s) => ({
          ...s,
          waiting: enEspera(s.id).length,
          mine: false,
          desks: activasDe(s.id).map((d) => ({ ...conNumero(d), functions: loQueHace(d), waiting: enEspera(s.id, d.id).length, busyBy: d.busyBy, openBy: d.id === 'p-3' ? { userId: 'u-luz', name: 'Luz' } : null, mine: false })),
        })),
      )
    }
    if (ruta === '/api/admissions/destinations') return json(destinos())
    if (ruta === '/api/admissions/desk') return json(escritorio(url.searchParams.get('officeId') ?? 'p-1', new URL(window.location.href)))
    if (ruta === '/api/admissions/tickets/mine') return json([...personas].reverse().slice(0, 30).map(ticket))
    if (ruta === '/api/admissions/tickets' && metodo === 'POST') {
      const firstName = capitalizar(String(cuerpo.firstName ?? ''))
      const lastName = capitalizar(String(cuerpo.lastName ?? ''))
      if (!firstName) return error(400, 'Escribe el nombre.')
      const desk = puestos.find((d) => d.id === cuerpo.deskId && d.isActive)
      if (!desk) return error(400, 'Elige a qué ventanilla va.')
      const roomId = desk.roomId
      const ya = personas.find((p) => p.roomId === roomId && ['WAITING', 'CALLED'].includes(p.status) && nombre(p).toLowerCase() === `${firstName} ${lastName}`.toLowerCase())
      if (ya && !cuerpo.confirmDuplicate) return error(409, `${nombre(ya)} ya está esperando.`, { code: 'already_waiting', ticket: ticket(ya) })
      const p: Persona = {
        id: `a-${consecutivo++}`, firstName, lastName, status: 'WAITING', roomId,
        deskId: null, assignedDeskId: desk.id, arrivedAt: new Date().toISOString(), calledAt: null, timesCalled: 0, registeredBy: PORTERO,
      }
      personas.push(p)
      return json({ ticket: ticket(p), ahead: enEspera(p.roomId, desk.id).length - 1 }, 201)
    }
    if (ruta === '/api/admissions/next') return llamar(String(cuerpo.officeId), enEspera(puestos.find((d) => d.id === cuerpo.officeId)?.roomId ?? '', String(cuerpo.officeId))[0], (cuerpo.openTicketId as string | null) ?? null)

    const accion = ruta.match(/^\/api\/admissions\/tickets\/([^/]+)(?:\/([a-z]+))?$/)
    if (accion) {
      const p = personas.find((x) => x.id === accion[1])
      if (!p) return error(404, 'No se encontró a esa persona.')
      switch (accion[2]) {
        case 'call':
          return llamar(String(cuerpo.officeId), p, (cuerpo.openTicketId as string | null) ?? null)
        case 'repeat':
          p.timesCalled += 1
          p.calledAt = new Date().toISOString()
          return json({ ticket: ticket(p), alreadyApplied: false })
        case 'refer': {
          if (p.referral && p.referral.status !== 'WAITING') return error(409, 'El médico ya la llamó: no se puede cambiar.')
          const referral = enviarA(cuerpo, nombre(p))
          if (referral instanceof Response) return referral
          Object.assign(p, { status: 'ATTENDED', referral, closedAt: p.closedAt ?? new Date().toISOString() })
          return json({ ticket: ticket(p), referral, alreadyApplied: false })
        }
        case 'attended':
        case 'absent':
          p.status = accion[2] === 'attended' ? 'ATTENDED' : 'ABSENT'
          p.closedAt = new Date().toISOString()
          return json({ ticket: ticket(p), alreadyApplied: false })
        case 'cancel':
          if (p.status !== 'WAITING') return error(409, 'Esta persona ya fue llamada: no se puede cambiar.')
          p.status = 'CANCELLED'
          return json({ ticket: ticket(p) })
        case undefined:
          if (p.status !== 'WAITING') return error(409, 'Esta persona ya fue llamada: no se puede cambiar.')
          if (cuerpo.firstName) p.firstName = capitalizar(String(cuerpo.firstName))
          if (cuerpo.lastName) p.lastName = capitalizar(String(cuerpo.lastName))
          if (cuerpo.deskId) {
            const desk = puestos.find((d) => d.id === cuerpo.deskId && d.isActive)
            if (!desk) return error(400, 'Esa ventanilla ya no está disponible.')
            Object.assign(p, { roomId: desk.roomId, assignedDeskId: desk.id })
          }
          return json({ ticket: ticket(p) })
      }
    }
    return error(404, 'Ruta de prueba desconocida.')
  }
}
