// SPEC-40: el televisor se vincula con un codigo de 6 digitos y su QR.
// Codigo, estado del emparejamiento, respuesta del panel, el QR (leido de
// vuelta con un lector propio de esta prueba) y el proxy que guarda el token.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'

process.env.TURNOS_API_URL = 'http://backend.test:3001/'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'

const {
  limpiarCodigo,
  esCodigoCompleto,
  codigoPartido,
  codigoDeLaDireccion,
  direccionDelQr,
  emparejamientoDesdeElBackend,
  estadoDelEmparejamiento,
  msHastaPedirOtro,
  cuentaAtras,
  vinculacionRespondida,
  textoDelAparato,
  cuerpoDeAgregarAparato,
  cuerpoDeVincularEnLaSala,
} = await import('@/lib/pantallas/vinculacion')
const { codificarQr } = await import('@/lib/qr/codificar')
const { esRutaDeUnEmparejamiento, esRutaConTokenDelTelevisor } = await import('@/lib/contratos/televisores')
const { default: proxy } = await import('@/proxy')

test('el codigo acepta 482 193, 482-193 y pegado con espacios', () => {
  assert.equal(limpiarCodigo('482 193'), '482193')
  assert.equal(limpiarCodigo('482-193'), '482193')
  assert.equal(limpiarCodigo(' 48 21 93 7'), '482193')
  assert.equal(esCodigoCompleto('48219'), false)
  assert.equal(esCodigoCompleto('482193'), true)
  assert.equal(codigoPartido('482193'), '482 193')
  assert.equal(codigoDeLaDireccion('482-193'), '482193')
  assert.equal(codigoDeLaDireccion('12'), null)
  assert.equal(codigoDeLaDireccion(undefined), null)
})

test('el QR lleva al panel de este mismo Frontend', () => {
  assert.equal(direccionDelQr('https://turnos.ejemplo.co/', '482193'), 'https://turnos.ejemplo.co/televisores/vincular?codigo=482193')
})

test('POST /screens/pairing: el codigo, cuando vence y el secreto', () => {
  const cuerpo = { pairingId: 'p-1', code: '482193', expiresAt: '2026-12-13T15:10:00.000Z', secret: 's3' }
  assert.deepEqual(emparejamientoDesdeElBackend(cuerpo), { id: 'p-1', codigo: '482193', venceEn: cuerpo.expiresAt, secreto: 's3' })
  assert.equal(emparejamientoDesdeElBackend({ ...cuerpo, secret: '' }), null)
  assert.equal(emparejamientoDesdeElBackend({ ...cuerpo, code: '12' }), null)
})

test('GET /screens/pairing/:id: esperando, vencido y vinculado (sin token)', () => {
  assert.deepEqual(estadoDelEmparejamiento({ status: 'waiting', expiresAt: 'x' }), { tipo: 'esperando' })
  assert.deepEqual(estadoDelEmparejamiento({ status: 'expired' }), { tipo: 'vencido' })
  assert.deepEqual(
    estadoDelEmparejamiento({ status: 'linked', screen: { id: 's', name: 'TV entrada', roomName: 'Sala A', floor: 'Piso 1' }, device: { id: 'd', name: 'Pared norte' } }),
    { tipo: 'vinculado', televisor: { nombre: 'TV entrada', aparato: 'Pared norte', sala: 'Sala A', piso: 'Piso 1' } },
  )
  assert.deepEqual(estadoDelEmparejamiento(null), { tipo: 'esperando' })
})

test('el codigo siguiente se pide 20 s antes de vencer; la cuenta atras en m:ss', () => {
  const ahora = Date.parse('2026-12-13T15:00:00.000Z')
  assert.equal(msHastaPedirOtro('2026-12-13T15:10:00.000Z', ahora), 600_000 - 20_000)
  assert.equal(msHastaPedirOtro('2026-12-13T15:00:05.000Z', ahora), 0)
  assert.equal(cuentaAtras('2026-12-13T15:09:41.000Z', ahora), '9:41')
  assert.equal(cuentaAtras('2026-12-13T14:00:00.000Z', ahora), '0:00')
})

test('Vincular televisor: el televisor creado y el aparato que se conecto', () => {
  const { televisor, aparato } = vinculacionRespondida({
    screen: { id: 'tv-1', roomId: 'r-1', name: 'TV entrada' },
    device: { id: 'd-1', name: 'Pared norte', agent: 'Chrome en Android TV', ip: '190.1.2.3', linkedAt: '2026-12-13T15:00:00.000Z' },
  })
  assert.equal(televisor?.nombre, 'TV entrada')
  assert.deepEqual(aparato, { nombre: 'Pared norte', agente: 'Chrome en Android TV', ip: '190.1.2.3', vinculadoEn: '2026-12-13T15:00:00.000Z' })
  assert.equal(textoDelAparato(aparato), 'Chrome en Android TV, 190.1.2.3')
  assert.equal(textoDelAparato({ nombre: null, agente: null, ip: null, vinculadoEn: null }), null)
  // SPEC-43: agregar un aparato lleva el nombre solo si se escribio.
  assert.deepEqual(cuerpoDeAgregarAparato('482193', '  '), { code: '482193' })
  assert.deepEqual(cuerpoDeAgregarAparato('482193', ' Pared sur '), { code: '482193', name: 'Pared sur' })
  assert.deepEqual(cuerpoDeVincularEnLaSala('482193', ' TV 1 ', { officeIds: ['o1'] }, 'Norte'), { code: '482193', name: 'TV 1', deviceName: 'Norte', officeIds: ['o1'] })
})

test('el emparejamiento no es una ruta con el token del televisor', () => {
  assert.equal(esRutaDeUnEmparejamiento('/api/screens/pairing/p-1'), true)
  assert.equal(esRutaDeUnEmparejamiento('/api/screens/pairing'), false)
  assert.equal(esRutaConTokenDelTelevisor('/api/screens/pairing'), false)
})

// --- El QR: se lee de vuelta con un lector independiente -----------------------------------

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

function gfMul(x, y) {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

/** Lee el QR de una version sin informacion de version (1-6) en un solo bloque o en bloques iguales. */
function leerQr(m) {
  const n = m.length
  const version = (n - 17) / 4
  // Formato: bits 0-14 junto al buscador de arriba a la izquierda (ver ISO 18004, 7.9).
  const at = (x, y) => (m[y][x] ? 1 : 0)
  const posiciones = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]
  let formato = 0
  posiciones.forEach(([x, y], i) => {
    formato |= at(x, y) << i
  })
  formato ^= 0x5412
  const datosDelFormato = formato >>> 10
  let r = datosDelFormato
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
  assert.equal(formato & 0x3ff, r & 0x3ff, 'el BCH del formato no cuadra')
  const nivel = datosDelFormato >>> 3
  const mascara = datosDelFormato & 7

  // Que es fijo (lo recalcula este lector: buscadores, separadores, tiempo, formato, alineacion).
  const fijo = Array.from({ length: n }, () => new Array(n).fill(false))
  const marcar = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < n && y < n) fijo[y][x] = true
  }
  marcar(0, 0, 9, 9)
  marcar(n - 8, 0, 8, 9)
  marcar(0, n - 8, 9, 8)
  marcar(6, 0, 1, n)
  marcar(0, 6, n, 1)
  if (version >= 2) {
    const c = n - 7
    marcar(c - 2, c - 2, 5, 5)
  }

  const bits = []
  // Pares de columnas de derecha a izquierda (saltando la 6), subiendo y bajando por turnos.
  let sube = true
  for (let derecha = n - 1; derecha >= 1; derecha -= 2, sube = !sube) {
    if (derecha === 6) derecha = 5
    for (let k = 0; k < n; k++) {
      const y = sube ? n - 1 - k : k
      for (const x of [derecha, derecha - 1]) {
        if (fijo[y][x]) continue
        bits.push(m[y][x] !== MASCARAS[mascara](x, y))
      }
    }
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | (b ? 1 : 0), 0))
  return { nivel, mascara, bytes }
}

test('el QR se lee: formato valido, Reed-Solomon sin errores y el texto de vuelta', () => {
  const texto = 'https://turnos.ejemplo.co/televisores/vincular?codigo=482193'
  const m = codificarQr(texto, 'M')
  assert.equal(m.length, 33, 'version 4')
  // Buscadores en las tres esquinas.
  for (const [x, y] of [[0, 0], [m.length - 7, 0], [0, m.length - 7]]) {
    assert.equal(m[y][x], true)
    assert.equal(m[y + 1][x + 1], false)
    assert.equal(m[y + 3][x + 3], true)
  }
  const { nivel, bytes } = leerQr(m)
  assert.equal(nivel, 0, 'nivel M')
  // Version 4-M: 2 bloques de 32 datos + 18 de correccion, intercalados.
  const bloques = [[], []]
  for (let i = 0; i < 100; i++) bloques[i % 2].push(bytes[i])
  for (const bloque of bloques) {
    // Sindromes del bloque entero: todos 0 si el Reed-Solomon esta bien.
    let a = 1
    for (let s = 0; s < 18; s++) {
      let v = 0
      for (const b of bloque) v = gfMul(v, a) ^ b
      assert.equal(v, 0, `sindrome ${s}`)
      a = gfMul(a, 2)
    }
  }
  const datos = [...bloques[0].slice(0, 32), ...bloques[1].slice(0, 32)]
  const bitsDeDatos = datos.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >>> (7 - i)) & 1))
  const leer = (desde, largo) => bitsDeDatos.slice(desde, desde + largo).reduce((a, b) => (a << 1) | b, 0)
  assert.equal(leer(0, 4), 0b0100, 'modo byte')
  const largo = leer(4, 8)
  const salida = Array.from({ length: largo }, (_, i) => leer(12 + i * 8, 8))
  assert.equal(new TextDecoder().decode(new Uint8Array(salida)), texto)
})

test('un texto corto cabe en la version 1', () => {
  assert.equal(codificarQr('482193').length, 21)
})

// --- El proxy ----------------------------------------------------------------------------

const MISMO_ORIGEN = { origin: 'http://localhost', host: 'localhost', 'sec-fetch-site': 'same-origin' }

test('pedir el codigo sale sin ningun token', async () => {
  const respuesta = await proxy(
    new NextRequest('http://localhost/api/screens/pairing', {
      method: 'POST',
      headers: { ...MISMO_ORIGEN, cookie: 'turnos_televisor=viejo', 'x-device-id': 'equipo-123456' },
    }),
  )
  assert.equal(respuesta.headers.get('x-middleware-rewrite'), 'http://backend.test:3001/api/screens/pairing')
  assert.equal(respuesta.headers.get('x-middleware-request-authorization'), null)
})

async function conBackend(respuestaDelBackend, hacer) {
  const original = globalThis.fetch
  const pedidos = []
  globalThis.fetch = async (url, init) => {
    pedidos.push({ url: String(url), init })
    return respuestaDelBackend()
  }
  try {
    return await hacer(pedidos)
  } finally {
    globalThis.fetch = original
  }
}

test('con linked, el token va a la cookie del televisor y no a la pagina', async () => {
  await conBackend(
    () => new Response(JSON.stringify({ status: 'linked', token: 'tok-tv', screen: { name: 'TV entrada' } }), { status: 200 }),
    async (pedidos) => {
      const respuesta = await proxy(new NextRequest('http://localhost/api/screens/pairing/p-1', { headers: { 'x-pairing-secret': 's3' } }))
      assert.equal(pedidos[0].url, 'http://backend.test:3001/api/screens/pairing/p-1')
      assert.equal(new Headers(pedidos[0].init.headers).get('x-pairing-secret'), 's3')
      assert.equal(pedidos[0].init.method, 'GET')
      assert.deepEqual(await respuesta.json(), { status: 'linked', screen: { name: 'TV entrada' } })
      const cookie = respuesta.headers.get('set-cookie')
      assert.match(cookie, /turnos_televisor=tok-tv/)
      assert.match(cookie, /HttpOnly/i)
      assert.match(cookie, /Path=\/api\/screens/)
    },
  )
})

test('mientras espera se pasa la respuesta tal cual y sin cookie', async () => {
  await conBackend(
    () => new Response(JSON.stringify({ status: 'waiting', expiresAt: '2026-12-13T15:10:00.000Z' }), { status: 200 }),
    async () => {
      const respuesta = await proxy(new NextRequest('http://localhost/api/screens/pairing/p-1'))
      assert.equal(respuesta.status, 200)
      assert.equal((await respuesta.json()).status, 'waiting')
      assert.equal(respuesta.headers.get('set-cookie'), null)
    },
  )
})

test('un 404 del emparejamiento llega igual a la pagina', async () => {
  await conBackend(
    () => new Response(JSON.stringify({ statusCode: 404, message: 'No existe' }), { status: 404 }),
    async () => {
      const respuesta = await proxy(new NextRequest('http://localhost/api/screens/pairing/p-1'))
      assert.equal(respuesta.status, 404)
    },
  )
})
