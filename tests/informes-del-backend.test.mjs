// Historial de turnos y Reportes contra el Backend (SPEC-31).
import assert from 'node:assert/strict'
import test from 'node:test'

const { consultaDelHistorial, consultaDelReporte, historialDesdeElBackend, reporteDesdeElBackend, porcentajeDeAtendidos } =
  await import('@/lib/informes/backend')
const { estadoDeLaFila } = await import('@/lib/reportes/filas')
const { RUTA_DE_LA_LLAVE } = await import('@/lib/ajustes-del-negocio/backend')

test('las consultas van en ingles y sin lo vacio', () => {
  assert.equal(consultaDelHistorial({ desde: '2026-12-01', hasta: '2026-12-08', estado: 'AUSENTE', servicioId: '' }), '/api/history?from=2026-12-01&to=2026-12-08&status=ABSENT')
  assert.equal(
    consultaDelReporte({ desde: '2026-12-09', hasta: '2026-12-09', estado: 'ATENDIDO', moduloId: 'o1' }),
    '/api/reports/tickets?from=2026-12-09&to=2026-12-09&officeId=o1&status=ATTENDED',
  )
})

test('una cita sin documento no deja el tipo suelto (SPEC-58)', () => {
  const fila = { appointmentId: 'a1', date: '2026-12-08', startsAt: '2026-12-08T13:00:00Z', patientName: 'ANA', patientDocument: null, documentType: 'CC', professionalId: 'p1', serviceId: 's1', officeId: null, status: 'ATTENDED' }
  const { citas } = historialDesdeElBackend({ from: '2026-12-08', to: '2026-12-08', truncated: false, appointments: [fila], doctorsByDay: [] })
  assert.equal(citas[0].documentoPaciente, '')
})

test('el historial se traduce: estados, cierre sin confirmar, movida, jornada', () => {
  const h = historialDesdeElBackend({
    from: '2026-12-08',
    to: '2026-12-08',
    truncated: true,
    appointments: [
      { appointmentId: 'a1', date: '2026-12-08', time: '08:00', startsAt: '2026-12-08T13:00:00Z', patientName: 'ANA', patientDocument: '123', documentType: 'CC', professionalId: 'p1', serviceId: 's1', officeId: null, status: 'ATTENDED', ticketCode: 'C-001', arrivedAt: null, firstCalledAt: null, recalls: 'CONS 04 · 10:30', movedFrom: 'p2', unconfirmedClose: 'END_OF_DAY' },
      { appointmentId: 'a2', status: 'RARO' },
    ],
    doctorsByDay: [{ date: '2026-12-08', professionalId: 'p1', shift: 'MORNING', from: '08:00', to: '11:40', scheduled: 4, attended: 2, absent: 1, notArrived: 1, unclosed: 0, moved: 1 }],
  })
  assert.equal(h.truncado, true)
  assert.equal(h.citas.length, 1)
  const [cita] = h.citas
  assert.equal(cita.estado, 'ATENDIDA')
  assert.equal(cita.cierreSinConfirmar, 'FIN_DE_JORNADA')
  assert.equal(cita.documentoPaciente, 'CC 123')
  assert.equal(cita.movidaDe, 'p2')
  assert.equal(cita.horaCita, '2026-12-08T13:00:00Z')
  const [medico] = h.medicosPorDia
  assert.equal(medico.jornada, 'MANANA')
  assert.equal(medico.citados, medico.atendidos + medico.ausentes + medico.noLlegaron + medico.sinCerrar)
})

test('el reporte usa el resumen y "Por profesional" del Backend tal cual', () => {
  const r = reporteDesdeElBackend({
    from: '2026-12-09',
    to: '2026-12-09',
    truncated: true,
    rows: [{ ticketId: 't1', code: 'C-005', date: '2026-12-09', status: 'ATTENDED', arrivedAt: '2026-12-09T13:00:00Z', firstCalledAt: null, servedAt: null, closedAt: null, patient: '', document: 'CC 1', professionalId: 'p1', professional: 'DRA. RUIZ', serviceId: 's1', service: 'Consulta', officeId: null, office: '', procedure: '—', recalls: '—', unconfirmedClose: 'NEXT' }],
    summary: { total: 40, attended: 30, absent: 5, averageWaitMin: null, byStatus: { ATTENDED: 30, ABSENT: 5, WAITING: 5 } },
    byProfessional: [{ professionalId: null, name: 'Sin profesional', service: 'Ventanilla', total: 40, attended: 30, absent: 5, cancelled: 0, pending: 5, attendedPercent: 75, averageWaitMin: 12 }],
  })
  assert.equal(r.filas.length, 1)
  assert.equal(r.resumen.total, 40, 'no se recalcula con las filas')
  assert.equal(r.resumen.porEstado.EN_ESPERA, 5)
  assert.equal(r.resumen.esperaPromedioMin, null)
  assert.equal(r.porProfesional[0].porcentajeAtendidos, 75)
  const [fila] = r.filas
  assert.equal(fila.paciente, 'Sin nombre')
  assert.equal(fila.consultorio, 'Sin llamar')
  assert.equal(estadoDeLaFila(fila), 'Atendido · sin confirmar')
})

test('sin citados el porcentaje es "—", no 0 %', () => {
  assert.equal(porcentajeDeAtendidos(0, 0), null)
  assert.equal(porcentajeDeAtendidos(2, 3), 67)
})

test('las secciones history y reports abren Historial y Reportes', () => {
  assert.equal(RUTA_DE_LA_LLAVE.history, '/admin/historial')
  assert.equal(RUTA_DE_LA_LLAVE.reports, '/admin/reportes')
})
