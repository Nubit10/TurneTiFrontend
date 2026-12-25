// SPEC-69: cuanto se recibe en cada ruta, de quien, y lo que sale hacia el Backend.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'
import { mensajeDeMuyPesado, revisarElCuerpo, topeDelCuerpo } from '@/lib/seguridad/tamano-de-la-peticion'

process.env.TURNOS_API_URL = 'http://backend.test:3001'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'
const { default: proxy } = await import('@/proxy')

const MB = 1024 * 1024
const mismoOrigen = { origin: 'http://localhost', host: 'localhost', 'sec-fetch-site': 'same-origin' }
const enviar = (ruta, cabeceras = {}, method = 'POST') => proxy(new NextRequest(`http://localhost${ruta}`, { method, headers: { ...mismoOrigen, ...cabeceras } }))
const destino = (respuesta) => respuesta.headers.get('x-middleware-rewrite')

test('cada ruta tiene su tope: solo las de archivos pasan de 1 MB', () => {
  for (const [ruta, mb] of [
    ['/api/media', 52],
    ['/api/support', 52],
    ['/api/support/abc/messages', 52],
    ['/api/doctor/support', 52],
    ['/api/platform/support/abc/messages', 52],
    ['/api/appointments/import', 11],
    ['/api/appointments/import/preview', 11],
    ['/api/brand/logo', 6],
  ]) {
    assert.deepEqual(topeDelCuerpo(ruta), { bytes: mb * MB, esArchivo: true }, ruta)
  }
  for (const ruta of ['/api/appointments', '/api/media/abc', '/api/supportx', '/api/users', '/api/v1/integration/appointments/batch']) {
    assert.deepEqual(topeDelCuerpo(ruta), { bytes: MB, esArchivo: false }, ruta)
  }
  assert.equal(topeDelCuerpo('/api/auth/callback/credentials').bytes, 64 * 1024)
})

test('se decide con lo que anuncia la peticion', () => {
  const con = (cabeceras) => new Headers(cabeceras)
  assert.equal(revisarElCuerpo('/api/users', con({})), 'cabe')
  assert.equal(revisarElCuerpo('/api/users', con({ 'content-length': '900' })), 'cabe')
  assert.equal(revisarElCuerpo('/api/users', con({ 'content-length': String(2 * MB) })), 'muy_pesado')
  assert.equal(revisarElCuerpo('/api/users', con({ 'content-length': 'mucho' })), 'muy_pesado')
  assert.equal(revisarElCuerpo('/api/media', con({ 'transfer-encoding': 'chunked' })), 'sin_tamano')
  assert.equal(mensajeDeMuyPesado('/api/media'), 'El archivo es demasiado grande. Puede pesar hasta 50 MB.')
  assert.equal(mensajeDeMuyPesado('/api/appointments/import'), 'El archivo es demasiado grande. Puede pesar hasta 10 MB.')
  assert.equal(mensajeDeMuyPesado('/api/brand/logo'), 'El archivo es demasiado grande. Puede pesar hasta 5 MB.')
})

test('lo que no cabe se rechaza, tambien en el ingreso', async () => {
  for (const ruta of ['/api/users', '/api/auth/callback/credentials']) {
    const respuesta = await enviar(ruta, { 'content-length': String(40 * MB) })
    assert.equal(respuesta.status, 413, ruta)
    assert.equal(destino(respuesta), null)
  }
})

test('sin sesion no se recibe un archivo', async () => {
  for (const ruta of ['/api/media', '/api/support', '/api/platform/support/abc/messages', '/api/doctor/support', '/api/appointments/import']) {
    const respuesta = await enviar(ruta, { 'content-length': String(5 * MB) })
    assert.equal(respuesta.status, 401, ruta)
    assert.equal(destino(respuesta), null)
  }
})

test('un archivo grande de un medico se recibe si el Backend reconoce su sesion', async (t) => {
  const cookie = 'turnos_medico=tok'
  const grande = { cookie, 'content-length': String(20 * MB) }
  const fetchDePrueba = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 401 }))
  assert.equal((await enviar('/api/doctor/support', grande)).status, 401)
  assert.equal(fetchDePrueba.mock.calls[0].arguments[1].headers.authorization, 'Bearer tok')

  fetchDePrueba.mock.mockImplementation(async () => new Response('{}', { status: 200 }))
  assert.equal(destino(await enviar('/api/doctor/support', grande)), 'http://backend.test:3001/api/doctor/support')

  fetchDePrueba.mock.resetCalls()
  assert.ok(destino(await enviar('/api/doctor/support', { cookie, 'content-length': '300' })))
  assert.equal(fetchDePrueba.mock.callCount(), 0, 'un mensaje corto no pregunta nada')
})

test('la llave de una integracion llega al Backend, sin cookies y sin mirar el origen', async () => {
  const respuesta = await enviar('/api/v1/integration/appointments', { authorization: 'Bearer dtk_live_x', cookie: 'otra=1', origin: 'https://su-sistema.example' })
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/v1/integration/appointments')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer dtk_live_x')
  assert.equal(respuesta.headers.get('x-middleware-request-cookie'), null)
})

test('las cookies de este sitio no salen hacia el Backend', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/doctor/desk', { headers: { cookie: 'turnos_medico=tok; otra=1' } }))
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok')
  assert.equal(respuesta.headers.get('x-middleware-request-cookie'), null)
})
