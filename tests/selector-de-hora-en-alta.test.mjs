// Lo que el selector de hora del alta de cita necesita saber del dia: en que
// jornada se elige, que minutos tiene tomados el doctor y que franjas libres
// se sugieren como atajo.
import assert from 'node:assert/strict'
import test from 'node:test'

const { opcionesDelSelectorDeHora } = await import('@/lib/citas/cita-a-mano')

const cita = (profesionalId, hora, estado = 'PROGRAMADA') => ({ profesionalId, hora, estado })

const MANANA = {
  jornada: 'MANANA',
  desde: '07:00',
  hasta: '12:00',
  filas: [
    { hora: '07:00', agendable: true },
    { hora: '07:09', agendable: false },
    { hora: '07:12', agendable: true },
    { hora: '07:24', agendable: true },
  ],
  citas: {
    'pro-1|07:00': [cita('pro-1', '07:00')],
    'pro-2|07:09': [cita('pro-2', '07:09')],
    'pro-1|07:24': [cita('pro-1', '07:24', 'CANCELADA')],
  },
}
const TARDE = {
  jornada: 'TARDE',
  desde: '14:00',
  hasta: '18:00',
  filas: [{ hora: '14:00', agendable: true }],
  citas: { 'pro-1|14:00': [cita('pro-1', '14:00')] },
}
const BLOQUES = [MANANA, TARDE]

const opciones = (cambios = {}) =>
  opcionesDelSelectorDeHora({ bloques: BLOQUES, profesionalId: 'pro-1', hora: '07:12', jornada: 'MANANA', horaDeCorte: null, ...cambios })

test('se elige dentro de la jornada de la tarjeta que se toco', () => {
  assert.deepEqual(opciones().jornada, { desde: '07:00', hasta: '12:00' })
})

test('si la hora escrita cae en la otra jornada, el selector se pasa a esa', () => {
  assert.deepEqual(opciones({ hora: '15:30' }).jornada, { desde: '14:00', hasta: '18:00' })
})

test('sin hora elegida se queda en la jornada de la tarjeta', () => {
  assert.deepEqual(opciones({ hora: '' }).jornada, { desde: '07:00', hasta: '12:00' })
})

test('los minutos ocupados son los del doctor en todo el dia, sin las canceladas', () => {
  const { ocupadas } = opciones()
  assert.equal(ocupadas.has('07:00'), true)
  assert.equal(ocupadas.has('14:00'), true, 'tambien los de la otra jornada')
  assert.equal(ocupadas.has('07:09'), false, 'la cita de otro doctor no le quita el minuto')
  assert.equal(ocupadas.has('07:24'), false, 'una cancelada libera el minuto')
})

test('se sugieren las franjas configuradas libres para ese doctor', () => {
  assert.deepEqual(opciones().sugeridas, ['07:12', '07:24'])
})

test('hoy no se sugieren las franjas que ya pasaron', () => {
  assert.deepEqual(opciones({ horaDeCorte: '07:20' }).sugeridas, ['07:24'])
})

test('sin jornada configurada no hay rango ni sugeridas', () => {
  const vacio = opcionesDelSelectorDeHora({ bloques: [], profesionalId: 'pro-1', hora: '', jornada: 'MANANA', horaDeCorte: null })
  assert.equal(vacio.jornada, null)
  assert.deepEqual(vacio.sugeridas, [])
})
