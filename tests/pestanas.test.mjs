// La navegacion por teclado de las pestanas (patron WAI-ARIA "tabs"): logica
// pura, sin React. El filtro de intentos se prueba en equipos-bloqueados.test.mjs.
import assert from 'node:assert/strict'
import test from 'node:test'

const { indiceTrasTecla } = await import('@/lib/pestanas')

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
