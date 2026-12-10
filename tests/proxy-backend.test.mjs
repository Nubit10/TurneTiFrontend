// `proxy.ts` reenvia /api/* al Backend externo (TURNOS_API_URL) y deja
// /api/auth/* para la sesion de Auth.js de este Frontend.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'

process.env.TURNOS_API_URL = 'http://backend.test:3001/'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'
const { default: proxy } = await import('@/proxy')

const destino = (respuesta) => respuesta.headers.get('x-middleware-rewrite')

test('una lectura de la API va al Backend con la misma ruta y busqueda', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/turnos/historial?pagina=2'))
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/turnos/historial?pagina=2')
})

test('el token que trae el navegador no llega al Backend', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/turnos/pendientes', { headers: { authorization: 'Bearer robado' } }),
  )
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), null)
})

test('la sesion de Auth.js no se reenvia', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/auth/session'))
  assert.equal(destino(respuesta), null)
})

test('un cambio desde otro sitio se rechaza antes de llegar al Backend', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/turnos/llamar-siguiente', {
      method: 'POST',
      headers: { origin: 'https://otro-sitio.example', 'sec-fetch-site': 'cross-site', host: 'localhost' },
    }),
  )
  assert.equal(respuesta.status, 403)
  assert.equal(destino(respuesta), null)
})

// SPEC-19: la sesion del medico. El token queda en una cookie HttpOnly.
test('el ingreso del medico guarda el token en una cookie y no lo devuelve', async () => {
  const original = globalThis.fetch
  let pedido
  globalThis.fetch = async (url, init) => {
    pedido = { url: String(url), body: init.body }
    return new Response(JSON.stringify({ token: 'tok-medico', professional: { name: 'ANA' } }), {
      status: 201,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    const respuesta = await proxy(
      new NextRequest('http://localhost/api/doctor/session', {
        method: 'POST',
        body: JSON.stringify({ businessCode: 'h', pin: '123456' }),
        headers: { origin: 'http://localhost', host: 'localhost', 'sec-fetch-site': 'same-origin' },
      }),
    )
    assert.equal(pedido.url, 'http://backend.test:3001/api/doctor/session')
    assert.equal(respuesta.status, 201)
    assert.deepEqual(await respuesta.json(), { professional: { name: 'ANA' } })
    const cookie = respuesta.headers.get('set-cookie')
    assert.match(cookie, /turnos_medico=tok-medico/)
    assert.match(cookie, /HttpOnly/i)
    assert.match(cookie, /Path=\/api\/doctor/)
  } finally {
    globalThis.fetch = original
  }
})

test('las rutas del medico salen con el token de su cookie', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/doctor/desk', { headers: { cookie: 'turnos_medico=tok-medico' } }),
  )
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/doctor/desk')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok-medico')
})

test('salir del consultorio borra la cookie del medico', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/doctor/session', {
      method: 'DELETE',
      headers: { cookie: 'turnos_medico=tok-medico', origin: 'http://localhost', host: 'localhost', 'sec-fetch-site': 'same-origin' },
    }),
  )
  assert.match(respuesta.headers.get('set-cookie') ?? '', /turnos_medico=;/)
})

// SPEC-23: el televisor. El token queda en una cookie HttpOnly de /api/screens.
const mismoOrigen = { origin: 'http://localhost', host: 'localhost', 'sec-fetch-site': 'same-origin' }

test('vincular el televisor guarda el token en una cookie, manda X-Device-Id y no devuelve el token', async () => {
  const original = globalThis.fetch
  let pedido
  globalThis.fetch = async (url, init) => {
    pedido = { url: String(url), equipo: init.headers.get('x-device-id') }
    return new Response(JSON.stringify({ token: 'tok-tv', name: 'Televisor 3' }), {
      status: 201,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    const respuesta = await proxy(
      new NextRequest('http://localhost/api/screens/link', {
        method: 'POST',
        body: JSON.stringify({ businessCode: 'hospital-chinu', pin: '482' }),
        headers: { ...mismoOrigen, 'x-device-id': 'equipo-de-prueba-1' },
      }),
    )
    assert.equal(pedido.url, 'http://backend.test:3001/api/screens/link')
    assert.equal(pedido.equipo, 'equipo-de-prueba-1')
    assert.equal(respuesta.status, 201)
    assert.deepEqual(await respuesta.json(), { name: 'Televisor 3' })
    const cookie = respuesta.headers.get('set-cookie')
    assert.match(cookie, /turnos_televisor=tok-tv/)
    assert.match(cookie, /HttpOnly/i)
    assert.match(cookie, /Path=\/api\/screens/)
  } finally {
    globalThis.fetch = original
  }
})

test('un PIN malo del televisor devuelve el 401 tal cual y sin cookie', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ statusCode: 401, message: 'PIN incorrecto.' }), { status: 401, headers: { 'content-type': 'application/json' } })
  try {
    const respuesta = await proxy(
      new NextRequest('http://localhost/api/screens/link', { method: 'POST', body: '{}', headers: mismoOrigen }),
    )
    assert.equal(respuesta.status, 401)
    assert.equal((await respuesta.json()).message, 'PIN incorrecto.')
    assert.equal(respuesta.headers.get('set-cookie'), null)
  } finally {
    globalThis.fetch = original
  }
})

test('la cartelera del televisor sale con el token de su cookie', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/screens/board', { headers: { cookie: 'turnos_televisor=tok-tv' } }))
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/screens/board')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok-tv')
})

test('sin cookie, el canal del televisor responde 401 screen_not_linked sin ir al Backend', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/screens/stream'))
  assert.equal(respuesta.status, 401)
  assert.equal(destino(respuesta), null)
  assert.equal((await respuesta.json()).code, 'screen_not_linked')
})

test('el audio del llamado del televisor sale con el token de su cookie (SPEC-28)', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/screens/voice/v-1', { headers: { cookie: 'turnos_televisor=tok-tv' } }))
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/screens/voice/v-1')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok-tv')
})

test('el panel de televisores no usa el token del televisor', async () => {
  const respuesta = await proxy(new NextRequest('http://localhost/api/screens', { headers: { cookie: 'turnos_televisor=tok-tv' } }))
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/screens')
  assert.notEqual(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok-tv')
})

test('olvidar el televisor borra su cookie sin ir al Backend', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/screens/link', { method: 'DELETE', headers: { ...mismoOrigen, cookie: 'turnos_televisor=tok-tv' } }),
  )
  assert.equal(respuesta.status, 204)
  assert.equal(destino(respuesta), null)
  assert.match(respuesta.headers.get('set-cookie') ?? '', /turnos_televisor=;/)
})
