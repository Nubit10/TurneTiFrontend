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
