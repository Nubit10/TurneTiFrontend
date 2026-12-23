// El selector de hora del alta de cita.
//
// El `<input type="time">` nativo en Windows mostraba "--:-- -----" con
// columnas de 12 h (a. m./p. m.): el operador de admisiones no sabia si estaba
// agendando a las 7 de la mañana o de la noche. El selector propio trabaja
// siempre en 24 h y solo ofrece minutos dentro de la jornada del doctor.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  horaCompletaEscrita,
  normalizarHoraEscrita,
  horasDeLaJornada,
  minutosDeLaHora,
  estaEnLaJornada,
  moverMinutos,
  elegirHoraDelDia,
  estaOcupada,
  horaResaltada,
} = await import('@/lib/citas/selector-de-hora')

const MANANA = { desde: '07:00', hasta: '12:00' }

test('lo escrito a mano se normaliza a HH:MM en 24 horas', () => {
  assert.equal(normalizarHoraEscrita('1007'), '10:07')
  assert.equal(normalizarHoraEscrita('10:07'), '10:07')
  assert.equal(normalizarHoraEscrita('10.07'), '10:07')
  assert.equal(normalizarHoraEscrita('7:5'), '07:05')
  assert.equal(normalizarHoraEscrita('930'), '09:30')
  assert.equal(normalizarHoraEscrita(' 14:30 '), '14:30')
  assert.equal(normalizarHoraEscrita('9'), '09:00', 'solo la hora: en punto')
})

test('lo que no es una hora no se normaliza', () => {
  assert.equal(normalizarHoraEscrita(''), null)
  assert.equal(normalizarHoraEscrita('25:00'), null)
  assert.equal(normalizarHoraEscrita('10:60'), null)
  assert.equal(normalizarHoraEscrita('diez'), null)
  assert.equal(normalizarHoraEscrita('10:07 p. m.'), null, 'nunca se interpreta a. m./p. m.')
  assert.equal(normalizarHoraEscrita('12345'), null)
})

test('las horas de la jornada son las que tienen al menos un minuto dentro', () => {
  assert.deepEqual(horasDeLaJornada(MANANA), [7, 8, 9, 10, 11], 'el fin (12:00) queda fuera')
  assert.deepEqual(horasDeLaJornada({ desde: '13:30', hasta: '18:15' }), [13, 14, 15, 16, 17, 18])
})

test('una jornada mal configurada no ofrece horas', () => {
  assert.deepEqual(horasDeLaJornada({ desde: '', hasta: '' }), [])
  assert.deepEqual(horasDeLaJornada({ desde: '12:00', hasta: '07:00' }), [])
})

test('los minutos de una hora van cada 5 y solo dentro de la jornada', () => {
  assert.deepEqual(minutosDeLaHora(7, MANANA).slice(0, 3), ['07:00', '07:05', '07:10'])
  assert.equal(minutosDeLaHora(11, MANANA).at(-1), '11:55')
  assert.equal(minutosDeLaHora(11, MANANA).length, 12)
  assert.deepEqual(minutosDeLaHora(13, { desde: '13:30', hasta: '14:00' }), ['13:30', '13:35', '13:40', '13:45', '13:50', '13:55'])
  assert.deepEqual(minutosDeLaHora(12, MANANA), [], 'el fin de la jornada no se ofrece')
})

test('los minutos siguen la duracion de la consulta de Ajustes', () => {
  assert.deepEqual(minutosDeLaHora(7, MANANA, 12), ['07:00', '07:12', '07:24', '07:36', '07:48'])
  assert.deepEqual(minutosDeLaHora(7, MANANA, 15), ['07:00', '07:15', '07:30', '07:45'])
  assert.deepEqual(minutosDeLaHora(7, MANANA, 25), ['07:00', '07:25', '07:50'], 'un paso que no divide la hora no se sale de ella')
  assert.deepEqual(minutosDeLaHora(7, MANANA, 60), ['07:00'])
  assert.deepEqual(minutosDeLaHora(7, MANANA, 0), minutosDeLaHora(7, MANANA, 5), 'un paso roto cae al de partida')
  assert.deepEqual(minutosDeLaHora(7, MANANA, 90), ['07:00'], 'mas de una hora se recorta a la hora')
})

test('bordes de la jornada: inicio incluido, fin excluido', () => {
  assert.equal(estaEnLaJornada('06:59', MANANA), false)
  assert.equal(estaEnLaJornada('07:00', MANANA), true)
  assert.equal(estaEnLaJornada('11:59', MANANA), true)
  assert.equal(estaEnLaJornada('12:00', MANANA), false)
  assert.equal(estaEnLaJornada('', MANANA), false)
})

test('el ajuste fino de un minuto no se sale de la jornada', () => {
  assert.equal(moverMinutos('10:05', 1, MANANA), '10:06')
  assert.equal(moverMinutos('10:05', -1, MANANA), '10:04')
  assert.equal(moverMinutos('10:59', 1, MANANA), '11:00')
  assert.equal(moverMinutos('11:59', 1, MANANA), '11:59', '+1 al final se queda en el ultimo minuto')
  assert.equal(moverMinutos('07:00', -1, MANANA), '07:00', '-1 al inicio se queda en el primero')
})

test('el ajuste fino sin hora elegida arranca en el inicio de la jornada', () => {
  assert.equal(moverMinutos('', 1, MANANA), '07:00')
  assert.equal(moverMinutos('15:00', -1, MANANA), '11:59', 'una hora fuera de la jornada vuelve al borde')
})

test('al tocar otra hora se conservan los minutos si caben en la jornada', () => {
  assert.equal(elegirHoraDelDia(9, '10:07', MANANA), '09:07')
  assert.equal(elegirHoraDelDia(9, '', MANANA), '09:00')
  assert.equal(elegirHoraDelDia(13, '14:10', { desde: '13:30', hasta: '18:00' }), '13:30', 'si no caben, al minuto mas cercano de esa hora dentro de la jornada')
})

test('un minuto esta ocupado si el doctor ya tiene un paciente a esa hora', () => {
  const ocupadas = new Set(['10:05'])
  assert.equal(estaOcupada('10:05', ocupadas), true)
  assert.equal(estaOcupada('10:06', ocupadas), false)
})

test('la hora resaltada es la del valor, o la primera de la jornada si no hay valor', () => {
  assert.equal(horaResaltada('10:07', MANANA), 10)
  assert.equal(horaResaltada('', MANANA), 7)
  assert.equal(horaResaltada('15:00', MANANA), 7, 'una hora escrita fuera de la jornada no deja la rejilla vacia')
  assert.equal(horaResaltada('', { desde: '', hasta: '' }), null)
})

// --- Nueva cita para hoy: las horas que ya pasaron no se muestran ---
//
// En el alta desde la tarjeta las pasadas solo se atenuan; en "Nueva cita para
// hoy" el paciente esta delante, y las horas ya idas solo estorban. Escribirlas
// a mano sigue valiendo (paciente que llega tarde): esto solo recorta los botones.

const { horasQueQuedan, minutosQueQuedan } = await import('@/lib/citas/selector-de-hora')

const TARDE = { desde: '13:00', hasta: '19:00' }

test('a las 11:00 de la mañana solo queda la hora de las 11', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '11:00' }), [11])
})

test('a las 15:00 de la tarde quedan de las 3 a las 6', () => {
  assert.deepEqual(horasQueQuedan(TARDE, { desde: '15:00' }), [15, 16, 17, 18])
})

test('la hora en curso se conserva aunque ya vaya por la mitad', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '10:40' }), [10, 11])
})

test('antes de empezar la jornada, o sin hora actual, salen todas sus horas', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '06:30' }), [7, 8, 9, 10, 11])
  assert.deepEqual(horasQueQuedan(MANANA, {}), [7, 8, 9, 10, 11])
})

test('con la jornada ya terminada no queda ninguna hora', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '12:30' }), [])
})

test('de los minutos de la hora en curso solo quedan los que no han pasado', () => {
  const minutos = minutosDeLaHora(10, MANANA, 12)

  assert.deepEqual(minutosQueQuedan(minutos, '10:20'), ['10:24', '10:36', '10:48'])
  assert.deepEqual(minutosQueQuedan(minutos, '10:24'), ['10:24', '10:36', '10:48'], 'el minuto actual todavia se puede elegir')
  assert.deepEqual(minutosQueQuedan(minutos, undefined), minutos)
})

test('ocultando las pasadas, la hora resaltada cae en la primera que queda', () => {
  assert.equal(horaResaltada('', MANANA, { desde: '10:40' }), 10)
  assert.equal(horaResaltada('08:00', MANANA, { desde: '10:40' }), 10, 'una hora pasada escrita a mano no se resalta')
  assert.equal(horaResaltada('11:12', MANANA, { desde: '10:40' }), 11)
  assert.equal(horaResaltada('', MANANA, { desde: '12:30' }), null, 'la jornada ya termino')
})

// --- Horas que ya no conservan ningun minuto de la rejilla ---
//
// Con consultas de 12 minutos la ultima franja de las 10 es 10:48: a las 10:50
// la hora de las 10 ya no ofrece minuto alguno, y su boton ponia 10:00, hora pasada.

test('a las 10:50, con franjas de 12 min, la hora de las 10 ya no se ofrece', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '10:50', paso: 12 }), [11])
  assert.equal(horaResaltada('', MANANA, { desde: '10:50', paso: 12 }), 11)
})

test('a las 11:50, con franjas de 12 min, a la mañana no le queda ninguna hora', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '11:50', paso: 12 }), [])
  assert.equal(horaResaltada('', MANANA, { desde: '11:50', paso: 12 }), null)
})

test('con franjas de 5 min, a las 10:50 la hora de las 10 aun conserva minutos', () => {
  assert.deepEqual(horasQueQuedan(MANANA, { desde: '10:50', paso: 5 }), [10, 11])
})

test('la hora se entrega en cuanto esta completa, no a medio escribir', () => {
  assert.equal(horaCompletaEscrita('11:40'), '11:40')
  assert.equal(horaCompletaEscrita('9.05'), '09:05')
  assert.equal(horaCompletaEscrita('1140'), '11:40')
  for (const aMedias of ['', '1', '11', '11:', '11:4', '114', '25:00']) assert.equal(horaCompletaEscrita(aMedias), null, aMedias)
})
