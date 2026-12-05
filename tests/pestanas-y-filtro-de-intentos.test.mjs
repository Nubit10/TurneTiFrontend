// La navegacion por teclado de las pestanas (patron WAI-ARIA "tabs") y el
// filtro del historial de intentos de PIN: logica pura, sin React.
import assert from 'node:assert/strict'
import test from 'node:test'

const { indiceTrasTecla } = await import('@/lib/pestanas')
const { filtrarIntentos, LARGO_MAXIMO_BUSQUEDA } = await import('@/lib/seguridad/filtro-de-intentos')

test('las flechas mueven la seleccion y dan la vuelta en los extremos', () => {
  assert.equal(indiceTrasTecla('ArrowRight', 0, 3), 1)
  assert.equal(indiceTrasTecla('ArrowRight', 2, 3), 0)
  assert.equal(indiceTrasTecla('ArrowLeft', 1, 3), 0)
  assert.equal(indiceTrasTecla('ArrowLeft', 0, 3), 2)
})

test('Home y End van a la primera y la ultima; otra tecla no mueve nada', () => {
  assert.equal(indiceTrasTecla('Home', 2, 3), 0)
  assert.equal(indiceTrasTecla('End', 0, 3), 2)
  assert.equal(indiceTrasTecla('Enter', 1, 3), null)
  assert.equal(indiceTrasTecla('ArrowRight', 0, 0), null, 'sin pestanas no hay a donde ir')
})

const FILAS = [
  { puerta: 'medico', codigo: 'AB12CD', ip: '203.0.113.5' },
  { puerta: 'televisor', codigo: 'ZX98YU', ip: '198.51.100.7' },
  { puerta: 'medico', codigo: 'QW34ER', ip: null },
]

test('el filtro por puerta deja solo esa puerta; "todos" deja todas', () => {
  assert.equal(filtrarIntentos(FILAS, { puerta: 'todos', busqueda: '' }).length, 3)
  assert.deepEqual(
    filtrarIntentos(FILAS, { puerta: 'televisor', busqueda: '' }).map((fila) => fila.codigo),
    ['ZX98YU'],
  )
})

test('la busqueda encuentra por codigo (sin importar mayusculas) o por IP', () => {
  assert.deepEqual(filtrarIntentos(FILAS, { puerta: 'todos', busqueda: ' ab12 ' }).map((fila) => fila.codigo), ['AB12CD'])
  assert.deepEqual(filtrarIntentos(FILAS, { puerta: 'todos', busqueda: '198.51' }).map((fila) => fila.codigo), ['ZX98YU'])
  assert.deepEqual(filtrarIntentos(FILAS, { puerta: 'medico', busqueda: '198.51' }), [])
})

test('una busqueda demasiado larga se recorta al largo maximo', () => {
  const larga = 'AB12CD' + 'x'.repeat(LARGO_MAXIMO_BUSQUEDA)
  assert.deepEqual(filtrarIntentos(FILAS, { puerta: 'todos', busqueda: larga }), [])
  assert.ok(LARGO_MAXIMO_BUSQUEDA >= 39, 'cabe una IPv6 completa')
})
