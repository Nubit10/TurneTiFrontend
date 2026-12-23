// Filtros de la pantalla Consultorios: buscar y elegir servicio.
//
// Lo que importa: se busca sin tildes ni mayusculas en el nombre del
// consultorio, en su servicio y en los medicos que lo ocupan hoy en cualquier
// jornada; el servicio deja solo sus consultorios ("Cualquier fila por orden de llegada" = los
// que no tienen servicio); sin filtro salen todos en el orden recibido; y la
// lista de servicios ofrece solo los activos que tienen consultorios.
import assert from 'node:assert/strict'
import test from 'node:test'

const { filtrarConsultorios, opcionesDeServicio, NOMBRE_SIN_SERVICIO, VENTANILLA_GENERAL, FILTRO_VACIO, hayFiltro } = await import(
  '@/lib/turnos/filtro-de-consultorios'
)

const servicios = [
  { id: 's1', nombre: 'Consulta externa', activo: true },
  { id: 's2', nombre: 'Odontología', activo: true },
  { id: 's3', nombre: 'Laboratorio', activo: true },
  { id: 's4', nombre: 'Vacunación', activo: false },
]
const nombreServicio = (id) => (id ? servicios.find((s) => s.id === id)?.nombre ?? '' : NOMBRE_SIN_SERVICIO)

const modulos = [
  { id: 'm1', nombre: 'Consultorio 1', servicioId: 's1' },
  { id: 'm2', nombre: 'Consultorio 2', servicioId: 's1' },
  { id: 'm3', nombre: 'Odonto 1', servicioId: 's2' },
  { id: 'm4', nombre: 'Ventanilla 1', servicioId: null },
  { id: 'm5', nombre: 'Vacunas', servicioId: 's4' },
]
const ocupantes = [
  { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ángela Pérez', jornada: 'MANANA' },
  { moduloId: 'm2', profesionalId: 'p2', nombre: 'Dagoberto Paternina', jornada: 'TARDE' },
]

const filtrar = (filtro) => filtrarConsultorios(modulos, filtro, { nombreServicio, ocupantes }).map((m) => m.id)

test('sin filtro salen todos en el orden recibido', () => {
  assert.deepEqual(filtrar(FILTRO_VACIO), ['m1', 'm2', 'm3', 'm4', 'm5'])
  assert.equal(hayFiltro(FILTRO_VACIO), false)
  assert.equal(hayFiltro({ texto: '  ', servicioId: '' }), false)
})

test('busca por nombre del consultorio sin tildes ni mayusculas', () => {
  assert.deepEqual(filtrar({ texto: 'odonto', servicioId: '' }), ['m3'])
  assert.deepEqual(filtrar({ texto: '  CONSULTORIO 2 ', servicioId: '' }), ['m2'])
})

test('busca por el servicio del consultorio, tambien el que no tiene servicio', () => {
  assert.deepEqual(filtrar({ texto: 'odontologia', servicioId: '' }), ['m3'])
  assert.deepEqual(filtrar({ texto: 'orden de llegada', servicioId: '' }), ['m4'])
})

test('busca por el medico que lo ocupa hoy en cualquier jornada', () => {
  assert.deepEqual(filtrar({ texto: 'angela', servicioId: '' }), ['m1'])
  assert.deepEqual(filtrar({ texto: 'PATERNINA', servicioId: '' }), ['m2'])
})

test('el servicio deja solo sus consultorios; ventanilla general, los que no tienen servicio', () => {
  assert.deepEqual(filtrar({ texto: '', servicioId: 's1' }), ['m1', 'm2'])
  assert.deepEqual(filtrar({ texto: '', servicioId: VENTANILLA_GENERAL }), ['m4'])
  assert.equal(hayFiltro({ texto: '', servicioId: 's1' }), true)
})

test('busqueda y servicio se combinan; si nada coincide la lista queda vacia', () => {
  assert.deepEqual(filtrar({ texto: 'paternina', servicioId: 's1' }), ['m2'])
  assert.deepEqual(filtrar({ texto: 'paternina', servicioId: 's2' }), [])
  assert.deepEqual(filtrar({ texto: 'nadie se llama asi', servicioId: '' }), [])
})

test('la lista ofrece los servicios activos con consultorios y ventanilla general si hay modulos sin servicio', () => {
  assert.deepEqual(opcionesDeServicio(modulos, servicios), [
    { valor: 's1', nombre: 'Consulta externa' },
    { valor: 's2', nombre: 'Odontología' },
    { valor: VENTANILLA_GENERAL, nombre: NOMBRE_SIN_SERVICIO },
  ])
})

test('sin modulos sin servicio no se ofrece ventanilla general', () => {
  const soloConServicio = modulos.filter((m) => m.servicioId)
  assert.deepEqual(
    opcionesDeServicio(soloConServicio, servicios).map((o) => o.valor),
    ['s1', 's2'],
  )
})
