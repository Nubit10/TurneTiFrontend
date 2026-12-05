// La eleccion de programas en la ficha del medico REEMPLAZA el conjunto entero.
// Si se ofreciera sin haber leido bien lo que el medico ya tiene, marcar una
// casilla borraria en silencio todos los demas. Por eso: sin una lectura buena
// del MISMO medico, ni se muestran las casillas ni se guarda nada.
import assert from 'node:assert/strict'
import test from 'node:test'

const { estadoDeLaLectura, hayQueLeerProgramas, programasAGuardar } = await import('@/lib/programas/eleccion')

const CE = 'srv-consulta-externa'
const programa = (id, nombre) => ({ id, nombre, servicioId: CE, activo: true, creadoEn: '2026-11-11T00:00:00.000Z' })
const OFRECIDOS = [programa('p-pym', 'PYM'), programa('p-cronicos', 'Cronicos')]

const lista = (profesionalId, antes, elegidos) => ({ profesionalId, estado: 'lista', antes, elegidos })
const fallida = (profesionalId) => ({ profesionalId, estado: 'fallida', antes: [], elegidos: [] })

test('sin lectura, o con la de otro medico, la ficha esta leyendo', () => {
  assert.equal(estadoDeLaLectura(null, 'dr-a'), 'leyendo')
  assert.equal(estadoDeLaLectura(lista('dr-b', [], []), 'dr-a'), 'leyendo')
  assert.equal(estadoDeLaLectura(fallida('dr-a'), 'dr-a'), 'fallida')
  assert.equal(estadoDeLaLectura(lista('dr-a', [], []), 'dr-a'), 'lista')
})

test('una lectura fallida nunca guarda, aunque se haya marcado algo', () => {
  const tras = { ...fallida('dr-a'), elegidos: ['p-pym'] }
  assert.equal(programasAGuardar(OFRECIDOS, tras, 'dr-a'), null)
})

test('la lectura de otro medico nunca guarda', () => {
  assert.equal(programasAGuardar(OFRECIDOS, lista('dr-b', [], ['p-pym']), 'dr-a'), null)
  assert.equal(programasAGuardar(OFRECIDOS, null, 'dr-a'), null)
})

test('con una lectura buena se guarda solo si la eleccion cambio', () => {
  assert.equal(programasAGuardar(OFRECIDOS, lista('dr-a', ['p-pym'], ['p-pym']), 'dr-a'), null)
  assert.deepEqual(programasAGuardar(OFRECIDOS, lista('dr-a', ['p-pym'], ['p-pym', 'p-cronicos']), 'dr-a'), [
    'p-pym',
    'p-cronicos',
  ])
})

test('se leen los programas cuando hay catalogo y aun no hay lectura de ese medico', () => {
  assert.equal(hayQueLeerProgramas({ hayCatalogo: true, profesionalId: 'dr-a', lectura: null }), true)
  assert.equal(hayQueLeerProgramas({ hayCatalogo: true, profesionalId: 'dr-a', lectura: lista('dr-b', [], []) }), true)
})

test('no se leen sin catalogo, sin medico abierto, o si ya hay resultado de ese medico', () => {
  assert.equal(hayQueLeerProgramas({ hayCatalogo: false, profesionalId: 'dr-a', lectura: null }), false)
  assert.equal(hayQueLeerProgramas({ hayCatalogo: true, profesionalId: null, lectura: null }), false)
  assert.equal(hayQueLeerProgramas({ hayCatalogo: true, profesionalId: 'dr-a', lectura: lista('dr-a', [], []) }), false)
  assert.equal(hayQueLeerProgramas({ hayCatalogo: true, profesionalId: 'dr-a', lectura: fallida('dr-a') }), false)
})
