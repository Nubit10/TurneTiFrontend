/**
 * Backend de mentira de Admisiones (SPEC-39), solo para `/muestra-admisiones`
 * en desarrollo. Va encima de `instalarBackendDePrueba`: responde
 * `/api/admissions/*`, `/api/users*`, `/api/desks/*`, `POST /api/rooms/:id/desks`
 * y le agrega los puestos a `GET /api/rooms`. Vive en memoria; se reinicia al
 * recargar. Un registro nuevo llega solo cada 30 s para ver la fila moverse.
 */

type Estado = 'WAITING' | 'CALLED' | 'ATTENDED' | 'ABSENT' | 'CANCELLED'

interface Persona {
  id: string
  code: string
  firstName: string
  lastName: string
  status: Estado
  roomId: string
  deskId: string | null
  arrivedAt: string
  calledAt: string | null
  timesCalled: number
  registeredBy: { id: string; name: string; role: 'PORTER' | 'ADMISSIONS' }
}

interface Puesto {
  id: string
  roomId: string
  name: string
  number: number
  isActive: boolean
  busyBy: { userId: string; name: string } | null
}

const SALAS = [
  { id: 'sala-lab', name: 'Laboratorio', floor: 'Piso 2' },
  { id: 'sala-rx', name: 'Rayos X', floor: 'Piso 1' },
]

let puestos: Puesto[] = [
  { id: 'p-1', roomId: 'sala-lab', name: 'Puesto 1', number: 1, isActive: true, busyBy: null },
  { id: 'p-2', roomId: 'sala-lab', name: 'Puesto 2', number: 2, isActive: true, busyBy: { userId: 'u-ana', name: 'Ana' } },
  { id: 'p-3', roomId: 'sala-rx', name: 'Puesto 1', number: 1, isActive: true, busyBy: null },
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
  code: `ADM-00${i + 3}`,
  firstName: firstName as string,
  lastName: lastName as string,
  status: 'WAITING' as Estado,
  roomId: 'sala-lab',
  deskId: null,
  arrivedAt: minutos(m as number),
  calledAt: null,
  timesCalled: 0,
  registeredBy: PORTERO,
}))
personas.unshift({
  id: 'a-2', code: 'ADM-002', firstName: 'Juan', lastName: 'Pérez', status: 'CALLED', roomId: 'sala-lab', deskId: 'p-1',
  arrivedAt: minutos(19), calledAt: minutos(2), timesCalled: 1, registeredBy: PORTERO,
})

type UsuarioDePrueba = Record<string, unknown> & { id: string; roomId: string | null }

let usuarios: UsuarioDePrueba[] = [
  { id: 'u-admin', fullName: 'Administrador de prueba', username: 'admin', role: 'ADMIN', area: 'Sistemas', isActive: true, createdAt: minutos(60 * 24 * 30), sections: null, roomId: null, room: null },
  { id: 'u-ana', fullName: 'Ana Ruiz', username: 'aruiz', role: 'ADMISSIONS', area: 'Admisiones', isActive: true, createdAt: minutos(60 * 24 * 10), sections: ['admissions', 'agenda'], roomId: 'sala-lab', room: SALAS[0] },
  { id: 'u-pedro', fullName: 'Pedro Gómez', username: 'pgomez', role: 'PORTER', area: null, isActive: true, createdAt: minutos(60 * 24 * 3), sections: ['admission-register'], roomId: null, room: null },
]

const nombre = (p: Persona) => `${p.firstName} ${p.lastName}`
const salaDe = (id: string) => SALAS.find((s) => s.id === id) ?? null
const enEspera = (roomId: string) =>
  personas.filter((p) => p.roomId === roomId && p.status === 'WAITING').sort((a, b) => a.arrivedAt.localeCompare(b.arrivedAt))

function ticket(p: Persona) {
  const fila = enEspera(p.roomId)
  const desk = puestos.find((d) => d.id === p.deskId)
  const hasta = p.calledAt ?? new Date().toISOString()
  return {
    id: p.id,
    code: p.code,
    firstName: p.firstName,
    lastName: p.lastName,
    name: nombre(p),
    status: p.status,
    room: salaDe(p.roomId),
    desk: desk ? { id: desk.id, name: desk.name, number: desk.number } : null,
    arrivedAt: p.arrivedAt,
    waitingMinutes: Math.max(0, Math.floor((Date.parse(hasta) - Date.parse(p.arrivedAt)) / 60_000)),
    position: p.status === 'WAITING' ? fila.findIndex((x) => x.id === p.id) + 1 : null,
    timesCalled: p.timesCalled,
    calledAt: p.calledAt,
    closedAt: null,
    registeredBy: p.registeredBy,
    calledBy: null,
  }
}

function json(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
}

const error = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ statusCode: status, message, ...extra }, status)

function capitalizar(t: string) {
  return t.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, l: string) => a + l.toUpperCase())
}

function abiertaDe(deskId: string) {
  return personas.find((p) => p.deskId === deskId && p.status === 'CALLED') ?? null
}

function escritorio(deskId: string, url: URL) {
  const desk = puestos.find((d) => d.id === deskId)!
  const libre = url.searchParams.get('libre') === '1'
  return {
    room: salaDe(desk.roomId),
    desk: { id: desk.id, name: desk.name, number: desk.number },
    open: abiertaDe(deskId) ? ticket(abiertaDe(deskId)!) : null,
    waiting: enEspera(desk.roomId).map(ticket),
    attendedToday: personas.filter((p) => p.roomId === desk.roomId && p.status === 'ATTENDED').length + 11,
    canRegister: true,
    freeOrder: libre,
  }
}

function llamar(deskId: string, persona: Persona | undefined, openTicketId: string | null) {
  const abierta = abiertaDe(deskId)
  if ((abierta?.id ?? null) !== openTicketId) return error(409, 'La pantalla no estaba al día.', { code: 'stale_screen', openTicket: abierta ? ticket(abierta) : null })
  if (!persona) return error(404, 'No hay personas en espera.')
  if (abierta) abierta.status = 'ATTENDED'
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
      id: `a-${consecutivo}`, code: `ADM-${String(consecutivo).padStart(3, '0')}`, firstName, lastName, status: 'WAITING', roomId: 'sala-lab',
      deskId: null, arrivedAt: new Date().toISOString(), calledAt: null, timesCalled: 0, registeredBy: PORTERO,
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
      const rooms = (datos.rooms ?? []).map((room, i) => {
        const propia = i < SALAS.length ? SALAS[i].id : room.id
        return {
          ...room,
          desks: puestos.filter((d) => d.roomId === propia).map(({ roomId: _r, ...d }) => d),
          admissionsWaiting: enEspera(propia).length,
        }
      })
      return json({ rooms })
    }

    const deskDeSala = ruta.match(/^\/api\/rooms\/([^/]+)\/desks$/)
    const puestoId = ruta.match(/^\/api\/desks\/([^/]+)$/)?.[1]
    const esNuestra = ruta.startsWith('/api/admissions') || ruta.startsWith('/api/users') || deskDeSala || puestoId
    if (!esNuestra) return anterior(entrada, init)
    await new Promise((r) => setTimeout(r, 200))
    const cuerpo = await cuerpoDe(init)

    if (deskDeSala && metodo === 'POST') {
      const number = Number(cuerpo.number)
      if (puestos.some((d) => d.isActive && d.number === number)) return error(400, `Ya hay un puesto con el número ${number}. Elige otro.`)
      puestos.push({ id: `p-${Date.now()}`, roomId: 'sala-lab', name: (cuerpo.name as string) || `Puesto ${number}`, number, isActive: true, busyBy: null })
      return json({ room: {} }, 201)
    }
    if (puestoId) {
      const d = puestos.find((x) => x.id === puestoId)
      if (!d) return error(404, 'Ese puesto no existe.')
      if (metodo === 'DELETE') {
        if (d.busyBy) return error(409, 'Ese puesto está atendiendo a alguien.')
        puestos = puestos.filter((x) => x.id !== puestoId)
      } else Object.assign(d, cuerpo)
      return json({ room: {} })
    }

    if (ruta === '/api/users/roles') {
      return json([
        { role: 'ADMIN', label: 'Administrador', description: 'Configura el negocio y ve todo el sistema.', usesRoom: false, defaultSections: [] },
        { role: 'ADMISSIONS', label: 'Admisionista', description: 'Llama desde un puesto de admisión a quien llega sin cita.', usesRoom: true, defaultSections: ['admissions', 'agenda'] },
        { role: 'PORTER', label: 'Portero', description: 'Registra con nombre y apellido a quien llega y lo manda a su sala.', usesRoom: true, defaultSections: ['admission-register'] },
      ])
    }
    if (ruta === '/api/users' && metodo === 'GET') return json(usuarios)
    if (ruta === '/api/users' && metodo === 'POST') {
      const nuevo: UsuarioDePrueba = { id: `u-${Date.now()}`, isActive: true, createdAt: new Date().toISOString(), roomId: null, ...cuerpo }
      nuevo.room = SALAS.find((s) => s.id === nuevo.roomId) ?? null
      usuarios = [...usuarios, nuevo]
      return json(nuevo, 201)
    }
    const usuarioId = ruta.match(/^\/api\/users\/([^/]+)$/)?.[1]
    if (usuarioId) {
      usuarios = usuarios.map((u) => (u.id === usuarioId ? { ...u, ...cuerpo, room: SALAS.find((s) => s.id === (cuerpo.roomId ?? u.roomId)) ?? null } : u))
      return json(usuarios.find((u) => u.id === usuarioId))
    }

    if (ruta === '/api/admissions/rooms') {
      return json(SALAS.map((s) => ({ ...s, waiting: enEspera(s.id).length, desksActive: puestos.filter((d) => d.roomId === s.id && d.isActive).length, mine: false })))
    }
    if (ruta === '/api/admissions/options') {
      return json(
        SALAS.map((s) => ({
          ...s,
          waiting: enEspera(s.id).length,
          mine: s.id === 'sala-lab',
          desks: puestos.filter((d) => d.roomId === s.id && d.isActive).map((d) => ({ id: d.id, name: d.name, number: d.number, busyBy: d.busyBy, mine: false })),
        })),
      )
    }
    if (ruta === '/api/admissions/desk') return json(escritorio(url.searchParams.get('officeId') ?? 'p-1', new URL(window.location.href)))
    if (ruta === '/api/admissions/tickets/mine') return json([...personas].reverse().slice(0, 30).map(ticket))
    if (ruta === '/api/admissions/tickets' && metodo === 'POST') {
      const firstName = capitalizar(String(cuerpo.firstName ?? ''))
      const lastName = capitalizar(String(cuerpo.lastName ?? ''))
      if (!firstName) return error(400, 'Escribe el nombre.')
      const ya = personas.find((p) => p.roomId === cuerpo.roomId && ['WAITING', 'CALLED'].includes(p.status) && nombre(p).toLowerCase() === `${firstName} ${lastName}`.toLowerCase())
      if (ya && !cuerpo.confirmDuplicate) return error(409, `${nombre(ya)} ya está esperando.`, { code: 'already_waiting', ticket: ticket(ya) })
      const p: Persona = {
        id: `a-${consecutivo}`, code: `ADM-${String(consecutivo++).padStart(3, '0')}`, firstName, lastName, status: 'WAITING', roomId: String(cuerpo.roomId),
        deskId: null, arrivedAt: new Date().toISOString(), calledAt: null, timesCalled: 0, registeredBy: PORTERO,
      }
      personas.push(p)
      return json({ ticket: ticket(p), ahead: enEspera(p.roomId).length - 1 }, 201)
    }
    if (ruta === '/api/admissions/next') return llamar(String(cuerpo.officeId), enEspera(puestos.find((d) => d.id === cuerpo.officeId)?.roomId ?? '')[0], (cuerpo.openTicketId as string | null) ?? null)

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
        case 'attended':
        case 'absent':
          p.status = accion[2] === 'attended' ? 'ATTENDED' : 'ABSENT'
          return json({ ticket: ticket(p), alreadyApplied: false })
        case 'cancel':
          if (p.status !== 'WAITING') return error(409, 'Esta persona ya fue llamada: no se puede cambiar.')
          p.status = 'CANCELLED'
          return json({ ticket: ticket(p) })
        case undefined:
          if (p.status !== 'WAITING') return error(409, 'Esta persona ya fue llamada: no se puede cambiar.')
          if (cuerpo.firstName) p.firstName = capitalizar(String(cuerpo.firstName))
          if (cuerpo.lastName) p.lastName = capitalizar(String(cuerpo.lastName))
          if (cuerpo.roomId) p.roomId = String(cuerpo.roomId)
          return json({ ticket: ticket(p) })
      }
    }
    return error(404, 'Ruta de prueba desconocida.')
  }
}
