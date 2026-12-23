// Ajustes > Cartelera: una abreviatura por cada programa y especialidad (SPEC-59).
import assert from 'node:assert/strict'
import test from 'node:test'

const { conAbreviatura, filasDeAbreviaturas } = await import('@/lib/cartelera/abreviaturas-por-nombre')

const NOMBRES = { especialidadMedico: ['Pediatría', 'Medicina interna'], programa: ['Crónicos', 'Pediatría', ' '] }

test('una fila por nombre, en orden, y sin repetir el que es programa y especialidad', () => {
  assert.deepEqual(filasDeAbreviaturas(NOMBRES, [{ nombre: 'MEDICINA INTERNA', abreviatura: 'M. INT.' }]), [
    { nombre: 'Crónicos', datos: ['programa'], abreviatura: '', sinLaSuya: 'Crónicos' },
    { nombre: 'Medicina interna', datos: ['especialidadMedico'], abreviatura: 'M. INT.', sinLaSuya: 'Medicina interna' },
    { nombre: 'Pediatría', datos: ['especialidadMedico', 'programa'], abreviatura: '', sinLaSuya: 'Pediatría' },
  ])
})

test('solo salen los nombres del dato que se muestra', () => {
  assert.deepEqual(filasDeAbreviaturas({ programa: NOMBRES.programa }, []).map((f) => f.nombre), ['Crónicos', 'Pediatría'])
})

test('en blanco dice como se vera de verdad: tambien lo abrevia el nombre con que comienza', () => {
  const [fila] = filasDeAbreviaturas({ programa: ['Odontología PYM'] }, [{ nombre: 'Odontología', abreviatura: 'ODONT.' }])
  assert.equal(fila.abreviatura, '')
  assert.equal(fila.sinLaSuya, 'ODONT. PYM')
})

test('escribir agrega o cambia; en blanco, la quita', () => {
  const una = conAbreviatura([], 'Pediatría', 'PED.')
  assert.deepEqual(una, [{ nombre: 'Pediatría', abreviatura: 'PED.' }])
  assert.deepEqual(conAbreviatura(una, 'pediatria', 'PEDIAT.'), [{ nombre: 'Pediatría', abreviatura: 'PEDIAT.' }])
  assert.deepEqual(conAbreviatura(una, 'Pediatría', '  '), [])
})
