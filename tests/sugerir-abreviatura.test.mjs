// "Sugerir para todos" en Ajustes > Abreviaturas, y la misma lista aplicada a
// las columnas Programa y Especialidad del TV (pedido 2026-11-17).
import assert from 'node:assert/strict'
import test from 'node:test'

const { sugerirAbreviatura, conSugeridas } = await import('@/lib/turnos/sugerir-abreviatura')
const { textoDeCelda, MAXIMO_ABREVIATURA } = await import('@/lib/turnos/columnas-cartelera')

test('una regla para todos', () => {
  assert.equal(sugerirAbreviatura('Consulta externa'), 'C. EXT.')
  assert.equal(sugerirAbreviatura('Ruta materna'), 'R. MAT.')
  assert.equal(sugerirAbreviatura('Pediatría'), 'PEDIAT.')
  assert.equal(sugerirAbreviatura('PYM'), 'PYM')
  assert.equal(sugerirAbreviatura('Salud oral'), 'S. ORAL')
  assert.equal(sugerirAbreviatura('Crónicos'), 'CRONIC.')
  // Los conectores no cuentan.
  assert.equal(sugerirAbreviatura('Control de crecimiento y desarrollo'), 'C. CRE. DES.')
})

test('nunca pasa del largo permitido', () => {
  const larga = sugerirAbreviatura('Programa ampliado de inmunizaciones infantiles regionales especiales')
  assert.ok(larga.length <= MAXIMO_ABREVIATURA, larga)
  assert.equal(sugerirAbreviatura('   '), '')
})

test('agrega solo las que faltan y no toca las que ya existen', () => {
  const actuales = [{ nombre: 'Consulta externa', abreviatura: 'CONS. EXT.' }]
  const resultado = conSugeridas(actuales, ['CONSULTA EXTERNA', 'Ruta materna', 'ruta  materna', 'PYM'], 80)
  assert.deepEqual(resultado, [
    { nombre: 'Consulta externa', abreviatura: 'CONS. EXT.' },
    { nombre: 'Ruta materna', abreviatura: 'R. MAT.' },
    { nombre: 'PYM', abreviatura: 'PYM' },
  ])
})

test('respeta el maximo de la lista', () => {
  assert.equal(conSugeridas([], ['Uno largo', 'Dos largo', 'Tres largo'], 2).length, 2)
})

test('el TV abrevia tambien el programa y la especialidad', () => {
  const abreviaturas = [
    { nombre: 'Ruta materna', abreviatura: 'R. MAT.' },
    { nombre: 'Pediatria', abreviatura: 'PEDIAT.' },
  ]
  const casilla = { moduloNombre: 'CONS 01', programa: 'Ruta Materna', especialidad: 'Pediatría' }
  assert.equal(textoDeCelda('programa', casilla, abreviaturas), 'R. MAT.')
  assert.equal(textoDeCelda('especialidadMedico', casilla, abreviaturas), 'PEDIAT.')
  // Sin abreviatura, el nombre tal cual; sin programa, en blanco como antes.
  assert.equal(textoDeCelda('programa', { ...casilla, programa: 'Cronicos' }, abreviaturas), 'Cronicos')
  assert.equal(textoDeCelda('programa', { ...casilla, programa: null }, abreviaturas), '')
})
