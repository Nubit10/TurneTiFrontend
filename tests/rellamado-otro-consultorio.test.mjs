// "Volver a llamar" desde OTRO consultorio: lo que se guarda del llamado que
// el rellamado pisa (consultorio, funcionario y hora). Lo leia "Retroceder",
// quitado en nov. 2026; el rellamado lo sigue guardando como rastro.
import assert from 'node:assert/strict'
import test from 'node:test'

const { llamadoAnteriorDe } = await import('@/lib/turnos/reglas-recuperacion')

const DIA = '2026-10-26'
const a = (hora) => new Date(`${DIA}T${hora}:00-05:00`).toISOString()

test('el llamado anterior es el consultorio, el funcionario y la hora del ultimo llamado', () => {
  const turno = { moduloId: 'm2', funcionarioId: 'f1', horaLlamado: a('07:00') }
  assert.deepEqual(llamadoAnteriorDe(turno), { moduloId: 'm2', funcionarioId: 'f1', horaLlamado: a('07:00') })
})
