// La lista del selector con buscador: como se arma y como se filtra al escribir.
import assert from 'node:assert/strict'
import test from 'node:test'

const { opcionesDelSelector, opcionesQueCoinciden } = await import('@/lib/opciones-con-buscador')

const medicos = [
  { id: 'p-zoe', nombre: 'Zoe Martinez', activo: true },
  { id: 'p-angel', nombre: 'Ángel Pérez', activo: true },
  { id: 'p-beto', nombre: 'beto Diaz', activo: false },
  { id: 'p-ana', nombre: 'Ana Ruiz' },
]

test('ordena por nombre en espanol, sin importar tildes ni mayusculas', () => {
  const textos = opcionesDelSelector(medicos).map((o) => o.texto)
  assert.deepEqual(textos, ['Ana Ruiz', 'Ángel Pérez', 'beto Diaz (inactivo)', 'Zoe Martinez'])
})

test('marca solo a los inactivos; sin el dato se toma como activo', () => {
  const porValor = Object.fromEntries(opcionesDelSelector(medicos).map((o) => [o.valor, o.texto]))
  assert.equal(porValor['p-beto'], 'beto Diaz (inactivo)')
  assert.equal(porValor['p-ana'], 'Ana Ruiz')
})

test('al escribir filtra comparando sin tildes ni mayusculas', () => {
  const opciones = opcionesDelSelector(medicos)
  assert.deepEqual(opcionesQueCoinciden(opciones, 'angel').map((o) => o.valor), ['p-angel'])
  assert.deepEqual(opcionesQueCoinciden(opciones, 'PÉREZ').map((o) => o.valor), ['p-angel'])
  assert.deepEqual(opcionesQueCoinciden(opciones, 'diaz').map((o) => o.valor), ['p-beto'])
})

test('busca en cualquier parte del nombre e ignora espacios de sobra', () => {
  const opciones = opcionesDelSelector(medicos)
  assert.deepEqual(opcionesQueCoinciden(opciones, '  ruiz ').map((o) => o.valor), ['p-ana'])
})

test('sin texto devuelve la lista completa, en el mismo orden', () => {
  const opciones = opcionesDelSelector(medicos)
  assert.deepEqual(opcionesQueCoinciden(opciones, ''), opciones)
  assert.deepEqual(opcionesQueCoinciden(opciones, '   '), opciones)
})

test('nadie coincide: lista vacia, sin fallar', () => {
  assert.deepEqual(opcionesQueCoinciden(opcionesDelSelector(medicos), 'xyz'), [])
  assert.deepEqual(opcionesQueCoinciden([], 'ana'), [])
})

test('no busca en el rotulo "(inactivo)": escribir "inactivo" no trae a nadie', () => {
  assert.deepEqual(opcionesQueCoinciden(opcionesDelSelector(medicos), 'inactivo'), [])
})
