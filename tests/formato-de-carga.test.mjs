// El archivo de citas de otro sistema: que es cada columna (SPEC-58).
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  formatoDesconocido,
  datoDeLaColumna,
  conDatoEnLaColumna,
  problemaDeLasColumnas,
  problemaDelNombreDelFormato,
  formatoParaElBackend,
  vistaPreviaDesdeBackend,
  formatosGuardadosDesdeBackend,
} = await import('@/lib/citas/formato-de-carga')

const CUERPO = {
  statusCode: 409,
  message: 'Este archivo tiene un formato nuevo. Indica qué es cada columna.',
  requiresConfirmation: 'unknown-format',
  columns: [
    { header: 'Día', samples: ['01/13/2027', '01/14/2027'] },
    { header: 'Médico tratante', samples: ['Luis Díaz'] },
  ],
  suggested: { columns: { date: 'Día', professional: 'Médico tratante', inventado: 'X' }, dateOrder: 'MDY', nameOrder: 'FIRST_NAME_FIRST' },
}

test('el 409 de formato nuevo trae las columnas y la propuesta', () => {
  const leido = formatoDesconocido(CUERPO)
  assert.deepEqual(leido.columnas[0], { titulo: 'Día', ejemplos: ['01/13/2027', '01/14/2027'] })
  assert.deepEqual(leido.propuesta, {
    columnas: { date: 'Día', professional: 'Médico tratante' },
    ordenDeLaFecha: 'MDY',
    ordenDelNombre: 'FIRST_NAME_FIRST',
  })
})

test('sin ser administrador llega solo el mensaje; otro 409 no es este', () => {
  const leido = formatoDesconocido({ requiresConfirmation: 'unknown-format', message: 'Pide al administrador que lo configure.' })
  assert.equal(leido.mensaje, 'Pide al administrador que lo configure.')
  assert.deepEqual(leido.columnas, [])
  assert.equal(leido.propuesta.ordenDeLaFecha, 'DMY')
  assert.equal(formatoDesconocido({ requiresConfirmation: 'past-day', message: 'x' }), null)
  assert.equal(formatoDesconocido(null), null)
})

test('un dato sale de una sola columna: al elegirlo en otra, se pasa', () => {
  const antes = { date: 'Día', professional: 'Médico' }
  const despues = conDatoEnLaColumna(antes, 'Doctor', 'professional')
  assert.deepEqual(despues, { date: 'Día', professional: 'Doctor' })
  assert.equal(datoDeLaColumna(despues, 'Médico'), null)
  assert.deepEqual(conDatoEnLaColumna(antes, 'Día', 'time'), { professional: 'Médico', time: 'Día' })
  assert.deepEqual(conDatoEnLaColumna(antes, 'Día', ''), { professional: 'Médico' })
})

test('dice que falta para leer el archivo', () => {
  assert.equal(problemaDeLasColumnas({}), 'Falta decir qué columna trae la fecha, el médico y el nombre del paciente.')
  const base = { date: 'F', professional: 'M' }
  assert.equal(problemaDeLasColumnas({ ...base, patientName: 'P' }), null)
  assert.equal(problemaDeLasColumnas({ ...base, patientFirstName: 'N', patientLastName: 'A' }), null)
  assert.match(problemaDeLasColumnas({ ...base, patientFirstName: 'N' }), /los apellidos/)
  assert.match(problemaDeLasColumnas({ ...base, patientName: 'P', patientLastName: 'A' }), /solo una/)
})

test('el nombre del formato: de 1 a 60 letras y sin los reservados', () => {
  assert.equal(problemaDelNombreDelFormato('Clínica Norte'), null)
  assert.ok(problemaDelNombreDelFormato('  '))
  assert.ok(problemaDelNombreDelFormato('x'.repeat(61)))
  assert.ok(problemaDelNombreDelFormato('salud plus'))
  assert.ok(problemaDelNombreDelFormato('KUBAPP'))
})

test('la vista previa va sin nombre; al guardar, con el', () => {
  const formato = { columnas: { date: 'Día' }, ordenDeLaFecha: 'MDY', ordenDelNombre: 'LAST_NAME_FIRST' }
  assert.deepEqual(formatoParaElBackend(formato), { columns: { date: 'Día' }, dateOrder: 'MDY', nameOrder: 'LAST_NAME_FIRST' })
  assert.equal(formatoParaElBackend({ ...formato, nombre: ' Clínica ' }).name, 'Clínica')
})

test('la vista previa se lee con citas sin documento y sus problemas', () => {
  const vista = vistaPreviaDesdeBackend({
    format: { name: 'Vista previa', source: 'saved' },
    valid: 41,
    rejected: 1,
    dates: ['2027-01-13'],
    rows: [{ row: 3, date: '2027-01-13', time: '14:30', patientName: 'Ana María Pérez', patientDocument: null, professional: 'Luis Díaz' }],
    errors: [{ row: 9, patient: 'Eva Ríos', reason: 'La hora no se entiende.' }],
  })
  assert.equal(vista.validas, 41)
  assert.deepEqual(vista.citas, [{ fila: 3, fecha: '2027-01-13', hora: '14:30', paciente: 'Ana María Pérez', documento: null, medico: 'Luis Díaz' }])
  assert.deepEqual(vista.problemas, [{ fila: 9, paciente: 'Eva Ríos', motivo: 'La hora no se entiende.' }])
  assert.equal(vistaPreviaDesdeBackend({}), null)
})

test('los formatos guardados se leen con sus columnas en orden', () => {
  const [formato] = formatosGuardadosDesdeBackend([
    { id: 'f1', name: 'Clínica', columns: { professional: 'Médico', date: 'Día' }, dateOrder: 'MDY', nameOrder: 'FIRST_NAME_FIRST', updatedAt: '2026-12-22T15:00:00Z' },
    { name: 'sin id' },
  ])
  assert.deepEqual(formato.columnas, [{ dato: 'Fecha de la cita', titulo: 'Día' }, { dato: 'Médico', titulo: 'Médico' }])
  assert.equal(formato.lectura, 'Mes / día / año · Nombres primero')
  assert.deepEqual(formatosGuardadosDesdeBackend({}), [])
})
