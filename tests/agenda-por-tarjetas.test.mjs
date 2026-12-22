// Citas por jornada y por tarjetas paginadas (SPEC-16, SPEC-12 del Backend).
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  agendaDesdeBackend,
  paginaDesdeBackend,
  conPagina,
  consultaDeLaAgenda,
  consultaDeLaPagina,
  rutaPorGet,
  otraJornadaConResultados,
  serviciosDeLaAgenda,
  horarioDeLaAgenda,
  cercaDelFinal,
  separarPorCoincidencia,
} = await import('@/lib/citas/agenda-por-tarjetas')

const cita = (id, time, extra = {}) => ({ id, time, patientName: `PACIENTE ${id}`, patientDocument: '1067123456', status: 'SCHEDULED', ...extra })

const AGENDA = {
  date: '2026-12-09',
  shift: 'MORNING',
  summary: { appointments: 99, attended: 3, professionals: 17 },
  shifts: [
    { shift: 'MORNING', label: 'Jornada de la mañana', from: '07:00', to: '12:00', appointments: 99, slots: ['07:00', '07:15'] },
    { shift: 'AFTERNOON', label: 'Jornada de la tarde', from: '13:00', to: '17:00', appointments: 139, slots: [] },
  ],
  cards: [
    {
      professionalId: 'p1',
      name: 'ALVARO MACEA',
      serviceId: 's1',
      service: 'Consulta general',
      officeId: 'o1',
      office: 'CONS 01- CONSULTA EXTERNA',
      officeServiceId: 's2',
      officeService: 'Consulta externa',
      officeNumber: 1,
      temporary: false,
      matchedBy: null,
      total: 12,
      attended: 3,
      appointments: [cita('c1', '07:00'), cita('c2', '07:09')],
      hasMore: true,
    },
    { professionalId: 'p2', name: 'SIN CITAS', serviceId: 's1', service: 'Consulta general', matchedBy: 'professional', total: 0, attended: 0, appointments: [], hasMore: false },
  ],
}

const FILTROS = { fecha: '2026-12-09', jornada: 'MANANA', q: '', servicioId: '' }

test('la agenda se lee con resumen, jornadas y tarjetas', () => {
  const agenda = agendaDesdeBackend(AGENDA, FILTROS)
  assert.deepEqual(agenda.resumen, { citas: 99, atendidas: 3, medicos: 17 })
  assert.deepEqual(agenda.jornadas.map((j) => [j.jornada, j.citas]), [['MANANA', 99], ['TARDE', 139]])
  const [t1, t2] = agenda.tarjetas
  assert.equal(t1.total, 12)
  assert.equal(t1.atendidas, 3)
  assert.equal(t1.hayMas, true)
  assert.deepEqual(t1.citas.map((c) => [c.id, c.profesionalId, c.hora]), [['c1', 'p1', '07:00'], ['c2', 'p1', '07:09']])
  assert.equal(t1.citas[0].horaCita, '2026-12-09T07:00:00-05:00')
  assert.equal(t2.total, 0)
  assert.equal(t2.coincidePor, 'professional')
})

test('las consultas llevan la busqueda en el cuerpo, nunca en la direccion', () => {
  assert.deepEqual(consultaDeLaAgenda(FILTROS), { ruta: '/api/appointments/schedule/search', cuerpo: { date: '2026-12-09', shift: 'MORNING' } })
  const filtros = { ...FILTROS, jornada: 'TARDE', q: ' carlos ', servicioId: 's1' }
  assert.deepEqual(consultaDeLaAgenda(filtros).cuerpo, { date: '2026-12-09', shift: 'AFTERNOON', q: 'carlos', serviceId: 's1' })
  const pagina = consultaDeLaPagina(filtros, 'p1', 10)
  assert.equal(pagina.ruta, '/api/appointments/schedule/p1/search')
  assert.deepEqual(pagina.cuerpo, { date: '2026-12-09', shift: 'AFTERNOON', q: 'carlos', serviceId: 's1', offset: 10, limit: 10 })
})

test('el GET de antes, para el Backend que aun no tiene el POST', () => {
  assert.equal(rutaPorGet(consultaDeLaAgenda(FILTROS)), '/api/appointments/schedule?date=2026-12-09&shift=MORNING')
  assert.equal(
    rutaPorGet(consultaDeLaPagina({ ...FILTROS, q: 'cons 3', servicioId: 's1' }, 'p1', 10)),
    '/api/appointments/schedule/p1?date=2026-12-09&shift=MORNING&q=cons+3&serviceId=s1&offset=10&limit=10',
  )
})

test('la pagina se pega al final sin repetir citas', () => {
  const agenda = agendaDesdeBackend(AGENDA, FILTROS)
  const pagina = paginaDesdeBackend(
    { professionalId: 'p1', offset: 2, limit: 10, total: 12, items: [cita('c2', '07:09'), cita('c3', '07:30')], hasMore: false },
    'p1',
    agenda.fecha,
  )
  const despues = conPagina(agenda, pagina)
  assert.deepEqual(despues.tarjetas[0].citas.map((c) => c.id), ['c1', 'c2', 'c3'])
  assert.equal(despues.tarjetas[0].hayMas, false)
  assert.equal(despues.tarjetas[1], agenda.tarjetas[1], 'las demas tarjetas no se tocan')
})

test('"Hay resultados en la otra jornada" solo si la activa quedo en 0', () => {
  const conCitas = agendaDesdeBackend(AGENDA, FILTROS)
  assert.equal(otraJornadaConResultados(conCitas), null)
  const vacia = agendaDesdeBackend({ ...AGENDA, shifts: [{ ...AGENDA.shifts[0], appointments: 0 }, AGENDA.shifts[1]], cards: [] }, FILTROS)
  assert.equal(otraJornadaConResultados(vacia), 'TARDE')
})

test('los servicios salen de la ficha y del consultorio', () => {
  const servicios = serviciosDeLaAgenda(agendaDesdeBackend(AGENDA, FILTROS))
  assert.deepEqual(servicios, [
    { id: 's1', nombre: 'Consulta general' },
    { id: 's2', nombre: 'Consulta externa' },
  ])
})

test('como HorarioDia: franjas sugeridas mas las horas con cita', () => {
  const horario = horarioDeLaAgenda(agendaDesdeBackend(AGENDA, FILTROS))
  const [manana, tarde] = horario.bloques
  assert.deepEqual(manana.filas, [
    { hora: '07:00', agendable: true },
    { hora: '07:09', agendable: false },
    { hora: '07:15', agendable: true },
  ])
  assert.deepEqual(manana.citas['p1|07:09'].map((c) => c.id), ['c2'])
  assert.equal(manana.columnas.length, 2)
  assert.equal(tarde.columnas.length, 0)
})

test('cerca del final del scroll', () => {
  assert.equal(cercaDelFinal({ scrollTop: 300, clientHeight: 400, scrollHeight: 760 }), true)
  assert.equal(cercaDelFinal({ scrollTop: 0, clientHeight: 400, scrollHeight: 1200 }), false)
})

test('al buscar un paciente, sus citas salen como tarjetas propias, por hora', () => {
  const agenda = agendaDesdeBackend(
    {
      ...AGENDA,
      cards: [
        { ...AGENDA.cards[0], professionalId: 'p1', matchedBy: 'patient', appointments: [cita('c9', '09:30'), cita('c3', '07:10')], hasMore: false },
        { ...AGENDA.cards[0], professionalId: 'p3', matchedBy: 'patient', appointments: [cita('c3', '07:10'), cita('c5', '08:00')], hasMore: false },
        { ...AGENDA.cards[1], professionalId: 'p2', matchedBy: 'professional' },
      ],
    },
    FILTROS,
  )
  const { pacientes, medicos } = separarPorCoincidencia(agenda.tarjetas)
  assert.deepEqual(pacientes.map((p) => p.cita.id), ['c3', 'c5', 'c9'])
  assert.equal(pacientes[1].tarjeta.columna.profesionalId, 'p3')
  assert.deepEqual(medicos.map((t) => t.columna.profesionalId), ['p2'])
})

test('sin paciente buscado todo sigue en tarjetas de medico', () => {
  const { pacientes, medicos } = separarPorCoincidencia(agendaDesdeBackend(AGENDA, FILTROS).tarjetas)
  assert.equal(pacientes.length, 0)
  assert.equal(medicos.length, 2)
})
