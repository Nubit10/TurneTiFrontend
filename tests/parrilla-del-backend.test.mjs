// Parrilla de citas y cambio de consultorio del Backend DigiTurno (SPEC-14):
// el Backend habla en ingles; `lib/citas/backend.ts` traduce.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  avisoDeCancelacion,
  choquesDesdeBackend,
  citaDesdeBackend,
  cuerpoDeLaFicha,
  cuerpoHabitual,
  cuerpoTemporal,
  horarioDesdeBackend,
  jornadasDeHoyDesdeBackend,
  nombresPorMedicoDesdeBackend,
  pendientesDesdeBackend,
  profesionalesDesdeBackend,
  temporalesDelDiaDesdeBackend,
} = await import('@/lib/citas/backend')

const CITA = {
  id: 'c1',
  patientDocument: '1067890123',
  patientName: 'Ana Pérez',
  professionalId: 'p1',
  date: '2026-12-08',
  time: '07:09',
  status: 'SCHEDULED',
  cannotMoveReason: null,
  previousProfessionalName: 'Luis Díaz',
  reassignedByName: 'admin',
}

const HORARIO = {
  date: '2026-12-08',
  appointmentMinutes: 15,
  blocks: [
    {
      shift: 'MORNING',
      label: 'Mañana',
      from: '07:00',
      to: '12:00',
      rows: [{ time: '07:00', bookable: true }, { time: '07:09', bookable: false }],
      columns: [
        { professionalId: 'p1', name: 'Ana', serviceId: 's1', service: 'Consulta', officeId: 'o3', office: 'Consultorio 3', officeService: 'Odontología', temporary: true, appointments: 2 },
      ],
      cells: { 'p1|07:09': [CITA, { ...CITA, id: 'c2', patientName: 'Beto' }] },
    },
    { shift: 'AFTERNOON', label: 'Tarde', from: '13:00', to: '17:00', rows: [], columns: [], cells: {} },
  ],
  outsideHours: [{ ...CITA, id: 'c9', time: '19:00' }],
}

test('la parrilla del Backend trae jornadas, filas no agendables y varias citas por celda', () => {
  const horario = horarioDesdeBackend(HORARIO, '2026-12-08')
  assert.equal(horario.duracionCitaMinutos, 15)
  assert.deepEqual(horario.bloques.map((b) => b.jornada), ['MANANA', 'TARDE'])
  const [manana] = horario.bloques
  assert.deepEqual(manana.filas, [{ hora: '07:00', agendable: true }, { hora: '07:09', agendable: false }])
  assert.equal(manana.citas['p1|07:09'].length, 2)
  assert.equal(manana.citas['p1|07:09'][0].hora, '07:09')
  assert.equal(horario.fueraDeHorario[0].id, 'c9')
})

test('la columna dice el consultorio del dia y si es temporal', () => {
  const [columna] = horarioDesdeBackend(HORARIO, '2026-12-08').bloques[0].columnas
  assert.equal(columna.moduloNombre, 'Consultorio 3')
  assert.equal(columna.moduloId, 'o3')
  assert.equal(columna.consultorioTemporal, true)
  assert.equal(columna.servicioDelConsultorio, 'Odontología')
  assert.equal(columna.citas, 2)
})

test('la cita trae el motivo para no moverla y quien la cambio', () => {
  const cita = citaDesdeBackend({ ...CITA, cannotMoveReason: 'Ya fue llamada.' })
  assert.equal(cita.estado, 'PROGRAMADA')
  assert.equal(cita.noSeMuevePorque, 'Ya fue llamada.')
  assert.equal(cita.profesionalAnteriorNombre, 'Luis Díaz')
  assert.equal(cita.reasignadaPorNombre, 'admin')
  assert.equal(cita.horaCita, '2026-12-08T07:09:00-05:00')
})

test('una cita sin id o sin medico se salta sin tumbar la parrilla', () => {
  assert.equal(citaDesdeBackend({ patientName: 'X' }), null)
  const horario = horarioDesdeBackend({ blocks: [{ ...HORARIO.blocks[0], cells: { 'p1|07:00': [{ nada: 1 }] } }] }, '2026-12-08')
  assert.deepEqual(horario.bloques[0].citas, {})
  assert.equal(horario.fecha, '2026-12-08')
})

test('el 409 del cupo se lee como los choques de la pantalla', () => {
  assert.deepEqual(choquesDesdeBackend({ statusCode: 409, conflicts: [{ id: 'p2', name: 'Luis', shift: 'MORNING', patients: 5 }] }), [
    { id: 'p2', nombre: 'Luis', jornada: 'MANANA', pacientes: 5 },
  ])
  assert.equal(choquesDesdeBackend({ statusCode: 409, message: 'Otro guardó' }), null)
})

test('el cuerpo del temporal y del definitivo llevan onConflict en ingles', () => {
  assert.deepEqual(cuerpoTemporal({ moduloId: 'o3', desde: '2026-12-08', hasta: '2026-12-08', motivo: '  ', alChocar: 'intercambiar' }), {
    officeId: 'o3',
    from: '2026-12-08',
    to: '2026-12-08',
    reason: undefined,
    onConflict: 'swap',
  })
  assert.deepEqual(cuerpoHabitual({ moduloId: 'o3', cancelarTemporales: ['t1'], alChocar: 'continuar' }), {
    officeId: 'o3',
    onConflict: 'continue',
    cancelTemporaries: ['t1'],
  })
})

test('los temporales del medico marcan el vigente; los del dia traen su etiqueta', () => {
  const pendientes = pendientesDesdeBackend({
    temporaries: [{ id: 't1', officeId: 'o3', office: 'Consultorio 3', startDate: '2026-12-07', endDate: '2026-12-09', current: true }],
  })
  assert.deepEqual(pendientes, [{ id: 't1', moduloId: 'o3', consultorio: 'Consultorio 3', desde: '2026-12-07', hasta: '2026-12-09', vigente: true }])
  const [delDia] = temporalesDelDiaDesdeBackend([
    { id: 'a1', professionalId: 'p1', professional: 'Ana', officeId: 'o3', office: 'Consultorio 3', startDate: '2026-12-08', endDate: '2026-12-12', reason: null, label: 'hasta el 12/12' },
  ])
  assert.equal(delDia.etiqueta, 'hasta el 12/12')
  assert.equal(delDia.profesionalId, 'p1')
})

test('cancelar un temporal ya empezado dice que queda hasta ayer', () => {
  assert.equal(avisoDeCancelacion({ change: 'trimmed' }, 'Ana').titulo, 'Cambio recortado')
  assert.equal(avisoDeCancelacion({ change: 'cancelled' }, 'Ana').titulo, 'Vuelve a su consultorio')
})

test('programas por medico: mapa o lista, solo nombres', () => {
  assert.deepEqual(nombresPorMedicoDesdeBackend({ p1: [{ id: 'x', name: 'PYM' }] }), { p1: ['PYM'] })
  assert.deepEqual(nombresPorMedicoDesdeBackend([{ professionalId: 'p1', programs: [{ name: 'PYM' }] }]), { p1: ['PYM'] })
})

test('profesionales con el consultorio del dia y ficha en ingles', () => {
  const [p] = profesionalesDesdeBackend([
    { id: 'p1', name: 'Ana', serviceId: 's1', shift: 'FULL_DAY', officeId: 'o1', isActive: true, dayOffice: { id: 'o3', name: 'Consultorio 3', temporary: true, until: '2026-12-12' } },
  ])
  assert.equal(p.jornada, 'COMPLETA')
  assert.equal(p.moduloId, 'o1')
  assert.deepEqual(p.consultorioDelDia, { id: 'o3', nombre: 'Consultorio 3', temporal: true, hasta: '2026-12-12' })
  const cuerpo = cuerpoDeLaFicha(
    { nombre: ' Ana ', servicioId: 's1', jornada: 'MANANA', jornadaFija: false, moduloId: null, consultorioFijo: false, activo: true },
    'intercambiar',
  )
  assert.deepEqual(cuerpo, { name: 'Ana', serviceId: 's1', shift: 'MORNING', fixedShift: false, officeId: null, fixedOffice: false, isActive: true, onConflict: 'swap' })
})

test('jornadas de hoy: solo los que tienen citas', () => {
  assert.deepEqual(jornadasDeHoyDesdeBackend({ date: '2026-12-07', shifts: [{ professionalId: 'p1', shift: 'AFTERNOON' }] }), [
    { profesionalId: 'p1', jornada: 'TARDE', citas: 0, desde: null, hasta: null },
  ])
})
