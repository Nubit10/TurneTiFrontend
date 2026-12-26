// SPEC-74: los pisos, siempre elegidos de una lista.
import assert from 'node:assert/strict'
import test from 'node:test'

const { MAXIMO_PISO, agruparPorPiso, pisoDesdeElBackend, pisoSiguiente, pisoYSala, pisosEnUso, pisosParaElegir } = await import('@/lib/pantallas/pisos')

test('la lista empieza en 1, 2 y 3; al usar o elegir el ultimo salen los tres siguientes', () => {
  assert.deepEqual(pisosParaElegir([]), [1, 2, 3])
  assert.deepEqual(pisosParaElegir([1, 2]), [1, 2, 3])
  assert.deepEqual(pisosParaElegir([1, 3]), [1, 2, 3, 4, 5, 6])
  assert.deepEqual(pisosParaElegir([1], 3), [1, 2, 3, 4, 5, 6], 'con solo elegirlo')
  assert.equal(pisosParaElegir([10]).at(-1), 12, 'uno alto que ya existe tambien esta')
  assert.equal(pisosParaElegir([MAXIMO_PISO]).at(-1), MAXIMO_PISO)
})

test('el piso del Backend: un entero de 1 a 99', () => {
  assert.equal(pisoDesdeElBackend(4), 4)
  for (const malo of ['Piso 1', '1', 0, 1.5, 100, null, undefined]) assert.equal(pisoDesdeElBackend(malo), null)
})

test('pisos en uso, el que se propone y como se dice', () => {
  assert.deepEqual(pisosEnUso([{ piso: 4 }, { piso: 1 }], [{ piso: 1 }, { piso: 10 }]), [1, 4, 10])
  assert.equal(pisoSiguiente([]), 1)
  assert.equal(pisoSiguiente([1, 2, 4]), 3)
  assert.equal(pisoYSala(2, 'Laboratorio'), 'Piso 2, Laboratorio')
  assert.equal(pisoYSala(null, 'Laboratorio'), 'Laboratorio')
  assert.equal(pisoYSala(null, null), null)
})

test('por piso, de abajo hacia arriba; sin piso, al final', () => {
  const lista = [{ id: 'a', piso: 2 }, { id: 'b', piso: null }, { id: 'c', piso: 1 }, { id: 'd', piso: 2 }]
  assert.deepEqual(agruparPorPiso(lista).map((g) => [g.piso, g.elementos.map((x) => x.id)]), [[1, ['c']], [2, ['a', 'd']], [null, ['b']]])
})
