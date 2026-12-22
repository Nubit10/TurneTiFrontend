// Vista del medico (SPEC-45): textos legibles, pestañas, busqueda y quien sigue.
import assert from 'node:assert/strict'
import test from 'node:test'

const { horaLegible, nombreLegible, documentoLegible, iniciales, filtrarPorTexto, pestanasDelMedico, quienSigue, tiempoEsperando, vecesLlamado } =
  await import('@/lib/consultorio/vista-del-medico')

const ticket = (extra = {}) => ({
  id: 't1', code: 'C-007', status: 'WAITING', patientName: 'JUAN PÉREZ', appointmentId: 'a1', appointmentTime: '07:10',
  arrivedAt: null, late: false, timesCalled: 0, firstCalledAt: null, calledAt: null, servedAt: null, closedAt: null,
  autoClosed: false, closedByEndOfDay: false, officeId: 'o1', ...extra,
})
const fila = (extra = {}) => ({
  appointmentId: 'a1', patientName: 'JUAN PÉREZ', document: '1067839204', appointmentTime: '07:10', group: 'WAITING',
  ticket: ticket(), queuePosition: 1, recoverable: false, recallEndedAt: null, ...extra,
})

test('horaLegible: hora corta y fecha ISO en hora de Colombia', () => {
  assert.equal(horaLegible('10:00'), '10:00 a. m.')
  assert.equal(horaLegible('7:05'), '7:05 a. m.')
  assert.equal(horaLegible('12:30'), '12:30 p. m.')
  assert.equal(horaLegible('00:15'), '12:15 a. m.')
  assert.equal(horaLegible('2026-12-09T14:27:00.000Z'), '9:27 a. m.')
  assert.equal(horaLegible(null), null)
  assert.equal(horaLegible('nada'), null)
})

test('nombreLegible: mayusculas a nombre propio, lo demas igual', () => {
  assert.equal(nombreLegible('MARÍA JOSÉ DE LA PÉREZ'), 'María José de la Pérez')
  assert.equal(nombreLegible('Ana  Gómez'), 'Ana Gómez')
})

test('documentoLegible: puntos de mil y tipo', () => {
  assert.equal(documentoLegible('1067839204'), '1.067.839.204')
  assert.equal(documentoLegible('cc 1067839204'), 'CC 1.067.839.204')
  assert.equal(documentoLegible('PA-123'), 'PA-123')
})

test('iniciales: sin el titulo ni "de"', () => {
  assert.equal(iniciales('Dr. Carlos Ramón de León'), 'CR')
  assert.equal(iniciales(''), '?')
})

test('filtrarPorTexto: nombre sin tildes, documento con puntos; el codigo ya no', () => {
  const filas = [fila(), fila({ appointmentId: 'a2', patientName: 'Ana Gómez', document: '1123456789', ticket: ticket({ id: 't2', code: 'C-010' }) })]
  assert.deepEqual(filtrarPorTexto(filas, 'perez').map((f) => f.appointmentId), ['a1'])
  assert.deepEqual(filtrarPorTexto(filas, '1.123.456').map((f) => f.appointmentId), ['a2'])
  assert.deepEqual(filtrarPorTexto(filas, 'c-010'), [])
  assert.equal(filtrarPorTexto(filas, '  ').length, 2)
})

test('pestanasDelMedico: espera, atendidos (con no respondio) y aun no llegan; cuenta los por confirmar', () => {
  const agenda = [
    fila({ group: 'IN_SERVICE' }),
    fila({ appointmentId: 'b', group: 'WAITING' }),
    fila({ appointmentId: 'c', group: 'ATTENDED', ticket: ticket({ status: 'ATTENDED', autoClosed: true }) }),
    fila({ appointmentId: 'd', group: 'NO_ANSWER', ticket: ticket({ status: 'ABSENT' }) }),
    fila({ appointmentId: 'e', group: 'NOT_ARRIVED', ticket: null }),
  ]
  const p = pestanasDelMedico(agenda)
  assert.deepEqual(p.espera.map((f) => f.appointmentId), ['b'])
  assert.deepEqual(p.atendidos.map((f) => f.appointmentId), ['c', 'd'])
  assert.deepEqual(p.sinLlegar.map((f) => f.appointmentId), ['e'])
  assert.equal(p.porConfirmar, 1)
})

test('quienSigue: el primero de la fila, con su documento de la agenda', () => {
  const t = ticket({ id: 't9', appointmentId: 'a9' })
  const siguiente = quienSigue({ queue: [t], agenda: [fila({ appointmentId: 'a9', document: '55', ticket: null })] })
  assert.equal(siguiente?.ticket.id, 't9')
  assert.equal(siguiente?.fila?.document, '55')
  assert.equal(quienSigue({ queue: [], agenda: [] }), null)
})

test('tiempoEsperando y vecesLlamado', () => {
  const ahora = Date.parse('2026-12-09T15:00:00.000Z')
  assert.equal(tiempoEsperando('2026-12-09T14:48:00.000Z', ahora), 'Esperando hace 12 min')
  assert.equal(tiempoEsperando('2026-12-09T13:55:00.000Z', ahora), 'Esperando hace 1 h 5 min')
  assert.equal(tiempoEsperando('2026-12-09T14:59:40.000Z', ahora), 'Acaba de llegar')
  assert.equal(tiempoEsperando(null, ahora), null)
  assert.equal(tiempoEsperando('2026-12-09T14:48:00.000Z', ahora, { corto: true }), 'Espera 12 min')
  assert.equal(vecesLlamado(0), null)
  assert.equal(vecesLlamado(1), 'Llamado 1 vez')
  assert.equal(vecesLlamado(3), 'Llamado 3 veces')
})

test('las enviadas por admisiones: filas sin cita y quien sigue entre todos (SPEC-47)', async () => {
  const { filasEnviadas, esQuienSigue } = await import('@/lib/consultorio/vista-del-medico')
  const { escritorioDesdeBackend, panelDeLaFila } = await import('@/lib/consultorio/escritorio')
  const enviada = { id: 't5', status: 'WAITING', patientName: 'Ana Pérez', appointmentTime: null, fromAdmissions: true }
  const e = escritorioDesdeBackend({
    professional: { id: 'm', name: 'Dra. Ruiz' },
    queue: [enviada, ticket({ id: 't1' })],
    agenda: [fila({ queuePosition: 2 })],
    referred: [
      { group: 'WAITING', ticket: enviada, queuePosition: 1, recoverable: false, recallEndedAt: null },
      { group: 'IN_SERVICE', ticket: { id: 't6' }, queuePosition: null },
      { group: 'WAITING', ticket: null },
    ],
  })
  assert.equal(e.queue[0].fromAdmissions, true)
  assert.equal(e.queue[1].fromAdmissions, false)
  const filas = filasEnviadas(e)
  assert.deepEqual(filas.map((f) => f.patientName), ['Ana Pérez'], 'la que esta en consulta va arriba')
  assert.equal(esQuienSigue(e, filas[0]), true)
  assert.equal(esQuienSigue(e, e.agenda[0]), false)
  assert.deepEqual(panelDeLaFila(filas[0]).acciones, ['llamar'])
  assert.deepEqual(filasEnviadas({}), [])
})
