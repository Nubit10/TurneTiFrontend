// Ajustes > Cartelera: que datos lleva la tarjeta de cada turno (SPEC-59).
import assert from 'node:assert/strict'
import test from 'node:test'

const { MAXIMO_DE_DATOS, conDatos, datosElegidos, problemaDeLosDatos, resumenDeLosDatos, datosPorAbreviar } = await import('@/lib/cartelera/datos-de-la-tarjeta')

const columna = (campo, activa, titulo = campo) => ({ campo, titulo, activa })
const COLUMNAS = [
  columna('consultorio', true, 'N.º'),
  columna('paciente', true, 'Paciente'),
  columna('medico', true, 'Doctor'),
  columna('horaLlamado', false, 'Hora'),
  columna('documento', false, 'Documento'),
]

test('solo cuentan los datos que se eligen: el lugar y el nombre van siempre', () => {
  assert.deepEqual(datosElegidos(COLUMNAS), ['medico'])
  assert.equal(resumenDeLosDatos(COLUMNAS), 'Médico')
  assert.equal(resumenDeLosDatos(COLUMNAS.slice(0, 2)), 'Datos básicos')
})

test('cambiar los datos deja encendidos el lugar y el nombre, aunque estuvieran apagados', () => {
  const apagadas = COLUMNAS.map((c) => (c.campo === 'paciente' ? { ...c, activa: false } : c))
  const nuevas = conDatos(apagadas, ['horaLlamado', 'medico'])
  assert.deepEqual(nuevas.filter((c) => c.activa).map((c) => c.campo), ['paciente', 'consultorio', 'horaLlamado', 'medico'])
  assert.deepEqual(datosElegidos(nuevas), ['horaLlamado', 'medico'])
})

test('conserva los titulos guardados y no pierde las columnas apagadas', () => {
  const nuevas = conDatos(COLUMNAS, [])
  assert.equal(nuevas.find((c) => c.campo === 'medico').titulo, 'Doctor')
  assert.equal(nuevas.find((c) => c.campo === 'medico').activa, false)
  assert.equal(nuevas.length, COLUMNAS.length)
})

test('un dato sin columna guardada se agrega con un titulo: el Backend no acepta titulos vacios', () => {
  const especialidad = conDatos(COLUMNAS, ['especialidadMedico']).find((c) => c.campo === 'especialidadMedico')
  assert.equal(especialidad.activa, true)
  assert.notEqual(especialidad.titulo.trim(), '')
})

test('con el maximo se puede guardar; con uno mas, no', () => {
  const todos = ['medico', 'horaLlamado', 'especialidadMedico', 'programa']
  assert.equal(problemaDeLosDatos(conDatos(COLUMNAS, todos.slice(0, MAXIMO_DE_DATOS))), null)
  assert.match(problemaDeLosDatos(conDatos(COLUMNAS, todos)), /hasta 3 datos/)
})

test('solo se abrevia lo que se ve: el programa y la especialidad, si estan elegidos', () => {
  assert.deepEqual(datosPorAbreviar(COLUMNAS), [])
  assert.deepEqual(datosPorAbreviar(conDatos(COLUMNAS, ['medico', 'programa'])), ['programa'])
  assert.deepEqual(datosPorAbreviar(conDatos(COLUMNAS, ['programa', 'especialidadMedico'])), ['especialidadMedico', 'programa'])
})
