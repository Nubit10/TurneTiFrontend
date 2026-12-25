// SPEC-69: el Backend sabe de donde viene cada ingreso, no solo que viene del Frontend.
import assert from 'node:assert/strict'
import test, { mock } from 'node:test'

process.env.TURNOS_API_URL = 'http://backend.test:3001'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'
let cabeceras = new Headers({ 'x-forwarded-for': '190.1.2.3' })
mock.module('next/headers', {
  namedExports: {
    headers: async () => {
      if (!cabeceras) throw new Error('fuera de una peticion')
      return cabeceras
    },
  },
})
const { pedirAlBackend } = await import('@/lib/backend/servidor')

test('el ingreso lleva la direccion de quien entra', async (t) => {
  const pedido = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 200 }))
  await pedirAlBackend('/api/auth/login', { method: 'POST', token: null, cuerpo: {} })
  assert.equal(pedido.mock.calls[0].arguments[1].headers.get('x-forwarded-for'), '190.1.2.3')
})

test('fuera de una peticion sigue funcionando, sin direccion', async (t) => {
  cabeceras = null
  const pedido = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 200 }))
  await pedirAlBackend('/api/auth/login', { method: 'POST', token: null, cuerpo: {} })
  assert.equal(pedido.mock.calls[0].arguments[1].headers.get('x-forwarded-for'), null)
})
