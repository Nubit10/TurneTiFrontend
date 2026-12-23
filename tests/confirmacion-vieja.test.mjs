// Confirmar "llamar antes de su hora" sin decir para que paciente.
//
// Las pantallas nuevas mandan `confirmadoParaTurnoId`; las viejas (abiertas
// antes de la actualizacion) solo `confirmadoAntesDeHora`. Decision del
// hospital (nov. 2026): sin plazo de gracia. Una confirmacion sin id nunca
// vale y, si hacia falta confirmar, responde 409 y pide recargar la pantalla.
import assert from 'node:assert/strict'
import test from 'node:test'

const modulo = await import('@/lib/turnos/llamado-de-la-fila')
const { confirmoPara, exigirPantallaAlDia } = modulo

test('ya no hay fecha de corte para las pantallas viejas', () => {
  assert.equal('CORTE_CONFIRMACION_SIN_ID' in modulo, false)
})

test('con el id, vale solo para ese paciente', () => {
  assert.equal(confirmoPara({ confirmadoAntesDeHora: true, confirmadoParaTurnoId: 't1' }, 't1'), true)
  assert.equal(confirmoPara({ confirmadoAntesDeHora: true, confirmadoParaTurnoId: 't2' }, 't1'), false)
})

test('sin el id, la confirmacion no vale nunca', () => {
  assert.equal(confirmoPara({ confirmadoAntesDeHora: true }, 't1'), false)
})

test('sin el id responde de inmediato 409 y pide recargar', () => {
  assert.throws(
    () => exigirPantallaAlDia({ confirmadoAntesDeHora: true }),
    (error) => error.status === 409 && error.message === 'Tu pantalla es de una versión anterior del sistema. Recarga la página y vuelve a llamar.',
  )
})

test('con el id, o sin confirmar, no pide recargar', () => {
  assert.doesNotThrow(() => exigirPantallaAlDia({ confirmadoAntesDeHora: true, confirmadoParaTurnoId: 't1' }))
  assert.doesNotThrow(() => exigirPantallaAlDia({}))
})

test('sin confirmar, no hay confirmacion', () => {
  assert.equal(confirmoPara({}, 't1'), false)
})
