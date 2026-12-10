// Registro de llegada contra el Backend (SPEC-18, SPEC-13 del Backend).
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  llegadaDesdeBackend,
  comprobanteDesdeBackend,
  turnoDeLaCita,
  rotuloDelConsultorioDelComprobante,
  pacientesAntes,
  busquedaDesdeBackend,
} = await import('@/lib/citas/llegada')

const RESPUESTA = {
  ticket: { id: 't1', code: 'C-007', status: 'WAITING', appointmentTime: '07:10', arrivedAt: '2026-12-09T12:05:00.000Z', late: false },
  receipt: {
    code: 'C-007',
    service: 'Consulta externa',
    professional: 'ANA GÓMEZ',
    office: 'CONS 03- CONSULTA EXTERNA',
    officeNumber: 3,
    appointmentTime: '07:10',
    patientName: 'JUAN PÉREZ',
    late: false,
    ahead: 2,
  },
  alreadyRegistered: false,
}

test('la llegada trae el comprobante, el id del turno y si ya estaba', () => {
  const llegada = llegadaDesdeBackend(RESPUESTA)
  assert.equal(llegada.turnoId, 't1')
  assert.equal(llegada.yaRegistrada, false)
  assert.deepEqual(llegada.comprobante, {
    codigo: 'C-007',
    servicio: 'Consulta externa',
    profesional: 'ANA GÓMEZ',
    consultorio: 'CONS 03- CONSULTA EXTERNA',
    numeroConsultorio: 3,
    horaCita: '07:10',
    paciente: 'JUAN PÉREZ',
    tarde: false,
    antes: 2,
  })
  assert.equal(llegadaDesdeBackend({ ...RESPUESTA, alreadyRegistered: true }).yaRegistrada, true)
  assert.equal(llegadaDesdeBackend({ nada: 1 }), null)
})

test('el comprobante llega suelto o dentro de receipt', () => {
  assert.equal(comprobanteDesdeBackend(RESPUESTA.receipt).codigo, 'C-007')
  assert.equal(comprobanteDesdeBackend({ receipt: { ...RESPUESTA.receipt, late: true } }).tarde, true)
})

test('rotulo del consultorio y pacientes antes', () => {
  assert.equal(rotuloDelConsultorioDelComprobante({ consultorio: 'CONS 03', numeroConsultorio: 3 }), 'Consultorio 3 · CONS 03')
  assert.equal(rotuloDelConsultorioDelComprobante({ consultorio: 'CONS 03', numeroConsultorio: null }), 'CONS 03')
  assert.equal(pacientesAntes(2), '2 pacientes antes que usted')
  assert.equal(pacientesAntes(1), '1 paciente antes que usted')
  assert.equal(pacientesAntes(0), 'Nadie antes que usted')
})

test('el turno de una cita: ticket, ticketCode suelto o nada', () => {
  assert.deepEqual(turnoDeLaCita({ ticket: { code: 'C-001', status: 'CALLED', late: true } }), {
    id: null,
    codigo: 'C-001',
    estado: 'LLAMADO',
    tarde: true,
  })
  assert.equal(turnoDeLaCita({ ticketCode: 'C-002', ticket: null }).codigo, 'C-002')
  assert.equal(turnoDeLaCita({ ticket: null }), null)
})

test('la busqueda separa las de hoy y trae el turno y el motivo', () => {
  const cuerpo = [
    { id: 'a1', patientName: 'JUAN', patientDocument: '1067', date: '2026-12-09', time: '07:10', status: 'SCHEDULED', ticket: null, ticketCode: null, cannotAdmitReason: 'El médico no atiende hoy' },
    { id: 'a2', patientName: 'JUAN', patientDocument: '1067', date: '2026-12-09', time: '06:30', status: 'PRESENTED', ticketCode: 'C-003', ticket: { id: 't3', code: 'C-003', status: 'WAITING', late: false } },
    { id: 'a3', patientName: 'JUAN', patientDocument: '1067', date: '2026-12-12', time: '08:00', status: 'SCHEDULED' },
  ]
  const { citas, otras } = busquedaDesdeBackend(cuerpo, '2026-12-09')
  assert.deepEqual(citas.map((c) => c.id), ['a2', 'a1'])
  assert.equal(citas[0].codigoTurno, 'C-003')
  assert.equal(citas[0].turno.id, 't3')
  assert.equal(citas[0].estado, 'PRESENTADO')
  assert.equal(citas[1].noSeAdmisionaPorque, 'El médico no atiende hoy')
  assert.deepEqual(otras.map((c) => c.id), ['a3'])
  assert.deepEqual(busquedaDesdeBackend({ appointments: cuerpo }, '2026-12-09').citas.length, 2)
})
