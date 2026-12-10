// La cartelera de la sala contra el Backend (SPEC-22): la foto de
// `GET /api/tickets/board`, la casilla de `ticket.called` y los ajustes de
// `GET/PUT /api/settings/board`, traducidos a los tipos internos.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  casillaDesdeSlot,
  columnasDesdeElBackend,
  columnasParaElBackend,
  ajustesDeCarteleraDesdeElBackend,
  cuerpoDeAjustesDeCartelera,
  fotoDesdeElBackend,
} = await import('@/lib/cartelera/backend')
const { textoDeCelda } = await import('@/lib/turnos/columnas-cartelera')
const { CONFIGURACION_INICIAL } = await import('@/lib/turnos/configuracion-inicial')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')

const LLAMADO = {
  officeId: 'of-1',
  officeName: 'CONS 01',
  officeNumber: 1,
  seat: 'of-1:pr-1',
  serviceId: 'sv-1',
  serviceName: 'C. EXT.',
  professionalId: 'pr-1',
  professionalName: 'ANA PÉREZ',
  code: 'C-004',
  calledAt: '2026-12-09T15:02:11.000Z',
  timesCalled: 1,
  nextCode: 'C-007',
  patientName: 'MARÍA GÓMEZ',
  documentLast4: '4321',
  program: 'PYM',
  specialty: 'Pediatría',
}

const LIBRE = {
  officeId: 'of-2',
  officeName: 'CONS 02',
  officeNumber: null,
  seat: 'of-2',
  serviceId: 'sv-1',
  serviceName: 'Consulta externa',
  professionalId: 'pr-2',
  professionalName: 'LUIS DÍAZ',
  code: null,
  calledAt: null,
  timesCalled: 0,
  nextCode: 'C-002',
}

const FOTO = {
  slots: [LLAMADO, LIBRE],
  settings: {
    columns: [
      { field: 'patient', title: 'Paciente', active: true },
      { field: 'service', title: 'Servicio', active: true },
      { field: 'office', title: 'N.º', active: true, serviceIcon: true },
    ],
    background: 'none',
    soundEnabled: false,
    volume: 0.4,
    footerMessage: 'Bienvenidos',
  },
  now: '2026-12-09T15:02:12.345Z',
}

test('la foto trae una casilla por puesto, con el consultorio libre como libre', () => {
  const foto = fotoDesdeElBackend(FOTO, CONFIGURACION_INICIAL)
  assert.equal(foto.casillas.length, 2)
  const [llamada, libre] = foto.casillas
  assert.equal(llamada.puesto, 'of-1:pr-1')
  assert.equal(llamada.codigo, 'C-004')
  assert.equal(llamada.siguienteCodigo, 'C-007')
  assert.equal(llamada.nombrePaciente, 'MARÍA GÓMEZ')
  assert.equal(libre.codigo, null)
  assert.equal(libre.puesto, 'of-2')
  assert.equal(foto.ahora, '2026-12-09T15:02:12.345Z')
})

test('los datos del paciente que no vienen no aparecen en la casilla', () => {
  const libre = casillaDesdeSlot(LIBRE)
  assert.equal('nombrePaciente' in libre, false)
  assert.equal('documentoParcial' in libre, false)
})

test('la configuracion de la foto: columnas activas, fondo liso, sonido, pie y sin abreviaturas', () => {
  const { configuracion } = fotoDesdeElBackend(FOTO, CONFIGURACION_INICIAL)
  assert.deepEqual(
    configuracion.columnasCartelera.map((c) => c.campo),
    ['paciente', 'especialidad', 'consultorio'],
  )
  assert.equal(configuracion.columnasCartelera[2].iconoDelServicio, true)
  assert.equal(configuracion.fondoPantalla, 'ninguno')
  assert.equal(configuracion.audioActivo, false)
  assert.equal(configuracion.volumen, 0.4)
  assert.equal(configuracion.mensajePie, 'Bienvenidos')
  assert.deepEqual(configuracion.abreviaturas, [])
})

test('la columna Servicio y el N.º muestran lo que resolvio el Backend, sin recalcular', () => {
  const [llamada, libre] = fotoDesdeElBackend(FOTO, CONFIGURACION_INICIAL).casillas
  const abreviaturas = [{ nombre: 'C. EXT.', abreviatura: 'OTRA' }]
  assert.equal(textoDeCelda('especialidad', llamada, abreviaturas, { muestra: 'programa' }), 'C. EXT.')
  assert.equal(textoDeCelda('consultorio', llamada, []), '1')
  // Sin numero, el nombre del consultorio.
  assert.equal(textoDeCelda('consultorio', libre, []), 'CONS 02')
  assert.equal(textoDeCelda('documento', casillaDesdeSlot(LLAMADO), []), '•••4321')
})

test('sin slots la foto no sirve', () => {
  assert.equal(fotoDesdeElBackend({ settings: {} }, CONFIGURACION_INICIAL), null)
  assert.equal(fotoDesdeElBackend(null, CONFIGURACION_INICIAL), null)
})

test('ticket.called trae los datos del paciente solo si vienen, y exige el codigo', () => {
  const mensaje = interpretarMensajeDelCanal(JSON.stringify({ type: 'ticket.called', slot: LLAMADO, repeated: true }))
  assert.equal(mensaje.tipo, 'evento')
  assert.equal(mensaje.evento.tipo, 'turno.llamado')
  assert.equal(mensaje.evento.repetido, true)
  assert.equal(mensaje.evento.casilla.documentoParcial, '4321')
  assert.equal(mensaje.evento.casilla.programa, 'PYM')
  assert.equal(interpretarMensajeDelCanal(JSON.stringify({ type: 'ticket.called', slot: LIBRE })), null)
})

const AJUSTES = {
  columns: [
    { field: 'patient', title: 'Paciente', active: false },
    { field: 'service', title: 'Servicio', active: true, show: 'program', showByOffice: { 'of-1': 'service', 'of-2': 'programOrSpecialty' } },
    { field: 'office', title: 'N.º', active: true, serviceIcon: true },
    { field: 'document', title: 'Documento', active: true },
  ],
  abbreviations: [{ name: 'CONSULTA EXTERNA', short: 'C. EXT.' }],
  background: '',
  version: 7,
  fields: [],
}

test('los ajustes traen todas las columnas, con muestra, excepciones e icono', () => {
  const ajustes = ajustesDeCarteleraDesdeElBackend(AJUSTES)
  assert.equal(ajustes.version, 7)
  assert.equal(ajustes.fondo, '')
  assert.deepEqual(ajustes.abreviaturas, [{ nombre: 'CONSULTA EXTERNA', abreviatura: 'C. EXT.' }])
  assert.deepEqual(ajustes.columnas, [
    { campo: 'paciente', titulo: 'Paciente', activa: false },
    { campo: 'especialidad', titulo: 'Servicio', activa: true, muestra: 'programa', muestraPorConsultorio: { 'of-1': 'servicio', 'of-2': 'programaOEspecialidad' } },
    { campo: 'consultorio', titulo: 'N.º', activa: true, iconoDelServicio: true },
    { campo: 'documento', titulo: 'Documento', activa: true },
  ])
})

test('el PUT manda todo junto, ida y vuelta sin perder nada', () => {
  const ajustes = ajustesDeCarteleraDesdeElBackend(AJUSTES)
  const cuerpo = cuerpoDeAjustesDeCartelera({ ...ajustes, fondo: 'ninguno' })
  assert.deepEqual(cuerpo.columns, AJUSTES.columns)
  assert.deepEqual(cuerpo.abbreviations, AJUSTES.abbreviations)
  assert.equal(cuerpo.background, 'none')
  assert.equal(cuerpo.version, 7)
})

test('las columnas desconocidas o repetidas se descartan; el titulo vacio toma el de fabrica', () => {
  const columnas = columnasDesdeElBackend([
    { field: 'otra', title: 'X', active: true },
    { field: 'code', title: '', active: true },
    { field: 'code', title: 'Turno 2', active: true },
  ])
  assert.deepEqual(columnas, [{ campo: 'turno', titulo: 'Turno', activa: true }])
  assert.deepEqual(columnasParaElBackend(columnas), [{ field: 'code', title: 'Turno', active: true }])
})
