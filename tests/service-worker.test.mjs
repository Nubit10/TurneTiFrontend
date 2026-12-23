// `public/sw.js` corrido de verdad, con una cache y una red de mentira (SPEC-55).
//
// El fallo que cubre: con `next dev` un archivo de `/_next/static` cambia de
// contenido sin cambiar de nombre. El service worker entregaba siempre su copia
// y la cartelera se rompia con "useNombreDelNegocio is not a function".
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const CODIGO = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const ORIGEN = 'http://localhost:3000'
const ARCHIVO = `${ORIGEN}/_next/static/chunks/a.js`
const EN_DESARROLLO = 'no-cache, must-revalidate'
const EN_PRODUCCION = 'public, max-age=31536000, immutable'

const respuesta = (cuerpo, cacheControl, status = 200) => new Response(cuerpo, { status, headers: { 'Cache-Control': cacheControl } })

function arrancar({ copias = {}, red, pagina = '/tv' }) {
  const guardadas = new Map(Object.entries(copias))
  const clave = (p) => (typeof p === 'string' ? new URL(p, ORIGEN).href : p.url)
  const cache = {
    match: async (p) => guardadas.get(clave(p))?.clone(),
    put: async (p, r) => void guardadas.set(clave(p), r),
    keys: async () => [...guardadas.keys()].map((url) => ({ url })),
    delete: async (p) => guardadas.delete(clave(p)),
  }
  const oyentes = {}
  const self = {
    location: new URL(ORIGEN),
    addEventListener: (tipo, fn) => (oyentes[tipo] = fn),
    clients: { get: async () => ({ url: ORIGEN + pagina }) },
  }
  const pedidos = []
  const fetch = async (p) => {
    pedidos.push(p.url)
    return red()
  }
  vm.runInNewContext(CODIGO, { self, caches: { open: async () => cache, keys: async () => [] }, fetch, URL, Promise, Boolean, Math })
  return {
    pedidos,
    guardadas,
    pedir: async (url, mode = 'no-cors') => {
      let salida
      oyentes.fetch({ request: { method: 'GET', url, mode }, clientId: 'c', respondWith: (r) => (salida = r) })
      return (await salida).text()
    },
  }
}

test('en desarrollo manda la red, aunque haya copia, y la copia vieja se reemplaza', async () => {
  const sw = arrancar({ copias: { [ARCHIVO]: respuesta('viejo', EN_DESARROLLO) }, red: () => respuesta('nuevo', EN_DESARROLLO) })
  assert.equal(await sw.pedir(ARCHIVO), 'nuevo')
  assert.equal(await sw.guardadas.get(ARCHIVO).text(), 'nuevo')
})

test('en produccion el archivo con huella sale de la copia, sin tocar la red', async () => {
  const sw = arrancar({ copias: { [ARCHIVO]: respuesta('con huella', EN_PRODUCCION) }, red: () => respuesta('otro', EN_PRODUCCION) })
  assert.equal(await sw.pedir(ARCHIVO), 'con huella')
  assert.deepEqual(sw.pedidos, [])
})

test('sin red o con el servidor caido, el televisor arranca con la copia', async () => {
  const copias = () => ({ [ARCHIVO]: respuesta('copia', EN_DESARROLLO) })
  const sinRed = arrancar({ copias: copias(), red: () => Promise.reject(new TypeError('sin red')) })
  assert.equal(await sinRed.pedir(ARCHIVO), 'copia')
  const caido = arrancar({ copias: copias(), red: () => respuesta('error', 'no-store', 502) })
  assert.equal(await caido.pedir(ARCHIVO), 'copia')
})

test('solo se guarda lo que pide la pagina del televisor', async () => {
  const tv = arrancar({ red: () => respuesta('x', EN_PRODUCCION) })
  await tv.pedir(ARCHIVO)
  assert.equal(tv.guardadas.has(ARCHIVO), true)
  const panel = arrancar({ red: () => respuesta('x', EN_PRODUCCION), pagina: '/admin/turnos' })
  await panel.pedir(ARCHIVO)
  assert.equal(panel.guardadas.has(ARCHIVO), false)
})

// SPEC-61: `/tv` tambien puede ser la cartelera liviana del Backend.
test('la cartelera completa se guarda para arrancar sin red; la liviana no la reemplaza', async () => {
  const TV = `${ORIGEN}/tv`
  let pagina = () => respuesta('completa', 'no-store')
  const sw = arrancar({ red: () => pagina() })
  assert.equal(await sw.pedir(TV, 'navigate'), 'completa')

  pagina = () => new Response('liviana', { headers: { 'X-Cartelera': 'liviana' } })
  assert.equal(await sw.pedir(`${TV}?version=liviana`, 'navigate'), 'liviana')

  pagina = () => Promise.reject(new TypeError('sin red'))
  assert.equal(await sw.pedir(TV, 'navigate'), 'completa')
})
