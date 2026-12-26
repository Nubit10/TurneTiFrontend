// SPEC-73: una sola lista por televisor, con consultorios y ventanillas.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  cambiarLugares,
  consultoriosDelCatalogo,
  cuerpoDeLoQueMuestra,
  loQueMuestraEnPalabras,
  lugaresSinTelevisor,
  nombreDelTelevisor,
  nombresDeLosLugares,
  televisoresDeEntrada,
  televisoresParaElegir,
  televisoresQueMuestran,
  ventanillasDeLasSalas,
} = await import('@/lib/pantallas/que-muestra')

const SALAS = [
  {
    id: 'r1',
    nombre: 'Consulta externa',
    puestos: [
      { id: 'p2', nombre: 'Ventanilla 2', numero: 2, activo: false },
      { id: 'p1', nombre: 'Ventanilla 1', numero: 1, activo: true },
    ],
    televisores: [
      { id: 't1', nombre: 'Televisor 1', publicidad: false, lugarIds: ['c1', 'p1'] },
      { id: 't2', nombre: 'Anuncios', publicidad: true, lugarIds: ['c3'] },
    ],
  },
  { id: 'r2', nombre: 'Laboratorio', puestos: [], televisores: [{ id: 't3', nombre: 'Televisor 1', publicidad: false, lugarIds: ['c1'] }] },
]
const SERVICIOS = [
  { id: 's1', nombre: 'Consulta externa' },
  { id: 's9', nombre: 'Admisiones', esAdmisiones: true },
]
const CONSULTORIOS = [
  { id: 'c3', nombre: 'CONS 03 - OBSTETRICIA', numero: null, servicioId: null, activo: true },
  { id: 'c1', nombre: 'Consultorio 1', numero: 1, servicioId: 's1', activo: true },
  { id: 'c2', nombre: 'Consultorio 2', numero: 2, servicioId: 's1', activo: false },
  { id: 'p1', nombre: 'Ventanilla 1', numero: 1, servicioId: 's9', activo: true, esVentanilla: true },
  { id: 'p8', nombre: 'Ventanilla 8', numero: 8, servicioId: 's9', activo: true },
]
const LUGARES = [...consultoriosDelCatalogo(CONSULTORIOS, SERVICIOS), ...ventanillasDeLasSalas(SALAS)]

test('la lista: consultorios sin las ventanillas del catalogo, y las ventanillas con su sala', () => {
  assert.deepEqual(LUGARES.map((l) => l.id), ['c1', 'c2', 'c3', 'p1', 'p2'])
  assert.equal(LUGARES[2].numero, 3, 'el numero que trae el nombre tambien ordena')
  assert.deepEqual(LUGARES[0], { id: 'c1', nombre: 'Consultorio 1', numero: 1, esVentanilla: false, servicio: 'Consulta externa', sala: null, activo: true })
  assert.deepEqual(LUGARES[3], { id: 'p1', nombre: 'Ventanilla 1', numero: 1, esVentanilla: true, servicio: null, sala: 'Consulta externa', activo: true })
})

test('lo que muestra, en palabras', () => {
  assert.equal(loQueMuestraEnPalabras(['c1', 'c2', 'p1'], LUGARES), '2 consultorios y 1 ventanilla')
  assert.equal(loQueMuestraEnPalabras(['c1'], LUGARES), '1 consultorio')
  assert.equal(loQueMuestraEnPalabras(['p1', 'p2'], LUGARES), '2 ventanillas')
  assert.equal(loQueMuestraEnPalabras([], LUGARES), 'Ningún consultorio ni ventanilla')
  assert.equal(loQueMuestraEnPalabras(['c1', 'p1'], ventanillasDeLasSalas(SALAS)), '1 consultorio y 1 ventanilla', 'sin el catalogo cargado')
})

test('los nombres completos, sin repetir la palabra', () => {
  assert.deepEqual(nombresDeLosLugares(LUGARES), ['Consultorios 1 y 2', 'CONS 03 - OBSTETRICIA', 'Ventanillas 1 y 2'])
  assert.deepEqual(nombresDeLosLugares([{ nombre: 'Consultorio 1' }, { nombre: 'Consultorio 2' }, { nombre: 'Consultorio 3' }]), ['Consultorios 1, 2 y 3'])
  assert.deepEqual(nombresDeLosLugares([{ nombre: 'Ventanilla 4' }]), ['Ventanilla 4'])
  assert.deepEqual(nombresDeLosLugares([]), [])
})

test('en que televisor sale cada uno; los de publicidad no cuentan', () => {
  assert.deepEqual(televisoresQueMuestran(['c1'], SALAS).map((t) => t.id), ['t1', 't3'])
  assert.deepEqual(televisoresQueMuestran(['c3'], SALAS), [])
  assert.deepEqual(lugaresSinTelevisor(LUGARES, SALAS).map((l) => l.id), ['c3'], 'los desactivados no llaman')
  const todos = televisoresParaElegir(SALAS)
  assert.deepEqual(todos.map((t) => t.id), ['t1', 't3'])
  assert.equal(nombreDelTelevisor(todos[1], todos), 'Televisor 1 (Laboratorio)', 'dos se llaman igual')
  assert.equal(nombreDelTelevisor(todos[1], [todos[1]]), 'Televisor 1')
})

test('al crear: con un solo televisor viene marcado; con varios, ninguno', () => {
  const todos = televisoresParaElegir(SALAS)
  assert.deepEqual(televisoresDeEntrada(todos), [])
  assert.deepEqual(televisoresDeEntrada([todos[0]]), ['t1'])
  assert.deepEqual(televisoresDeEntrada([]), [])
})

test('marcar y quitar conserva lo que no esta a la vista', () => {
  assert.deepEqual(cambiarLugares(['x', 'c2'], ['c1'], true, LUGARES), ['c1', 'c2', 'x'])
  assert.deepEqual(cambiarLugares(['x', 'c1', 'c2'], ['c1', 'c2'], false, LUGARES), ['x'])
  assert.deepEqual(cuerpoDeLoQueMuestra(['c1', 'c1', 'p1']), { officeIds: ['c1', 'p1'] })
  assert.deepEqual(cuerpoDeLoQueMuestra([]), { officeIds: [] }, 'vacia se puede guardar')
})
