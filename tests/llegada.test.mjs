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
    turnoId: null,
    servicio: 'Consulta externa',
    profesional: 'ANA GÓMEZ',
    consultorio: 'CONS 03- CONSULTA EXTERNA',
    numeroConsultorio: 3,
    dondeEspera: null,
    horaCita: '07:10',
    paciente: 'JUAN PÉREZ',
    tarde: false,
    antes: 2,
  })
  assert.equal(llegadaDesdeBackend({ ...RESPUESTA, alreadyRegistered: true }).yaRegistrada, true)
  assert.equal(llegadaDesdeBackend({ nada: 1 }), null)
})

test('SPEC-74: el comprobante dice el piso y la sala donde espera', () => {
  assert.equal(comprobanteDesdeBackend({ ...RESPUESTA.receipt, room: 'Laboratorio', floor: 2 }).dondeEspera, 'Piso 2, Laboratorio')
})

test('el comprobante llega suelto o dentro de receipt', () => {
  assert.equal(comprobanteDesdeBackend(RESPUESTA.receipt).paciente, 'JUAN PÉREZ')
  assert.equal(comprobanteDesdeBackend({ receipt: { ...RESPUESTA.receipt, late: true } }).tarde, true)
})

test('rotulo del consultorio y pacientes antes', () => {
  assert.equal(rotuloDelConsultorioDelComprobante({ consultorio: 'CONS 03', numeroConsultorio: 3 }), 'Consultorio 3 · CONS 03')
  assert.equal(rotuloDelConsultorioDelComprobante({ consultorio: 'CONS 03', numeroConsultorio: null }), 'CONS 03')
  assert.equal(pacientesAntes(2), '2 pacientes antes que usted')
  assert.equal(pacientesAntes(1), '1 paciente antes que usted')
  assert.equal(pacientesAntes(0), 'Nadie antes que usted')
})

test('el turno de una cita: ticket, ticketId suelto o nada', () => {
  assert.deepEqual(turnoDeLaCita({ ticket: { id: 't1', status: 'CALLED', late: true } }), {
    id: 't1',
    estado: 'LLAMADO',
    tarde: true,
  })
  assert.equal(turnoDeLaCita({ ticketId: 't2', ticket: null }).id, 't2')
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
  assert.equal(citas[0].turno.id, 't3')
  assert.equal(citas[0].estado, 'PRESENTADO')
  assert.equal(citas[1].noSeAdmisionaPorque, 'El médico no atiende hoy')
  assert.deepEqual(otras.map((c) => c.id), ['a3'])
  assert.deepEqual(busquedaDesdeBackend({ appointments: cuerpo }, '2026-12-09').citas.length, 2)
})

test('con numeros se busca por documento; sin numeros, por nombre (SPEC-58)', async () => {
  const { busquedaEscrita } = await import('@/lib/citas/llegada')
  assert.deepEqual(busquedaEscrita(' 1.067.890 ').cuerpo, { document: '1.067.890' })
  assert.deepEqual(busquedaEscrita('AB12345').cuerpo, { document: 'AB12345' })
  assert.deepEqual(busquedaEscrita('  perez   ana ').cuerpo, { name: 'perez ana' })
  assert.deepEqual(busquedaEscrita('Ñañ').cuerpo, { name: 'Ñañ' })
  assert.equal(busquedaEscrita('1.0.6').cuerpo, null)
  assert.match(busquedaEscrita('106').falta, /4 números/)
  assert.match(busquedaEscrita('a n').falta, /3 letras/)
  assert.equal(busquedaEscrita('').cuerpo, null)
})

test('una cita sin documento no inventa uno', async () => {
  const { citaDeAdmisionDesdeBackend } = await import('@/lib/citas/llegada')
  const cita = citaDeAdmisionDesdeBackend({ id: 'c1', scheduledAt: '2027-01-13T19:30:00Z', status: 'SCHEDULED', patientName: 'LAZARO PEREZ', patientDocument: null })
  assert.equal(cita.documentoPaciente, '')
})
