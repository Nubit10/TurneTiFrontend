// Rutas que el Backend actual aun no tiene: el proxy las responde con un
// respaldo en vez de dejar que den 404.
import assert from 'node:assert/strict'
import test from 'node:test'

const { respaldoDeRutaPendiente } = await import('@/lib/backend/rutas-pendientes')

const sin = new URLSearchParams()

test('el logo va al de siempre, al tamano pedido', () => {
  assert.deepEqual(respaldoDeRutaPendiente('/api/marca/logo', new URLSearchParams('tam=192'), 'v1'), {
    tipo: 'redirigir',
    destino: '/img/logo/circulo-192.png',
  })
  assert.deepEqual(respaldoDeRutaPendiente('/api/marca/logo', sin, 'v1'), {
    tipo: 'redirigir',
    destino: '/img/logo/circulo-512.png',
  })
})

test('la version es la del propio Frontend: nunca un aviso falso', () => {
  assert.deepEqual(respaldoDeRutaPendiente('/api/version', sin, 'abc123'), { tipo: 'json', cuerpo: { version: 'abc123' } })
})

test('las rutas del Backend se reenvian', () => {
  assert.equal(respaldoDeRutaPendiente('/api/users', sin, 'v1'), null)
  assert.equal(respaldoDeRutaPendiente('/api/auth/login', sin, 'v1'), null)
})
