// Las cuentas de calendario que comparten Reportes, el historico, el Historial
// y el recalculo de jornadas: un solo sitio (`lib/turnos/tiempo.ts`).
import assert from 'node:assert/strict'
import test from 'node:test'

const { sumarDias, diasEntre, diaColombia, horaColombia, horaEn12, horaEnPuntoEn12, avisoFueraDeJornada } = await import('@/lib/turnos/tiempo')

// En Colombia la hora se dice "2:00 p. m.", no "14:00": asi se le muestra al
// que agenda. Por dentro (servidor, comparaciones) sigue siendo "HH:MM".
test('horaEn12 dice la hora como se dice en Colombia', () => {
  assert.equal(horaEn12('00:00'), '12:00 a. m.')
  assert.equal(horaEn12('07:05'), '7:05 a. m.')
  assert.equal(horaEn12('12:00'), '12:00 p. m.')
  assert.equal(horaEn12('13:00'), '1:00 p. m.')
  assert.equal(horaEn12('23:59'), '11:59 p. m.')
})

test('la hora en punto del reloj, para los botones de hora, tambien en 12 horas', () => {
  assert.equal(horaEnPuntoEn12(0), '12 a. m.')
  assert.equal(horaEnPuntoEn12(7), '7 a. m.')
  assert.equal(horaEnPuntoEn12(12), '12 p. m.')
  assert.equal(horaEnPuntoEn12(16), '4 p. m.')
})

test('horaEn12 devuelve tal cual lo que no es una hora', () => {
  assert.equal(horaEn12(''), '')
  assert.equal(horaEn12('25:00'), '25:00')
  assert.equal(horaEn12('abc'), 'abc')
})

test('el aviso de fuera de jornada habla en 12 horas', () => {
  const rangos = { jornadaMananaInicio: '07:00', jornadaMananaFin: '12:00', jornadaTardeInicio: '13:00', jornadaTardeFin: '17:00' }
  assert.equal(
    avisoFueraDeJornada('12:30', rangos),
    'Las 12:30 p. m. están fuera de la jornada. Se agenda de 7:00 a. m. a 12:00 p. m. y de 1:00 p. m. a 5:00 p. m.',
  )
})

test('sumarDias cruza meses y años sin depender de la zona del equipo', () => {
  assert.equal(sumarDias('2026-11-01', -1), '2026-10-31')
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01')
  assert.equal(sumarDias('2026-03-01', -1), '2026-02-28')
})

test('diasEntre lista los dias del periodo, ambos incluidos', () => {
  assert.deepEqual(diasEntre('2026-10-30', '2026-11-02'), ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'])
  assert.deepEqual(diasEntre('2026-11-02', '2026-11-02'), ['2026-11-02'])
})

test('dia y hora de Colombia: mismos resultados, y rapidos para miles de citas', () => {
  assert.equal(diaColombia('2026-11-03T02:00:00.000Z'), '2026-11-02')
  assert.equal(horaColombia('2026-11-02T13:05:00.000Z'), '08:05')
  const inicio = performance.now()
  for (let i = 0; i < 30_000; i += 1) {
    diaColombia(new Date(1_790_000_000_000 + i * 60_000))
    horaColombia(new Date(1_790_000_000_000 + i * 60_000))
  }
  const ms = performance.now() - inicio
  assert.ok(ms < 500, `30.000 citas tardaron ${Math.round(ms)} ms`)
})
