// AJUSTES DEL NEGOCIO contra el Backend DigiTurno: GET/PUT /api/settings y
// /api/settings/close-rules. El PUT lleva la version y solo lo que cambia;
// los nombres de seccion van por llave del Backend (offices, services...).
import assert from 'node:assert/strict'
import test from 'node:test'

const a = await import('@/lib/ajustes-del-negocio/backend')

const DEL_BACKEND = {
  soundEnabled: true,
  volume: 0.5,
  footerMessage: 'Bienvenido. Por favor espere a ser llamado.',
  appointmentMinutes: 20,
  morningStart: '07:00',
  morningEnd: '12:00',
  afternoonStart: '13:00',
  afternoonEnd: '17:00',
  sectionNames: { offices: 'Salas', inexistente: 'X' },
  version: 7,
  updatedAt: '2026-12-06T10:00:00.000Z',
}

test('traduce los ajustes del Backend y guarda la version', () => {
  const c = a.ajustesDesdeElBackend(DEL_BACKEND)
  assert.equal(c.audioActivo, true)
  assert.equal(c.volumen, 0.5)
  assert.equal(c.mensajePie, DEL_BACKEND.footerMessage)
  assert.equal(c.duracionCitaMinutos, 20)
  assert.equal(c.jornadaMananaFin, '12:00')
  assert.equal(c.jornadaTardeInicio, '13:00')
  assert.equal(c.version, 7)
  assert.equal(c.actualizadoEn, DEL_BACKEND.updatedAt)
})

test('los nombres llegan por ruta del menu y las llaves desconocidas se ignoran', () => {
  assert.deepEqual(a.ajustesDesdeElBackend(DEL_BACKEND).nombresSecciones, { '/admin/consultorios': 'Salas' })
})

test('el PUT lleva la version y solo lo que cambia, en ingles', () => {
  assert.deepEqual(a.cuerpoDeAjustes({ volumen: 0.5 }, 7), { version: 7, volume: 0.5 })
  assert.deepEqual(a.cuerpoDeAjustes({ jornadaMananaFin: '13:00', duracionCitaMinutos: 15 }, 8), {
    version: 8,
    morningEnd: '13:00',
    appointmentMinutes: 15,
  })
})

test('los campos que el Backend no guarda no viajan', () => {
  assert.deepEqual(a.cuerpoDeAjustes({ vozLlamado: {}, columnasCartelera: [], fondoPantalla: 'x' }, 3), { version: 3 })
})

test('sectionNames va entero; vacio restaura los de fabrica', () => {
  assert.deepEqual(a.cuerpoDeAjustes({ nombresSecciones: { '/admin/consultorios': 'Salas', '/admin/reportes': 'Informes' } }, 4), {
    version: 4,
    sectionNames: { offices: 'Salas', reports: 'Informes' },
  })
  assert.deepEqual(a.cuerpoDeAjustes({ nombresSecciones: {} }, 5), { version: 5, sectionNames: {} })
})

test('nombres de section-names para el menu', () => {
  assert.deepEqual(a.nombresDesdeElBackend({ services: 'Áreas', agenda: 'Citas del día' }), {
    '/admin/servicios': 'Áreas',
    '/operador/agenda': 'Citas del día',
  })
  assert.deepEqual(a.nombresDesdeElBackend(null), {})
})

test('reglas de cierre de ida y vuelta', () => {
  const reglas = a.reglasDesdeElBackend({ morningCutoff: '12:35', afternoonCutoff: '19:00', closeGraceMinutes: 30, updatedAt: 'x' })
  assert.deepEqual(reglas, { topeManana: '12:35', topeTarde: '19:00', minutosDeEspera: 30 })
  assert.deepEqual(a.reglasParaElBackend(reglas), { morningCutoff: '12:35', afternoonCutoff: '19:00', closeGraceMinutes: 30 })
})
