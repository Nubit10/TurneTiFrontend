// `TURNOS_API_URL` se acepta con o sin `/api` al final: el Swagger del Backend
// la da con `/api` y las rutas del contrato ya empiezan por `/api/...`.
import assert from 'node:assert/strict'
import test from 'node:test'

const { rutaEnElBackend, urlDelBackend } = await import('@/lib/backend/config')

function conUrl(valor, fn) {
  const antes = process.env.TURNOS_API_URL
  process.env.TURNOS_API_URL = valor
  try {
    fn()
  } finally {
    if (antes === undefined) delete process.env.TURNOS_API_URL
    else process.env.TURNOS_API_URL = antes
  }
}

test('con /api al final no se duplica /api en la ruta', () => {
  conUrl('https://backend.test/api', () => {
    assert.equal(rutaEnElBackend('/api/auth/login').href, 'https://backend.test/api/auth/login')
  })
})

test('con /api/ y espacios tambien se limpia', () => {
  conUrl('  https://backend.test/api/  ', () => assert.equal(urlDelBackend(), 'https://backend.test'))
})

test('sin /api queda igual', () => {
  conUrl('http://backend.test:3001/', () => assert.equal(urlDelBackend(), 'http://backend.test:3001'))
})

test('un /api que no es el final de la ruta no se toca', () => {
  conUrl('https://backend.test/api-v2', () => assert.equal(urlDelBackend(), 'https://backend.test/api-v2'))
})
