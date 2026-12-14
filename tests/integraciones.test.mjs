// Integraciones: panel de conexiones y guia para desarrolladores (SPEC-37).
import assert from 'node:assert/strict'
import test from 'node:test'

const panel = await import('@/lib/integraciones/panel')
const manifiesto = await import('@/lib/integraciones/manifiesto')
const { puedeVerSeccion } = await import('@/lib/permissions/rutas')

const AHORA = Date.parse('2026-12-11T15:00:00Z')

function conexion(cambios = {}) {
  return {
    id: 'int_1',
    name: 'Salud Plus',
    isActive: true,
    scopes: ['appointments:read', 'appointments:write'],
    keyPrefix: 'dtk_live_Ab12',
    events: ['*'],
    webhook: { url: null, failures: 0, disabled: false },
    websocketConnections: 0,
    lastUsedAt: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...cambios,
  }
}

test('Integraciones es solo del administrador', () => {
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/integraciones'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/integraciones'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/integraciones'], '/admin/integraciones'), false)
})

test('estado de uso: en uso, sin uso y ultimo uso', () => {
  assert.deepEqual(panel.estadoDeUso({ lastUsedAt: null }, AHORA), { tono: 'slate', texto: 'Sin uso todavía' })
  assert.deepEqual(panel.estadoDeUso({ lastUsedAt: '2026-12-11T14:57:00Z' }, AHORA), { tono: 'green', texto: 'En uso — hace 3 min' })
  const viejo = panel.estadoDeUso({ lastUsedAt: '2026-12-09T21:10:00Z' }, AHORA)
  assert.equal(viejo.tono, 'slate')
  assert.match(viejo.texto, /^Último uso: 9 dic, 4:10/)
})

test('estado del webhook', () => {
  assert.equal(panel.estadoDelWebhook(conexion()), null)
  const url = 'https://x.co/h'
  assert.equal(panel.estadoDelWebhook(conexion({ webhook: { url, failures: 50, disabled: true } })).tono, 'red')
  assert.deepEqual(panel.estadoDelWebhook(conexion({ webhook: { url, failures: 3, disabled: false } })), { tono: 'amber', texto: '3 fallos seguidos' })
  assert.deepEqual(panel.estadoDelWebhook(conexion({ webhook: { url, failures: 0, disabled: false } })), { tono: 'green', texto: 'Funcionando' })
})

test('el cuerpo: sin "Recibir eventos" no hay webhook; al editar solo va lo que cambio', () => {
  const form = { nombre: ' Salud Plus ', permisos: ['appointments:read', 'appointments:write'], conWebhook: true, url: 'https://a.co/h', eventos: null }
  assert.deepEqual(panel.cuerpoDelFormulario(form), {
    name: 'Salud Plus',
    scopes: ['appointments:write', 'appointments:read'],
    webhookUrl: null,
    events: ['*'],
  })
  const conEventos = { ...form, permisos: [...form.permisos, 'events:read'], eventos: ['ticket.called'] }
  assert.deepEqual(panel.cuerpoDelFormulario(conEventos).events, ['ticket.called'])
  assert.equal(panel.cuerpoDelFormulario(conEventos).webhookUrl, 'https://a.co/h')
  assert.deepEqual(panel.cuerpoDelFormulario(form, conexion()), {})
  assert.deepEqual(panel.cuerpoDelFormulario({ ...form, nombre: 'Otro' }, conexion()), { name: 'Otro' })
})

test('problemas del formulario', () => {
  const base = { nombre: 'A', permisos: ['events:read'], conWebhook: true, url: 'http://a.co', eventos: null }
  assert.equal(panel.problemaDelFormulario({ ...base, nombre: ' ' }), 'Escribe un nombre para la conexión.')
  assert.equal(panel.problemaDelFormulario({ ...base, permisos: [] }), 'Elige al menos un permiso.')
  assert.match(panel.problemaDelFormulario(base), /https:\/\//)
  assert.equal(panel.problemaDelFormulario({ ...base, url: 'https://a.co/h' }), null)
})

test('el .env y su nombre', () => {
  const env = panel.archivoEnv({ integracionId: 'int_1', nombre: 'Salud Plus', apiKey: 'k', inboundSecret: 'i', webhookSecret: null }, 'https://b.co/api/v1/integration')
  assert.equal(
    env,
    'DIGITURNO_API_URL=https://b.co/api/v1/integration\nDIGITURNO_INTEGRATION_ID=int_1\nDIGITURNO_API_KEY=k\nDIGITURNO_INBOUND_SECRET=i\nDIGITURNO_WEBHOOK_SECRET=\n',
  )
  assert.equal(panel.nombreDelArchivoEnv('Prueba Salud Plus — Chinú'), 'digiturno-prueba-salud-plus-chinu.env')
})

test('tiempos en palabras', () => {
  assert.equal(panel.proximoIntento('2026-12-11T15:04:00Z', AHORA), 'próximo intento en 4 min')
  assert.equal(manifiesto.reintentosEnPalabras([60, 300, 1800, 7200, 21600, 43200]), '1 min, 5 min, 30 min, 2 h, 6 h, 12 h')
})

test('el manifiesto: sin comandos ni eventos no lo es', () => {
  assert.equal(manifiesto.leerManifiesto('<html>'), null)
  assert.equal(manifiesto.leerManifiesto({ commands: [] }), null)
  const m = manifiesto.leerManifiesto({ commands: [{ type: 'x', rest: 'GET /x', data: {} }], events: [] })
  assert.equal(m.commands[0].scope, null)
  assert.deepEqual(m.limits.webhookRetrySeconds, [])
})

test('REST: los :campos de la ruta salen del cuerpo; en GET lo demas va en la query', () => {
  const upsert = { type: 'appointment.upsert', scope: 'appointments:write', rest: 'PUT /appointments/:externalId', description: '', data: { externalId: 'C-1', date: '2026-12-12', ok: true } }
  assert.deepEqual(manifiesto.peticionRest(upsert), { metodo: 'PUT', ruta: '/appointments/C-1', cuerpo: { date: '2026-12-12', ok: true }, query: '' })
  const lista = { type: 'appointment.list', scope: null, rest: 'GET /appointments', description: '', data: { date: '2026-12-12' } }
  assert.equal(manifiesto.peticionRest(lista).query, '?date=2026-12-12')
  assert.equal(manifiesto.peticionRest({ ...lista, rest: '' }), null)

  const curl = manifiesto.ejemploRest(upsert, 'curl')
  assert.match(curl, /curl -X PUT "\$DIGITURNO_API_URL\/appointments\/C-1"/)
  assert.match(curl, /Idempotency-Key/)
  assert.doesNotMatch(manifiesto.ejemploRest(lista, 'curl'), /Idempotency-Key/)
  assert.match(manifiesto.ejemploRest(upsert, 'python'), /"ok": True/)
})

test('el sobre del evento usa el molde', () => {
  assert.deepEqual(manifiesto.sobreDelEvento({ id: 'evt_1', type: 'x', data: {} }, 'ticket.called', { code: 'C-014' }), {
    id: 'evt_1',
    type: 'ticket.called',
    data: { code: 'C-014' },
  })
  assert.equal(manifiesto.ancla('comandos', 'appointment.upsert'), 'comandos-appointment-upsert')
})

const guia = await import('@/lib/integraciones/guia')

const MANIFIESTO_DE_PRUEBA = manifiesto.leerManifiesto({
  commands: [
    { type: 'appointment.upsert', rest: 'PUT /appointments/:externalId', description: 'Crea o cambia una cita', data: {} },
    { type: 'ticket.list', rest: 'GET /tickets', data: {} },
    { type: 'ping', rest: '', data: {} },
  ],
  events: [{ type: 'ticket.called', when: 'Cuando el médico llama al paciente', data: {} }],
})

test('el indice de la guia: la parte fija se lee sin el manifiesto', () => {
  const sin = guia.indiceDeLaGuia(null)
  const ids = guia.entradasDelIndice(sin).map((e) => e.id)
  for (const id of ['inicio', 'autenticacion', 'sobre', 'recibir-webhook', 'errores', 'referencia']) assert.ok(ids.includes(id), id)
  assert.equal(sin.find((g) => g.id === 'comandos').entradas.length, 1)
})

test('el indice de la guia: un enlace por comando y por evento, con su metodo', () => {
  const grupos = guia.indiceDeLaGuia(MANIFIESTO_DE_PRUEBA)
  const comandos = grupos.find((g) => g.id === 'comandos').entradas
  assert.deepEqual(
    comandos.map((e) => [e.id, e.metodo]),
    [
      ['comandos', undefined],
      ['comandos-appointment-upsert', 'PUT'],
      ['comandos-ticket-list', 'GET'],
      ['comandos-ping', 'WS'],
    ],
  )
  assert.equal(grupos.find((g) => g.id === 'eventos').entradas[1].id, 'eventos-ticket-called')
})

test('el buscador de la guia: sin tildes, el titulo primero', () => {
  const grupos = guia.indiceDeLaGuia(MANIFIESTO_DE_PRUEBA)
  assert.equal(guia.buscarEnIndice(grupos, 'autenticacion')[0].id, 'autenticacion')
  assert.equal(guia.buscarEnIndice(grupos, 'ticket')[0].id, 'comandos-ticket-list')
  assert.ok(guia.buscarEnIndice(grupos, 'medico llama').some((e) => e.id === 'eventos-ticket-called'))
  assert.equal(guia.buscarEnIndice(grupos, 'zzz').length, 0)
  assert.equal(guia.buscarEnIndice(grupos, '  ').length, guia.entradasDelIndice(grupos).length)
})

test('los campos de un ejemplo: aplanados con su tipo', () => {
  const campos = guia.camposDelEjemplo({ date: '2026-12-12', slots: 2, urgent: false, note: null, patient: { document: '123' }, items: [{ id: 'a' }] })
  assert.deepEqual(
    campos.map((c) => [c.campo, c.tipo]),
    [
      ['date', 'texto'],
      ['slots', 'número'],
      ['urgent', 'sí/no'],
      ['note', 'vacío'],
      ['patient', 'objeto'],
      ['patient.document', 'texto'],
      ['items', 'lista'],
      ['items[].id', 'texto'],
    ],
  )
  assert.deepEqual(guia.camposDelEjemplo([1, 2]), [])
})
