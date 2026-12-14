// Admisiones sin cita (SPEC-39): traduccion del Backend y reglas de las pantallas.
import assert from 'node:assert/strict'
import test from 'node:test'

const a = await import('@/lib/admisiones/backend')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')
const { casillaDesdeSlot } = await import('@/lib/cartelera/backend')
const { rolDelBackend, leerRespuestaDeIngreso } = await import('@/lib/backend/adaptador-ingreso')

const ticket = (extra = {}) => ({
  id: 't1',
  code: 'ADM-004',
  firstName: 'Juan',
  lastName: 'Pérez',
  name: 'Juan Pérez',
  status: 'WAITING',
  room: { id: 'r1', name: 'Laboratorio', floor: 'Piso 2' },
  desk: null,
  arrivedAt: '2026-12-11T14:12:00Z',
  waitingMinutes: 7,
  position: 3,
  timesCalled: 0,
  calledAt: null,
  closedAt: null,
  registeredBy: { id: 'u1', name: 'Pedro', role: 'PORTER' },
  calledBy: null,
  ...extra,
})

test('lee un AdmissionTicket y descarta lo que no entiende', () => {
  const p = a.personaDesdeBackend(ticket())
  assert.equal(p.nombreCompleto, 'Juan Pérez')
  assert.equal(p.estado, 'esperando')
  assert.equal(p.sala.piso, 'Piso 2')
  assert.equal(p.registradaPor.nombre, 'Pedro')
  assert.equal(a.personaDesdeBackend({ id: 'x', status: 'RARO' }), null)
  assert.equal(a.personasDesdeBackend({ items: [ticket(), null] }).length, 1)
})

test('el estado en palabras', () => {
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket())), 'Esperando · 3.º')
  const llamada = a.personaDesdeBackend(ticket({ status: 'CALLED', position: null, desk: { id: 'd1', name: 'Puesto 1', number: 1 } }))
  assert.equal(a.estadoEnPalabras(llamada), 'Llamado al Puesto 1')
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket({ status: 'ABSENT' }))), 'No se presentó')
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket({ status: 'CANCELLED' }))), 'Anulado')
})

test('el aviso al registrar dice a donde va y cuantos van antes', () => {
  const p = a.personaDesdeBackend(ticket())
  assert.equal(a.avisoDeRegistro(p, 3), 'Juan Pérez → Laboratorio (Piso 2). Hay 3 antes.')
  assert.equal(a.avisoDeRegistro(p, 1), 'Juan Pérez → Laboratorio (Piso 2). Hay 1 antes.')
  assert.equal(a.avisoDeRegistro(p, 0), 'Juan Pérez → Laboratorio (Piso 2). Es la siguiente.')
})

test('el repetido trae la persona y la pregunta usa su hora de llegada en Colombia', () => {
  const p = a.repetidoDesdeError(409, { code: 'already_waiting', message: 'Ya espera', ticket: ticket() })
  assert.equal(p.id, 't1')
  assert.match(a.preguntaDeRepetido(p), /^Juan Pérez ya está esperando en Laboratorio desde las 9:12/)
  assert.doesNotMatch(a.preguntaDeRepetido(p), /\.\./)
  assert.equal(a.repetidoDesdeError(409, { code: 'stale_screen' }), null)
  assert.equal(a.repetidoDesdeError(400, { code: 'already_waiting', ticket: ticket() }), null)
})

test('nombre y apellido con las reglas del Backend', () => {
  assert.equal(a.problemaDelNombre('  ', 'nombre'), 'Escribe el nombre.')
  assert.equal(a.problemaDelNombre('', 'apellido'), 'Escribe el apellido.')
  assert.equal(a.problemaDelNombre('Juan2', 'nombre'), 'El nombre solo puede tener letras.')
  assert.equal(a.problemaDelNombre('J', 'apellido'), 'El apellido tiene que tener al menos 2 letras.')
  assert.equal(a.problemaDelNombre('x'.repeat(41), 'nombre'), 'El nombre puede tener hasta 40 letras.')
  assert.equal(a.problemaDelNombre("María José O'Neil-Núñez", 'nombre'), null)
  assert.equal(a.conMayusculaInicial('juan  pérez'), 'Juan Pérez')
  assert.equal(a.conMayusculaInicial('ÑOÑO'), 'Ñoño')
})

test('la sala preseleccionada: la mia, luego la ultima usada, luego la unica', () => {
  const salas = a.salasParaRegistrarDesdeBackend([
    { id: 'r1', name: 'Lab', floor: null, waiting: 5, desksActive: 1, mine: false },
    { id: 'r2', name: 'Rayos', floor: 'Piso 1', waiting: 0, desksActive: 2, mine: true },
  ])
  assert.equal(a.salaPreseleccionada(salas, 'r1'), 'r2')
  const sinMia = salas.map((s) => ({ ...s, mia: false }))
  assert.equal(a.salaPreseleccionada(sinMia, 'r1'), 'r1')
  assert.equal(a.salaPreseleccionada(sinMia, 'r9'), null)
  assert.equal(a.salaPreseleccionada([sinMia[0]], null), 'r1')
})

test('el cuerpo del registro solo lleva confirmDuplicate si se confirma', () => {
  assert.deepEqual(a.cuerpoDeRegistro(' Juan ', 'Pérez', 'r1'), { firstName: 'Juan', lastName: 'Pérez', roomId: 'r1' })
  assert.equal(a.cuerpoDeRegistro('Juan', 'Pérez', 'r1', true).confirmDuplicate, true)
  const r = a.registroDesdeBackend({ ticket: ticket(), ahead: 2 })
  assert.equal(r.antes, 2)
})

test('el escritorio del puesto y los errores al llamar', () => {
  const e = a.escritorioDeAdmisionDesdeBackend({
    room: { id: 'r1', name: 'Laboratorio', floor: 'Piso 2' },
    desk: { id: 'd1', name: 'Puesto 1', number: 1 },
    open: null,
    waiting: [ticket(), ticket({ id: 't2', name: 'María Gómez', position: 4 })],
    attendedToday: 12,
    canRegister: true,
    freeOrder: false,
  })
  assert.equal(e.fila.length, 2)
  assert.equal(e.atendidasHoy, 12)
  assert.equal(a.rotuloDelPuesto(e.sala, e.puesto), 'Laboratorio · Puesto 1')
  const vieja = a.clasificarErrorDeAdmision(409, { code: 'stale_screen', openTicket: ticket({ status: 'CALLED' }) }, true)
  assert.equal(vieja.tipo, 'pantalla-vieja')
  assert.equal(vieja.abierta.id, 't1')
  assert.equal(a.clasificarErrorDeAdmision(404, {}, true).tipo, 'fila-vacia')
  assert.equal(a.clasificarErrorDeAdmision(409, { message: 'Ese puesto lo está usando Ana.' }, true).tipo, 'puesto-ocupado')
  assert.equal(a.clasificarErrorDeAdmision(403, {}, false).tipo, 'otro')
  const r = a.resultadoDeAdmisionDesdeBackend({ ticket: ticket({ status: 'CALLED' }), closed: ticket({ id: 't0', name: 'Ana Ruiz', status: 'ATTENDED' }) })
  assert.equal(r.cerrada, 'Ana Ruiz')
})

test('el puesto guardado sirve si sigue existiendo y no lo usa otra persona', () => {
  const opciones = a.opcionesDeAdmisionDesdeBackend([
    { id: 'r1', name: 'Lab', floor: null, waiting: 1, mine: true, desks: [
      { id: 'd2', name: 'Puesto 2', number: 2, busyBy: { userId: 'u9', name: 'Ana' }, mine: false },
      { id: 'd1', name: 'Puesto 1', number: 1, busyBy: null, mine: false },
    ] },
  ])
  assert.deepEqual(opciones[0].puestos.map((p) => p.numero), [1, 2])
  assert.equal(opciones[0].puestos[1].ocupadoPor, 'Ana')
  const guardado = a.leerPuestoGuardado(JSON.stringify({ salaId: 'r1', puestoId: 'd1' }))
  assert.deepEqual(a.puestoVigente(guardado, opciones), guardado)
  assert.equal(a.puestoVigente({ salaId: 'r1', puestoId: 'd2' }, opciones), null)
  assert.equal(a.leerPuestoGuardado('{roto'), null)
})

test('los puestos de una sala y el siguiente numero libre', () => {
  const puestos = a.puestosDeLaSalaDesdeBackend([
    { id: 'd3', name: 'Puesto 3', number: 3, isActive: true, busyBy: null },
    { id: 'd1', name: 'Puesto 1', number: 1, isActive: true, busyBy: { userId: 'u', name: 'Ana' } },
    { id: 'd2', name: 'Puesto 2', number: 2, isActive: false, busyBy: null },
  ])
  assert.deepEqual(puestos.map((p) => p.numero), [1, 2, 3])
  assert.equal(a.chipDelPuesto(puestos[0]), 'Puesto 1 · Ana')
  assert.equal(a.chipDelPuesto(puestos[2]), 'Puesto 3 · libre')
  assert.equal(a.siguienteNumeroLibre(puestos), 2)
  assert.equal(a.siguienteNumeroLibre([]), 1)
})

test('admissions.changed llega como admisiones.cambiadas y filtra por sala', () => {
  const m = interpretarMensajeDelCanal(JSON.stringify({ type: 'admissions.changed', roomIds: ['r1'] }))
  assert.equal(m.tipo, 'evento')
  assert.deepEqual(m.evento.salaIds, ['r1'])
  assert.equal(a.interesaAAdmisiones(m.evento, ['r1']), true)
  assert.equal(a.interesaAAdmisiones(m.evento, ['r2']), false)
  assert.equal(a.interesaAAdmisiones({ tipo: 'dia.cambiado' }, ['r2']), true)
  assert.equal(a.interesaAAdmisiones({ tipo: 'cartelera.cambiada' }, ['r1']), false)
})

test('la casilla de un puesto de admision trae su sala y el nombre', () => {
  const c = casillaDesdeSlot({
    officeId: 'd1', officeName: 'Puesto 1', serviceId: 's', serviceName: 'Admisiones', code: 'ADM-004', roomId: 'r1', patientName: 'Juan Pérez',
  }, true)
  assert.equal(c.esAdmision, true)
  assert.equal(c.salaId, 'r1')
  assert.equal(c.nombrePaciente, 'Juan Pérez')
  const normal = casillaDesdeSlot({ officeId: 'o', officeName: 'Cons 1', serviceId: 's', serviceName: 'Medicina', code: 'M-1' }, true)
  assert.equal(normal.esAdmision, undefined)
})

test('los roles nuevos del Backend', () => {
  assert.equal(rolDelBackend('ADMISSIONS'), 'ADMISIONISTA')
  assert.equal(rolDelBackend('PORTER'), 'PORTERO')
  assert.equal(rolDelBackend('OPERATOR'), 'ADMISIONISTA')
  const r = leerRespuestaDeIngreso({
    token: 'a.b.c', expiresIn: 3600,
    user: { id: 'u', username: 'portero', role: 'PORTER', sections: ['admission-register'] },
  }, 0)
  assert.equal(r.usuario.rol, 'PORTERO')
  assert.deepEqual(r.usuario.secciones, ['/operador/registrar'])
  const b = leerRespuestaDeIngreso({
    token: 'a.b.c', expiresIn: 3600,
    user: { id: 'u', username: 'ana', role: 'ADMISSIONS', sections: ['admissions', 'action:admissions-free-order'] },
  }, 0)
  assert.deepEqual(b.usuario.secciones, ['/operador/llamar', '/acciones/admisiones-en-cualquier-orden'])
})

test('el televisor deja el nombre del puesto de admision tal cual', async () => {
  const { conNombresDePantalla } = await import('@/lib/turnos/nombre-consultorio')
  const [c] = conNombresDePantalla([{ moduloNombre: 'Puesto 1', servicioNombre: 'Admisiones', esAdmision: true }], 'cartelera')
  assert.equal(c.moduloNombre, 'Puesto 1')
})
