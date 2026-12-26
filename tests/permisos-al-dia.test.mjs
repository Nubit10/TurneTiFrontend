// SPEC-02 T-02.5: el menu y las pantallas siguen los permisos de ahora, no los del ingreso.
import assert from 'node:assert/strict'
import test, { mock } from 'node:test'

process.env.TURNOS_API_URL = 'http://backend.test:3001'
process.env.NEXTAUTH_SECRET = 'secreto-de-prueba-suficientemente-largo'
mock.module('next/headers', { namedExports: { headers: async () => new Headers() } })
let sesion = null
mock.module('@/lib/auth', { namedExports: { auth: async () => sesion } })
const { sesionAlDia } = await import('@/lib/backend/sesion-al-dia')
const { puedeVerSeccion } = await import('@/lib/permissions/rutas')

const delIngreso = () => ({ user: { id: 'u1', usuario: 'ana', name: 'Ana', rol: 'ADMISIONISTA', area: null, secciones: null, negocio: 'Hospital' }, ingreso: 7 })
const cuenta = (datos) => new Response(JSON.stringify({ token: 't', expiresAt: Date.now() + 60_000, id: 'u1', username: 'ana', fullName: 'Ana', role: 'ADMISSIONS', ...datos }))

test('al quitarle la agenda deja de verla sin volver a entrar', async (t) => {
  sesion = delIngreso()
  t.mock.method(globalThis, 'fetch', async () => cuenta({ sections: ['admissions'] }))
  const { user, ingreso } = await sesionAlDia()
  assert.equal(puedeVerSeccion(user.rol, user.secciones, '/operador/agenda'), false)
  assert.equal(puedeVerSeccion(user.rol, user.secciones, '/operador/atencion'), true)
  assert.equal(user.negocio, 'Hospital')
  assert.equal(ingreso, 7)
})

test('al darsela aparece', async (t) => {
  sesion = { ...delIngreso(), user: { ...delIngreso().user, secciones: ['/operador/atencion'] } }
  t.mock.method(globalThis, 'fetch', async () => cuenta({ sections: ['admissions', 'agenda'] }))
  const { user } = await sesionAlDia()
  assert.equal(puedeVerSeccion(user.rol, user.secciones, '/operador/agenda'), true)
})

test('sin respuesta del Backend, o con la de otra cuenta, queda la sesion como estaba', async (t) => {
  sesion = delIngreso()
  const pedido = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('sin red') })
  assert.equal(await sesionAlDia(), sesion)
  pedido.mock.mockImplementation(async () => cuenta({ id: 'u2', sections: ['admissions'] }))
  assert.equal(await sesionAlDia(), sesion)
})

test('sin sesion no pregunta nada', async (t) => {
  sesion = null
  const pedido = t.mock.method(globalThis, 'fetch', async () => cuenta({}))
  assert.equal(await sesionAlDia(), null)
  assert.equal(pedido.mock.callCount(), 0)
})
