// Entrar con el usuario del sistema del negocio (SPEC-44).
import assert from 'node:assert/strict'
import test from 'node:test'

const s = await import('@/lib/integraciones/inicio-de-sesion')
const u = await import('@/lib/usuarios/backend')

const PROVEEDOR = {
  id: 'idp_1',
  kind: 'HTTP_LOGIN',
  displayName: 'Salud Plus',
  isActive: true,
  config: {
    url: 'https://his.x.com/api/login',
    method: 'POST',
    format: 'json',
    body: '{ "usuario": "{{username}}", "clave": "{{password}}" }',
    headers: { Accept: 'application/json' },
    success: { status: [200, 201], path: '$.ok', equals: true },
    namePath: '$.data.nombreCompleto',
    active: { path: '$.data.estado', equals: ['ACTIVO', 'A'] },
    timeoutMs: 5000,
  },
  secretHeaders: ['X-Api-Key'],
  updatedAt: '2026-12-13T10:00:00Z',
}

test('valores esperados: texto ↔ valor', () => {
  assert.equal(s.valorDelTexto('true'), true)
  assert.equal(s.valorDelTexto(' 1 '), 1)
  assert.equal(s.valorDelTexto('ACTIVO'), 'ACTIVO')
  assert.deepEqual(s.valorDelTexto('ACTIVO, A'), ['ACTIVO', 'A'])
  assert.equal(s.valorDelTexto('  '), null)
  assert.equal(s.textoDelValor(['ACTIVO', 'A']), 'ACTIVO, A')
  assert.equal(s.textoDelValor(true), 'true')
  assert.deepEqual(s.codigosDelTexto('200, 201 200'), [200, 201])
  assert.equal(s.codigosDelTexto('200, ok'), null)
  assert.equal(s.codigosDelTexto(''), null)
})

test('lo guardado vuelve igual al Backend, sin secretos si no cambian', () => {
  const f = s.formularioDesdeProveedor(PROVEEDOR)
  assert.equal(f.segundos, '5')
  assert.equal(f.valorDeActiva, 'ACTIVO, A')
  assert.deepEqual(f.secretas, [{ nombre: 'X-Api-Key', valor: '', guardada: true }])
  assert.deepEqual(s.revisarFormulario(f), {})
  const cuerpo = s.cuerpoDelFormulario(f)
  assert.equal(cuerpo.secrets, undefined)
  assert.deepEqual(cuerpo.config.success, { status: [200, 201], path: '$.ok', equals: true })
  assert.deepEqual(cuerpo.config.active, { path: '$.data.estado', equals: ['ACTIVO', 'A'] })
  assert.equal(cuerpo.config.timeoutMs, 5000)
  assert.deepEqual(cuerpo.config.headers, { Accept: 'application/json' })
})

test('secretos: nueva con valor, guardada reemplazada y guardada quitada con ""', () => {
  const f = s.formularioDesdeProveedor({ ...PROVEEDOR, secretHeaders: ['X-Api-Key', 'X-Vieja'] })
  const sinVieja = { ...f, ...s.quitarSecreta(f, 1) }
  sinVieja.secretas = [{ ...sinVieja.secretas[0], valor: 'nueva-llave' }, { nombre: 'X-Otra', valor: 'abc', guardada: false }]
  assert.deepEqual(s.cuerpoDelFormulario(sinVieja).secrets, { headers: { 'X-Vieja': '', 'X-Api-Key': 'nueva-llave', 'X-Otra': 'abc' } })
  // Una nueva sin valor no se deja guardar.
  const sinValor = { ...f, secretas: [...f.secretas, { nombre: 'X-Nueva', valor: '', guardada: false }] }
  assert.ok(s.revisarFormulario(sinValor)['secrets.headers'])
})

test('revisión local: marcadores, JSON, URL, rutas y tiempo', () => {
  const f = s.formularioVacio()
  const e = s.revisarFormulario({ ...f, cuerpo: '{"u":"{{username}}"}', segundos: '20', rutaDeActiva: '$.estado' })
  assert.ok(e.displayName)
  assert.ok(e['config.url'])
  assert.match(e['config.body'], /\{\{password\}\}/)
  assert.ok(e['config.timeoutMs'])
  assert.ok(e['config.active.equals'])
  assert.ok(s.revisarFormulario({ ...f, nombre: 'X', url: 'https://x', cuerpo: '{ "u": {{username}}, "c": "{{password}}" }' })['config.body'])
  assert.ok(s.revisarFormulario({ ...f, nombre: 'X', url: 'ftp://x' })['config.url'])
  assert.deepEqual(s.revisarFormulario({ ...f, nombre: 'X', url: 'http://localhost:4000/login' }), {})
  assert.deepEqual(s.revisarFormulario({ ...f, nombre: 'X', url: 'https://x', formato: 'form', cuerpo: s.PLANTILLA_DEL_CUERPO.form }), {})
})

test('insertar marcador: entre comillas en JSON, tal cual en formulario', () => {
  assert.deepEqual(s.insertarMarcador('{ "u":  }', 7, 7, '{{username}}', 'json'), { texto: '{ "u": "{{username}}" }', cursor: 21 })
  assert.equal(s.insertarMarcador('{ "u": "" }', 8, 8, '{{username}}', 'json').texto, '{ "u": "{{username}}" }')
  assert.equal(s.insertarMarcador('u=', 2, 2, '{{username}}', 'form').texto, 'u={{username}}')
})

test('resultado de Probar en palabras', () => {
  assert.deepEqual(s.lecturaDeLaPrueba({ ok: true, statusCode: 200, ms: 120, name: 'Ana Pérez', unavailable: false }), {
    tono: 'green',
    titulo: 'Entraría',
    detalle: 'Con el nombre «Ana Pérez».',
  })
  assert.equal(s.lecturaDeLaPrueba({ ok: false, statusCode: 401, ms: 80, reason: 'Respondió 401', unavailable: false }).tono, 'red')
  assert.match(s.lecturaDeLaPrueba({ ok: false, statusCode: null, ms: 8000, unavailable: true }).titulo, /no podría entrar/)
})

test('respuesta del GET: provider null o raro = sin configurar', () => {
  assert.equal(s.proveedorDeLaRespuesta({ provider: null }), null)
  assert.equal(s.proveedorDeLaRespuesta({}), null)
  assert.equal(s.proveedorDeLaRespuesta({ provider: PROVEEDOR }).displayName, 'Salud Plus')
  assert.equal(s.nombreDelSistema(null), 'el sistema del negocio')
})

test('usuarios: authSource y externalUsername en la lista y en el cuerpo', () => {
  const leido = u.usuarioDesdeBackend({ id: 'u1', username: 'ana', fullName: 'Ana', role: 'ADMISSIONS', authSource: 'EXTERNAL', externalUsername: 'aperez' })
  assert.equal(leido.entraCon, 'EXTERNAL')
  assert.equal(leido.usuarioExterno, 'aperez')
  assert.equal(u.usuarioDesdeBackend({ id: 'u2', username: 'luis', role: 'ADMIN' }).entraCon, 'LOCAL')

  const base = { nombre: 'Ana', usuario: 'ana', rol: 'ADMISIONISTA', area: '', password: 'no-va', secciones: null, salaId: null }
  const externo = u.cuerpoDeUsuario({ ...base, entraCon: 'EXTERNAL', usuarioExterno: ' aperez ' }, true)
  assert.equal(externo.authSource, 'EXTERNAL')
  assert.equal(externo.externalUsername, 'aperez')
  assert.equal('password' in externo, false)
  assert.equal(u.cuerpoDeUsuario({ ...base, entraCon: 'EXTERNAL', usuarioExterno: '' }, true).externalUsername, null)

  const local = u.cuerpoDeUsuario({ ...base, entraCon: 'LOCAL', usuarioExterno: 'aperez' }, false)
  assert.equal(local.authSource, 'LOCAL')
  assert.equal('externalUsername' in local, false)
  assert.equal(local.password, 'no-va')
})
