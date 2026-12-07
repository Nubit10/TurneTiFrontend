// DEMO DEL DIGITURNO (SPEC-08): cola ficticia en la pagina de inicio. Llamar
// pone al paciente en el televisor, el anterior baja a recientes, y el
// recorrido guiado llama a todos solo.
import assert from 'node:assert/strict'
import test from 'node:test'

const demo = await import('@/lib/demo-digiturno/demo')

test('empieza con 5 en espera, el primero seleccionado y el televisor vacio', () => {
  const e = demo.estadoInicial()
  assert.equal(demo.enEspera(e), 5)
  assert.equal(demo.pacienteSeleccionado(e).nombre, 'María José Pérez')
  assert.equal(e.actual, null)
})

test('llamar muestra nombre y consultorio en el televisor y lo marca llamado', () => {
  const e = demo.llamar(demo.estadoInicial(), '10:24')
  assert.deepEqual(e.actual, { pacienteId: 1, nombre: 'María José Pérez', consultorio: 2, hora: '10:24' })
  assert.equal(demo.pacienteSeleccionado(e).estado, 'llamado')
  assert.equal(e.llamados, 1)
  assert.equal(demo.fraseDelLlamado(e.actual), 'María José Pérez, consultorio número 2')
})

test('no vuelve a llamar a quien ya fue llamado', () => {
  const e = demo.llamar(demo.estadoInicial(), '10:24')
  assert.equal(demo.llamar(e, '10:25'), e)
})

test('el llamado anterior baja a recientes, con tope de tres', () => {
  let e = demo.estadoInicial()
  for (let i = 0; i < 5; i++) e = demo.pasoDelRecorrido(e, `10:0${i}`)
  assert.equal(e.actual.nombre, 'Sofía Herrera')
  assert.deepEqual(
    e.recientes.map((l) => l.nombre),
    ['Luis Miranda', 'Ana Torres', 'Carlos Ramírez'],
  )
  assert.equal(demo.enEspera(e), 0)
  assert.equal(demo.pasoDelRecorrido(e, '10:09'), e)
})

test('rellamar vuelve a poner al paciente en grande sin duplicarlo en recientes', () => {
  let e = demo.llamar(demo.estadoInicial(), '10:00')
  e = demo.llamar(demo.seleccionar(e, 2), '10:01')
  e = demo.seleccionar(e, 1)
  e = demo.rellamar(e, '10:02')
  assert.equal(e.actual.nombre, 'María José Pérez')
  assert.deepEqual(e.recientes.map((l) => l.nombre), ['Carlos Ramírez'])
  assert.equal(e.llamados, 3)
})

test('completar lo marca atendido y selecciona al siguiente en espera', () => {
  const e = demo.completar(demo.llamar(demo.estadoInicial(), '10:00'))
  assert.equal(e.pacientes[0].estado, 'atendido')
  assert.equal(demo.pacienteSeleccionado(e).nombre, 'Carlos Ramírez')
})

test('completar o rellamar a alguien en espera no cambia nada', () => {
  const e = demo.estadoInicial()
  assert.equal(demo.completar(e), e)
  assert.equal(demo.rellamar(e, '10:00'), e)
})
