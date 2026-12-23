// `proxy.ts` reenvia /api/* al Backend externo (TURNOS_API_URL) y deja
// /api/auth/* para la sesion de Auth.js de este Frontend.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'

process.env.TURNOS_API_URL = 'http://backend.test:3001/'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'
const { default: proxy, config } = await import('@/proxy')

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

// SPEC-61: una sola direccion, `/tv`, y cada navegador recibe su cartelera.
const abrirTv = (agente, busqueda = '') =>
  proxy(new NextRequest(`http://localhost/tv${busqueda}`, { headers: { 'user-agent': agente, authorization: 'Bearer robado' } }))
const LG_2016 = 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/38.0.2125.122 Safari/537.36'
const CHROME_DE_HOY = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36'

test('un televisor recibe en /tv la cartelera liviana del Backend, sin cambiar de direccion', async () => {
  const respuesta = await abrirTv(LG_2016)
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/tv')
  assert.equal(respuesta.headers.get('location'), null)
  assert.equal(respuesta.headers.get('x-cartelera'), 'liviana', 'el service worker no la guarda')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), null)
})

test('un navegador de hoy sigue con la cartelera completa', async () => {
  const respuesta = await abrirTv(CHROME_DE_HOY)
  assert.equal(destino(respuesta), null)
  assert.equal(respuesta.headers.get('x-middleware-next'), '1')
  assert.equal(respuesta.headers.get('x-cartelera'), null)
})

test('?version= fuerza una cartelera y no llega al Backend', async () => {
  assert.equal(destino(await abrirTv(CHROME_DE_HOY, '?version=liviana')), 'http://backend.test:3001/api/tv')
  assert.equal(destino(await abrirTv(LG_2016, '?version=completa')), null)
})

test('la puerta corre en /tv', () => {
  assert.ok(config.matcher.includes('/tv'))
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
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/screens/board', { headers: { cookie: 'turnos_televisor=tok-tv; turnos_televisor_al_dia=1' } }),
  )
  assert.equal(destino(respuesta), 'http://backend.test:3001/api/screens/board')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), 'Bearer tok-tv')
  assert.equal(respuesta.headers.get('set-cookie'), null, 'la cookie ya se renovo hoy')
})

// SPEC-60: la cookie dura 400 dias y se vuelve a poner cada dia que el televisor se usa.
async function primeraCarteleraDelDia(responder, cookie = 'turnos_televisor=tok-tv') {
  const original = globalThis.fetch
  const pedidos = []
  globalThis.fetch = async (url, init) => {
    pedidos.push({ url: String(url), cabeceras: init.headers })
    return responder()
  }
  try {
    const respuesta = await proxy(
      new NextRequest('http://localhost/api/screens/board', { headers: { cookie, authorization: 'Bearer robado', 'accept-encoding': 'zstd' } }),
    )
    return { respuesta, pedidos, cookies: respuesta.headers.getSetCookie() }
  } finally {
    globalThis.fetch = original
  }
}

test('la primera cartelera del dia renueva la cookie del televisor: mismo valor y 400 dias', async () => {
  const { respuesta, pedidos, cookies } = await primeraCarteleraDelDia(
    () =>
      new Response(JSON.stringify({ tickets: [] }), {
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-encoding': 'gzip', 'content-length': '999' },
      }),
  )
  assert.equal(pedidos.length, 1)
  assert.equal(pedidos[0].url, 'http://backend.test:3001/api/screens/board')
  assert.equal(pedidos[0].cabeceras.get('authorization'), 'Bearer tok-tv')
  assert.equal(pedidos[0].cabeceras.get('cookie'), null, 'el token va solo en el Bearer')
  assert.equal(pedidos[0].cabeceras.get('accept-encoding'), null)

  assert.equal(respuesta.status, 200)
  assert.deepEqual(await respuesta.json(), { tickets: [] })
  assert.equal(respuesta.headers.get('cache-control'), 'no-store')
  assert.equal(respuesta.headers.get('content-encoding'), null, 'el cuerpo ya va sin comprimir')
  assert.equal(respuesta.headers.get('content-length'), null)

  const [token, marca] = cookies
  assert.equal(cookies.length, 2)
  assert.match(token, /^turnos_televisor=tok-tv;/)
  assert.match(token, /Max-Age=34560000/)
  assert.match(token, /Path=\/api\/screens/)
  assert.match(token, /HttpOnly/i)
  assert.match(token, /SameSite=strict/i)
  assert.match(marca, /^turnos_televisor_al_dia=1;/)
  assert.match(marca, /Max-Age=86400/, 'como mucho una vez al dia')
})

test('un televisor desvinculado o un fallo del Backend no renuevan la cookie', async () => {
  for (const estado of [401, 429, 500, 503]) {
    const { respuesta, cookies } = await primeraCarteleraDelDia(
      () => new Response(JSON.stringify({ code: 'screen_unlinked' }), { status: estado, headers: { 'retry-after': '7' } }),
    )
    assert.equal(respuesta.status, estado)
    assert.equal(respuesta.headers.get('retry-after'), '7')
    assert.deepEqual(await respuesta.json(), { code: 'screen_unlinked' }, 'la respuesta llega tal cual')
    assert.deepEqual(cookies, [])
  }
})

test('sin conexion con el Backend la primera cartelera del dia da 502 y no toca la cookie', async () => {
  const { respuesta, cookies } = await primeraCarteleraDelDia(() => {
    throw new TypeError('fetch failed')
  })
  assert.equal(respuesta.status, 502)
  assert.deepEqual(cookies, [])
})

test('sin cookie del televisor no hay nada que renovar', async () => {
  const { respuesta, pedidos } = await primeraCarteleraDelDia(() => new Response('{}'), 'otra=1')
  assert.equal(respuesta.status, 401)
  assert.equal(pedidos.length, 0)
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
  assert.match(respuesta.headers.get('set-cookie') ?? '', /turnos_televisor_al_dia=;/)
})
