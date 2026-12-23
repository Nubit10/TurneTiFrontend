/** El nombre corto de un consultorio bajo el título de su servicio (SPEC-56). */
import test from 'node:test'
import assert from 'node:assert/strict'

const { nombreSinElServicio, nombresCortos } = await import('@/lib/usuarios/nombre-corto')

test('quita el servicio repetido al final, con o sin tildes y con cualquier guion', () => {
  assert.equal(nombreSinElServicio('CONS 01- CONSULTA EXTERNA', 'Consulta externa'), 'CONS 01')
  assert.equal(nombreSinElServicio('CONS 02 - CONSULTA EXTERNA', 'Consulta externa'), 'CONS 02')
  assert.equal(nombreSinElServicio('CONSULTORIO 02 - ODONTOLOGIA', 'Odontología'), 'CONSULTORIO 02')
  assert.equal(nombreSinElServicio('CONSULTORIO 03 ODONTOLOGIA', 'Odontología'), 'CONSULTORIO 03')
})

test('un nombre que no repite el servicio, o que sin él no dice nada, queda entero', () => {
  assert.equal(nombreSinElServicio('CONSULTORIO ECOGRAFIA', 'Consulta externa'), 'CONSULTORIO ECOGRAFIA')
  assert.equal(nombreSinElServicio('CONSULTORIO ECOGRAFIA', 'Ecografía'), 'CONSULTORIO ECOGRAFIA', 'sin número no se distingue')
  assert.equal(nombreSinElServicio('Odontología', 'Odontología'), 'Odontología')
  assert.equal(nombreSinElServicio('CONS 02 - ODONTOLOGIA PYM', 'Odontología'), 'CONS 02 - ODONTOLOGIA PYM')
  assert.equal(nombreSinElServicio('CONS 3 TELEMEDICINA', 'Medicina'), 'CONS 3 TELEMEDICINA', 'no corta una palabra')
  assert.equal(nombreSinElServicio('CONS 01', ''), 'CONS 01')
})

test('dos que quedarían iguales van con su nombre entero', () => {
  assert.deepEqual(nombresCortos(['CONS 01- ODONTOLOGIA', 'CONS 01 ODONTOLOGIA', 'CONS 02- ODONTOLOGIA'], 'Odontología'), [
    'CONS 01- ODONTOLOGIA',
    'CONS 01 ODONTOLOGIA',
    'CONS 02',
  ])
})
