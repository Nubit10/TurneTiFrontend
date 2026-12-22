// Pantalla del consultorio contra el Backend (SPEC-19).
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  escritorioDesdeBackend,
  estadoDeLaFila,
  rotuloDeLaFila,
  panelDeLaFila,
  agendaPorGrupo,
  cuerpoDeLlamado,
  primerMensaje,
  interpretarFallo,
  detallesDeLaConfirmacion,
  horaDelPlazo,
} = await import('@/lib/consultorio/escritorio')
const { tokenDeLaSesion, sinToken, nombreDelMedico } = await import('@/lib/consultorio/sesion-del-medico')

const ticket = (extra = {}) => ({
  id: 't1', code: 'C-007', status: 'WAITING', patientName: 'JUAN PÉREZ', appointmentId: 'a1', appointmentTime: '07:10',
  arrivedAt: '2026-12-09T12:00:00.000Z', late: false, timesCalled: 0, firstCalledAt: null, calledAt: null, servedAt: null,
  closedAt: null, autoClosed: false, closedByEndOfDay: false, officeId: 'o1', ...extra,
})
const fila = (extra = {}) => ({
  appointmentId: 'a1', patientName: 'JUAN PÉREZ', document: '1067', appointmentTime: '07:10', group: 'WAITING',
  ticket: ticket(), queuePosition: 2, recoverable: false, recallEndedAt: null, ...extra,
})

test('lee desk y respeta el orden de la fila y la agenda', () => {
  const desk = escritorioDesdeBackend({
    professional: { id: 'p1', name: 'ANA GÓMEZ' },
    office: { id: 'o1', name: 'CONS 03', number: 3, isActive: true },
    service: { id: 's1', name: 'Consulta externa' },
    outOfUse: null,
    date: '2026-12-09',
    currentTicket: null,
    queue: [ticket({ id: 'b' }), ticket({ id: 'a' })],
    agenda: [fila({ appointmentId: 'x' }), fila({ appointmentId: 'y', group: 'NOT_ARRIVED', ticket: null })],
  })
  assert.deepEqual(desk.queue.map((t) => t.id), ['b', 'a'])
  assert.equal(desk.office.number, 3)
  assert.equal(desk.agenda[1].ticket, null)
  assert.equal(escritorioDesdeBackend({ nada: 1 }), null)
})

test('sin confirmar = ATTENDED + autoClosed, con su rotulo', () => {
  const sinConfirmar = fila({ group: 'NO_ANSWER', ticket: ticket({ status: 'ATTENDED', autoClosed: true }) })
  assert.equal(estadoDeLaFila(sinConfirmar), 'sin-confirmar')
  assert.equal(rotuloDeLaFila(sinConfirmar), 'Sin confirmar')
  const porFinDeJornada = fila({ group: 'NO_ANSWER', ticket: ticket({ status: 'ATTENDED', autoClosed: true, closedByEndOfDay: true }) })
  assert.equal(rotuloDeLaFila(porFinDeJornada), 'Cerrado al terminar la jornada')
  assert.equal(rotuloDeLaFila(fila({ queuePosition: 1 })), 'Es el próximo')
})

test('panel: en espera llama; sin confirmar pregunta; volver a llamar solo con recoverable', () => {
  assert.deepEqual(panelDeLaFila(fila()).acciones, ['llamar'])
  assert.deepEqual(panelDeLaFila(fila(), true).acciones, [])
  const sinConfirmar = fila({ group: 'NO_ANSWER', ticket: ticket({ status: 'ATTENDED', autoClosed: true }), recoverable: true })
  const panel = panelDeLaFila(sinConfirmar)
  assert.equal(panel.pregunta, '¿El paciente entró a la consulta?')
  assert.deepEqual(panel.acciones, ['si-vino', 'no-vino', 'volver-a-llamar'])
  assert.deepEqual(panelDeLaFila(sinConfirmar, true).acciones, ['si-vino', 'no-vino'])
  const ausente = fila({ group: 'NO_ANSWER', ticket: ticket({ status: 'ABSENT' }) })
  assert.deepEqual(panelDeLaFila(ausente), { pregunta: null, acciones: [], plazo: null })
  // No se presentó: «Volver a llamar» mientras el Backend lo permita (`recoverable`).
  assert.deepEqual(panelDeLaFila({ ...ausente, recoverable: true }).acciones, ['volver-a-llamar'])
  assert.equal(panelDeLaFila({ ...ausente, recoverable: true }).pregunta, '¿Quieres volverlo a llamar?')
  const atendido = fila({ group: 'ATTENDED', ticket: ticket({ status: 'ATTENDED' }), recoverable: true })
  assert.equal(panelDeLaFila(atendido).pregunta, 'Ya lo atendiste. ¿Quieres volver a llamarlo?')
})

test('plazo vencido en hora de Colombia', () => {
  const vencido = fila({ group: 'NO_ANSWER', ticket: ticket({ status: 'ABSENT' }), recallEndedAt: '2026-12-09T15:40:00.000Z' })
  assert.equal(panelDeLaFila(vencido).plazo, 'El plazo para volver a llamar terminó a las 10:40.')
  assert.equal(horaDelPlazo('9:05'), '09:05')
})

test('agenda por grupo sin reordenar y sin grupos vacios', () => {
  const grupos = agendaPorGrupo([fila({ appointmentId: '2' }), fila({ appointmentId: '1', group: 'IN_SERVICE' }), fila({ appointmentId: '3' })])
  assert.deepEqual(grupos.map((g) => g.grupo), ['IN_SERVICE', 'WAITING'])
  assert.deepEqual(grupos[1].filas.map((f) => f.appointmentId), ['2', '3'])
})

test('el llamado manda siempre openTicketId', () => {
  assert.deepEqual(cuerpoDeLlamado(null), { openTicketId: null })
  assert.deepEqual(cuerpoDeLlamado(ticket(), 't9'), { openTicketId: 't1', confirmedFor: 't9' })
})

test('mensajes de Nest: el primero del arreglo', () => {
  assert.equal(primerMensaje({ message: ['uno', 'dos'], statusCode: 400 }), 'uno')
  assert.equal(primerMensaje({ message: 'solo' }), 'solo')
})

test('respuestas especiales', () => {
  const confirmar = interpretarFallo(409, {
    statusCode: 409, code: 'confirm_call', message: 'Aún no es la hora',
    confirmation: { ticketId: 't9', code: 'C-009', patientName: 'X', appointmentTime: '10:40', beforeTime: true, appointmentsBefore: 2, late: false, onTimeAhead: 0 },
  })
  assert.equal(confirmar.tipo, 'confirmar')
  assert.equal(confirmar.confirmacion.ticketId, 't9')
  assert.ok(detallesDeLaConfirmacion(confirmar.confirmacion).includes('Hay 2 citas antes que todavía no llegan.'))
  assert.equal(interpretarFallo(409, { code: 'stale_screen', message: 'Desactualizada' }).tipo, 'desactualizada')
  assert.deepEqual(interpretarFallo(404, {}, { esSiguiente: true }), { tipo: 'sin-pacientes', mensaje: 'No hay pacientes en espera.' })
  assert.equal(interpretarFallo(503, {}).tipo, 'ocupado')
  assert.equal(interpretarFallo(401, {}).tipo, 'volver-al-pin')
  assert.deepEqual(interpretarFallo(400, { message: ['Falta openTicketId'] }), { tipo: 'error', mensaje: 'Falta openTicketId', recargar: true })
})

test('sesion: el token no llega al navegador', () => {
  const cuerpo = { token: 'secreto', professional: { name: 'ANA GÓMEZ' } }
  assert.equal(tokenDeLaSesion(cuerpo), 'secreto')
  assert.deepEqual(sinToken(cuerpo), { professional: { name: 'ANA GÓMEZ' } })
  assert.equal(nombreDelMedico(cuerpo), 'ANA GÓMEZ')
  assert.equal(tokenDeLaSesion({}), null)
})
