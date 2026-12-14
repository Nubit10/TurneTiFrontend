// Traer la agenda del sistema del negocio (SPEC-42).
import assert from 'node:assert/strict'
import test from 'node:test'

const c = await import('@/lib/integraciones/conector')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')

const AHORA = Date.parse('2026-12-13T15:00:00Z')

function conector(cambios = {}) {
  return {
    id: 'con_1',
    integrationId: 'int_1',
    integrationName: 'Salud Plus',
    isActive: true,
    auth: { type: 'login', username: 'digiturno', loginUrl: 'https://his.x.com/login', loginBody: '{"u":"{{username}}"}', tokenPath: '$.data.token', tokenTtlMinutes: 30 },
    request: {
      method: 'GET',
      url: 'https://his.x.com/citas?fecha={{dateFormatted}}&pagina={{page}}&sede={{sede}}',
      headers: { Accept: 'application/json' },
      variables: { sede: 'principal' },
      pagination: { type: 'page', startAt: 1, maxPages: 20 },
    },
    mapping: {
      listPath: '$.data.citas',
      dateFormat: 'DD/MM/YYYY',
      fields: { externalId: '$.id', patientDocument: '$.doc', patientName: '$.nombre', professionalKey: '$.medico', date: '$.fecha', time: '$.hora' },
      statusMap: { ANULADA: 'CANCELLED' },
    },
    schedule: { everyMinutes: 10, from: '06:00', to: '20:00', days: 'today' },
    secretsSet: { password: true, token: false, headerValue: false, clientSecret: false },
    state: { running: false, lastRunAt: null, lastSuccessAt: null, lastStatus: null, lastError: null, lastSummary: null, consecutiveFailures: 0 },
    updatedAt: null,
    ...cambios,
  }
}

test('ida y vuelta: el formulario de un conector guardado da el mismo cuerpo, sin secretos', () => {
  const f = c.formularioDesdeConector(conector())
  assert.equal(f.secretos.password, '')
  const cuerpo = c.cuerpoDelFormulario(f)
  assert.equal(cuerpo.secrets, undefined)
  assert.deepEqual(cuerpo.auth, conector().auth)
  assert.deepEqual(cuerpo.request, conector().request)
  assert.deepEqual(cuerpo.mapping, conector().mapping)
  assert.deepEqual(cuerpo.schedule, conector().schedule)
  assert.deepEqual(c.revisarFormulario(f), {})
})

test('solo va el secreto del tipo elegido, y solo si se escribio', () => {
  const f = c.formularioDesdeConector(conector())
  f.secretos = { password: 'nueva', token: 'otro', headerValue: '', clientSecret: '' }
  assert.deepEqual(c.cuerpoDelFormulario(f).secrets, { password: 'nueva' })
  f.credencial = 'bearer'
  assert.deepEqual(c.cuerpoDelFormulario(f).secrets, { token: 'otro' })
  assert.deepEqual(c.cuerpoDelFormulario(f).auth, { type: 'bearer' })
  f.credencial = 'none'
  assert.equal(c.cuerpoDelFormulario(f).secrets, undefined)
})

test('cuerpo solo con POST; filas vacias fuera; opcionales vacios fuera', () => {
  const f = c.formularioVacio('int_1')
  f.url = 'https://x.co/citas'
  f.cuerpo = '{"fecha":"{{date}}"}'
  f.cabeceras = [{ clave: ' ', valor: 'x' }]
  f.campos.serviceKey = '  '
  let cuerpo = c.cuerpoDelFormulario(f)
  assert.equal(cuerpo.request.body, undefined)
  assert.equal(cuerpo.request.headers, undefined)
  assert.equal('serviceKey' in cuerpo.mapping.fields, false)
  f.metodo = 'POST'
  cuerpo = c.cuerpoDelFormulario(f)
  assert.equal(cuerpo.request.body, '{"fecha":"{{date}}"}')
})

test('revision local: obligatorios, rutas JSON y la hora salvo ISO', () => {
  const f = c.formularioVacio('int_1')
  f.url = 'https://x.co'
  f.rutaDeLaLista = 'data.citas'
  const errores = c.revisarFormulario(f)
  assert.match(errores['mapping.listPath'], /\$\.datos\.citas/)
  assert.ok(errores['mapping.fields.time'])
  f.formatoDeFecha = 'ISO'
  assert.equal(c.revisarFormulario(f)['mapping.fields.time'], undefined)
  assert.equal(c.esRutaJson('$.lista[0].id'), true)
  assert.equal(c.esRutaJson('$.lista[*].id'), false)
  f.cadaMinutos = '3'
  assert.ok(c.revisarFormulario(f)['schedule.everyMinutes'])
})

test('el 400 del Backend cae junto a su campo', () => {
  assert.deepEqual(c.errorDelCampo({ field: 'mapping.listPath', message: 'Ruta no válida' }), { campo: 'mapping.listPath', mensaje: 'Ruta no válida' })
  assert.equal(c.errorDelCampo({ message: 'x' }), null)
  assert.equal(c.bloqueDelCampo('mapping.fields.date'), 'lectura')
  assert.equal(c.bloqueDelCampo('secrets.password'), 'credenciales')
})

test('marcadores de la URL con la fecha en el formato elegido', () => {
  const f = c.formularioDesdeConector(conector())
  const m = c.marcadoresDeLaUrl(f, '2026-12-13')
  assert.deepEqual(m.map((x) => x.marcador), ['{{date}}', '{{dateFormatted}}', '{{page}}', '{{sede}}'])
  assert.equal(m[1].ejemplo, '13/12/2026')
})

test('estado en palabras: nunca, bien, falló, detenida, corriendo', () => {
  const estado = (s) => c.estadoDelConector(conector({ state: { ...conector().state, ...s } }), AHORA)
  assert.equal(estado({}).tono, 'slate')
  assert.equal(estado({ lastRunAt: '2026-12-13T14:57:00Z', lastStatus: 'ok', lastSuccessAt: '2026-12-13T14:57:00Z' }).titulo, 'Última sincronización: hace 3 min ✓')
  const fallo = estado({ lastRunAt: '2026-12-13T14:57:00Z', lastStatus: 'failed', lastError: '401 del sistema', consecutiveFailures: 3 })
  assert.equal(fallo.tono, 'red')
  assert.match(fallo.titulo, /3 veces seguidas\): 401 del sistema$/)
  assert.equal(estado({ lastRunAt: '2026-12-13T14:57:00Z', lastStatus: 'stopped', lastError: 'x' }).tono, 'amber')
  assert.equal(estado({ running: true }).tono, 'blue')
})

test('aviso al administrador: 3 fallos seguidos o detenida', () => {
  const con = (s) => conector({ state: { ...conector().state, ...s } })
  assert.equal(c.necesitaAviso(null), false)
  assert.equal(c.necesitaAviso(con({ lastStatus: 'failed', consecutiveFailures: 2 })), false)
  assert.equal(c.necesitaAviso(con({ lastStatus: 'failed', consecutiveFailures: 3 })), true)
  assert.equal(c.necesitaAviso(con({ lastStatus: 'stopped' })), true)
  assert.equal(c.necesitaAviso(con({ lastStatus: 'ok' })), false)
})

test('solo sirven las conexiones con appointments:write', () => {
  const lista = [{ id: 'a', scopes: ['appointments:read'] }, { id: 'b', scopes: ['appointments:write'] }]
  assert.deepEqual(c.conexionesQueSirven(lista).map((x) => x.id), ['b'])
})

test('connector.changed llega como conector.cambiado', () => {
  const m = interpretarMensajeDelCanal(JSON.stringify({ type: 'connector.changed', status: 'stopped', failures: 0, message: 'Borraría 30 citas' }))
  assert.deepEqual(m, { tipo: 'evento', evento: { tipo: 'conector.cambiado', status: 'stopped', failures: 0, message: 'Borraría 30 citas' } })
  assert.equal(interpretarMensajeDelCanal(JSON.stringify({ type: 'connector.changed', status: 'raro' })), null)
})
