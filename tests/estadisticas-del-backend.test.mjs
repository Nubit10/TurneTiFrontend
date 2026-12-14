// Estadisticas contra el Backend (SPEC-33).
import assert from 'node:assert/strict'
import test from 'node:test'

const { consultaDeEstadisticas, estadisticasDesdeElBackend, rellenarHoras, textoDeMinutos, textoDePorcentaje, esMuestraPequena, textoDelP90 } =
  await import('@/lib/estadisticas/backend')
const { RUTA_DE_LA_LLAVE } = await import('@/lib/ajustes-del-negocio/backend')
const { puedeVerSeccion } = await import('@/lib/permissions/rutas')

test('la consulta va en ingles y sin lo vacio', () => {
  assert.equal(consultaDeEstadisticas({}), '/api/statistics')
  assert.equal(
    consultaDeEstadisticas({ desde: '2026-12-01', hasta: '2026-12-10', servicioId: 's1', profesionalId: '' }),
    '/api/statistics?from=2026-12-01&to=2026-12-10&serviceId=s1',
  )
})

test('la respuesta se traduce tal cual y un null sigue siendo null', () => {
  const e = estadisticasDesdeElBackend({
    period: { from: '2026-12-01', to: '2026-12-10', days: 10 },
    total: {
      tickets: 30, attended: 11, absent: 6, pending: 13, cancelled: 0, autoClosed: 2, appointments: 240, noShows: 218,
      noShowPercent: 90.8, attendedPercent: null,
      waitMin: { avg: 14.2, median: 11, p90: 31, samples: 17 },
      serviceMin: { avg: null, median: null, p90: null, samples: 0 },
    },
    byService: [{ serviceId: 's1', name: 'Consulta externa', tickets: 5 }, { serviceId: 's2', name: '' }],
    byProfessional: [{ professionalId: 'p1', name: 'Dra. Pérez' }],
    byCounterUser: [{ userId: 'u1', name: 'Ana Gómez', tickets: 5, attended: 3, absent: 2, attendedPercent: 60 }],
    byDay: [{ date: '2026-12-01', tickets: 0, attended: 0, noShows: 0, waitAvgMin: null }],
    byHour: [{ hour: 7, arrivals: 12, waitAvgMin: 18.5 }, { hour: 9, arrivals: 3, waitAvgMin: 4 }],
  })
  assert.deepEqual(e.periodo, { desde: '2026-12-01', hasta: '2026-12-10', dias: 10 })
  assert.equal(e.total.turnos, 30)
  assert.equal(e.total.sinConfirmar, 2)
  assert.equal(e.total.inasistenciaPct, 90.8)
  assert.equal(e.total.atendidosPct, null)
  assert.deepEqual(e.total.espera, { promedio: 14.2, mediana: 11, p90: 31, muestras: 17 })
  assert.equal(e.total.atencion.promedio, null)
  assert.deepEqual(e.porServicio.map((s) => [s.id, s.nombre, s.turnos]), [['s1', 'Consulta externa', 5], ['s2', '—', 0]])
  assert.equal(e.porProfesional[0].nombre, 'Dra. Pérez')
  assert.equal(e.porVentanilla[0].atendidosPct, 60)
  assert.equal(e.porVentanilla[0].espera.promedio, null)
  assert.equal(e.porDia[0].esperaPromedio, null)
  assert.deepEqual(e.porHora.map((h) => [h.hora, h.llegadas]), [[7, 12], [8, 0], [9, 3]])
})

test('una respuesta vacia o rara no tumba la pantalla', () => {
  const e = estadisticasDesdeElBackend(null)
  assert.equal(e.total.turnos, 0)
  assert.deepEqual(e.porDia, [])
  assert.deepEqual(e.porHora, [])
  assert.deepEqual(e.porVentanilla, [])
})

test('las horas se rellenan solo entre la primera y la ultima', () => {
  assert.deepEqual(rellenarHoras([]), [])
  assert.deepEqual(
    rellenarHoras([{ hora: 10, llegadas: 1, esperaPromedio: 2 }, { hora: 8, llegadas: 4, esperaPromedio: null }, { hora: 30, llegadas: 9, esperaPromedio: 1 }]).map((h) => h.hora),
    [8, 9, 10],
  )
})

test('null se dice "—", nunca 0', () => {
  assert.equal(textoDeMinutos(null), '—')
  assert.equal(textoDePorcentaje(null), '—')
  assert.equal(textoDeMinutos(14.2), '14,2 min')
  assert.equal(textoDePorcentaje(90.8), '90,8 %')
  assert.equal(textoDePorcentaje(0), '0 %')
})

test('muestra pequeña con menos de 5 y con tiempo', () => {
  assert.equal(esMuestraPequena({ promedio: 3, mediana: 3, p90: 3, muestras: 4 }), true)
  assert.equal(esMuestraPequena({ promedio: 3, mediana: 3, p90: 3, muestras: 5 }), false)
  assert.equal(esMuestraPequena({ promedio: null, mediana: null, p90: null, muestras: 0 }), false)
  assert.equal(textoDelP90({ promedio: 14.2, mediana: 11, p90: 31, muestras: 17 }, 'esperaron'), '9 de cada 10 esperaron menos de 31 min')
})

test('la llave statistics lleva a Estadisticas, en el menu del administrador y no del operador', () => {
  assert.equal(RUTA_DE_LA_LLAVE.statistics, '/admin/estadisticas')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/estadisticas'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/estadisticas'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/estadisticas'], '/admin/estadisticas'), true)
})
