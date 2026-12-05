// Orden unico de consultorios en todas las listas del admin y de Citas.
//
// Primero Consulta externa, luego los demas servicios en orden alfabetico y
// al final Odontologia (con "ODONTOLOGIA PYM" dentro). Dentro del grupo por
// numero de consultorio; los sin numero al final de su grupo, por nombre.
import assert from 'node:assert/strict'
import test from 'node:test'

const { compararConsultorios, compararPorJornadaYConsultorio, coincideConJornada } = await import(
  '@/lib/turnos/orden-consultorios'
)

const c = (servicio, nombre, numero) => ({ servicio, nombre, numero })
const nombres = (lista) => lista.map((x) => x.nombre)

test('consulta externa primero, los demas por nombre de servicio y odontologia al final', () => {
  const lista = [
    c('ODONTOLOGIA', 'CONS 02 - ODONTOLOGIA'),
    c('Pediatria', 'CONS 01 - PEDIATRIA'),
    c('CONSULTA EXTERNA', 'CONS 02 - CONSULTA EXTERNA'),
    c('Ginecología', 'CONS 05 - GINECOLOGIA'),
    c('consulta externa', 'CONS 01- CONSULTA EXTERNA'),
  ]
  assert.deepEqual(nombres(lista.sort(compararConsultorios)), [
    'CONS 01- CONSULTA EXTERNA',
    'CONS 02 - CONSULTA EXTERNA',
    'CONS 05 - GINECOLOGIA',
    'CONS 01 - PEDIATRIA',
    'CONS 02 - ODONTOLOGIA',
  ])
})

test('ODONTOLOGIA PYM cuenta como odontologia y se ordena por numero con ella', () => {
  const lista = [
    c('ODONTOLOGIA PYM', 'CONS 03 - ODONTOLOGIA PYM'),
    c('Odontología', 'CONS 01 - ODONTOLOGIA'),
    c('Urgencias', 'URGENCIAS'),
    c('ODONTOLOGIA', 'CONS 02 - ODONTOLOGIA'),
  ]
  assert.deepEqual(nombres(lista.sort(compararConsultorios)), [
    'URGENCIAS',
    'CONS 01 - ODONTOLOGIA',
    'CONS 02 - ODONTOLOGIA',
    'CONS 03 - ODONTOLOGIA PYM',
  ])
})

test('por numero y no por texto: el 10 va despues del 9', () => {
  const lista = [c('CONSULTA EXTERNA', 'CONS 10'), c('CONSULTA EXTERNA', 'CONS 9')]
  assert.deepEqual(nombres(lista.sort(compararConsultorios)), ['CONS 9', 'CONS 10'])
})

test('el numero puesto a mano manda sobre el del nombre', () => {
  const lista = [c('CONSULTA EXTERNA', 'CONS 01', 7), c('CONSULTA EXTERNA', 'CONS 05')]
  assert.deepEqual(nombres(lista.sort(compararConsultorios)), ['CONS 05', 'CONS 01'])
})

test('los sin numero van al final de su grupo, por nombre; sin consultorio al ultimo', () => {
  const lista = [
    c('CONSULTA EXTERNA', null),
    c('CONSULTA EXTERNA', 'TRIAGE'),
    c('CONSULTA EXTERNA', 'CONS 03'),
    c('CONSULTA EXTERNA', 'PROCEDIMIENTOS'),
    c('Pediatria', 'CONS 01'),
  ]
  assert.deepEqual(nombres(lista.sort(compararConsultorios)), [
    'CONS 03',
    'PROCEDIMIENTOS',
    'TRIAGE',
    null,
    'CONS 01',
  ])
})

test('por jornada Mañana, Completa, Tarde y sin jornada al final; dentro por consultorio', () => {
  const m = (id, jornada, nombre) => ({ id, jornada, consultorio: c('CONSULTA EXTERNA', nombre) })
  const lista = [
    m('sin', null, 'CONS 01'),
    m('tarde', 'TARDE', 'CONS 01'),
    m('completa', 'COMPLETA', 'CONS 01'),
    m('manana2', 'MANANA', 'CONS 02'),
    m('manana1', 'MANANA', 'CONS 01'),
  ]
  const orden = lista.sort((a, b) => compararPorJornadaYConsultorio(a, b)).map((x) => x.id)
  assert.deepEqual(orden, ['manana1', 'manana2', 'completa', 'tarde', 'sin'])
})

test('filtro de jornada: Mañana y Tarde incluyen a los de dia completo; Completa solo a ellos', () => {
  assert.equal(coincideConJornada('MANANA', 'MANANA'), true)
  assert.equal(coincideConJornada('COMPLETA', 'MANANA'), true)
  assert.equal(coincideConJornada('TARDE', 'MANANA'), false)
  assert.equal(coincideConJornada('COMPLETA', 'TARDE'), true)
  assert.equal(coincideConJornada('MANANA', 'TARDE'), false)
  assert.equal(coincideConJornada('COMPLETA', 'COMPLETA'), true)
  assert.equal(coincideConJornada('MANANA', 'COMPLETA'), false)
  assert.equal(coincideConJornada(null, 'MANANA'), false)
})

test('sin filtro de jornada pasan todos, tengan jornada o no', () => {
  assert.equal(coincideConJornada(null, ''), true)
  assert.equal(coincideConJornada('TARDE', ''), true)
})

test('los medicos se ordenan por su consultorio y, en el mismo, por nombre', async () => {
  const { compararMedicosPorConsultorio } = await import('@/lib/turnos/orden-consultorios')
  const catalogo = {
    servicios: [
      { id: 'odo', nombre: 'ODONTOLOGIA' },
      { id: 'ce', nombre: 'CONSULTA EXTERNA' },
    ],
    modulos: [
      { id: 'm1', nombre: 'CONS 02 - ODONTOLOGIA' },
      { id: 'm2', nombre: 'CONS 02 - CONSULTA EXTERNA' },
      { id: 'm3', nombre: 'CONS 01 - CONSULTA EXTERNA' },
    ],
  }
  const medicos = [
    { nombre: 'ANA', servicioId: 'odo', moduloId: 'm1' },
    { nombre: 'LUIS', servicioId: 'ce', moduloId: 'm2' },
    { nombre: 'BETO', servicioId: 'ce', moduloId: null },
    { nombre: 'CARLA', servicioId: 'ce', moduloId: 'm3' },
    { nombre: 'ABEL', servicioId: 'ce', moduloId: 'm2' },
  ]
  const orden = medicos.sort(compararMedicosPorConsultorio(catalogo)).map((m) => m.nombre)
  assert.deepEqual(orden, ['CARLA', 'ABEL', 'LUIS', 'BETO', 'ANA'])
})

test('los modulos del admin salen en el orden del hospital y no por nombre', async () => {
  const { ordenarModulos } = await import('@/lib/turnos/orden-consultorios')
  const servicios = [
    { id: 'odo', nombre: 'ODONTOLOGIA PYM' },
    { id: 'ce', nombre: 'CONSULTA EXTERNA' },
  ]
  const modulos = [
    { id: 'a', nombre: 'CONS 02 - ODONTOLOGIA PYM', servicioId: 'odo' },
    { id: 'b', nombre: 'CONS 02 - CONSULTA EXTERNA', servicioId: 'ce' },
    { id: 'c', nombre: 'CONS 01 - ODONTOLOGIA PYM', servicioId: 'odo' },
    { id: 'd', nombre: 'CONS 10 - CONSULTA EXTERNA', servicioId: 'ce' },
  ]
  assert.deepEqual(ordenarModulos(modulos, servicios).map((m) => m.id), ['b', 'd', 'c', 'a'])
  assert.deepEqual(modulos.map((m) => m.id), ['a', 'b', 'c', 'd'], 'no muta la lista original')
})

test('Profesionales: por jornada de hoy y luego por consultorio, sin jornada al final', async () => {
  const { ordenarPorJornadaYConsultorio } = await import('@/lib/turnos/orden-consultorios')
  const catalogo = {
    servicios: [
      { id: 'odo', nombre: 'ODONTOLOGIA' },
      { id: 'ce', nombre: 'CONSULTA EXTERNA' },
    ],
    modulos: [
      { id: 'o1', nombre: 'CONS 01 - ODONTOLOGIA' },
      { id: 'c2', nombre: 'CONS 02 - CONSULTA EXTERNA' },
      { id: 'c1', nombre: 'CONS 01 - CONSULTA EXTERNA' },
    ],
  }
  const jornadas = { a: 'TARDE', b: 'MANANA', c: 'MANANA', d: 'COMPLETA', e: null }
  const medicos = [
    { id: 'e', nombre: 'E', servicioId: 'ce', moduloId: 'c1' },
    { id: 'a', nombre: 'A', servicioId: 'ce', moduloId: 'c1' },
    { id: 'b', nombre: 'B', servicioId: 'odo', moduloId: 'o1' },
    { id: 'c', nombre: 'C', servicioId: 'ce', moduloId: 'c2' },
    { id: 'd', nombre: 'D', servicioId: 'ce', moduloId: 'c1' },
  ]
  const orden = ordenarPorJornadaYConsultorio(medicos, (id) => jornadas[id], catalogo).map((m) => m.id)
  assert.deepEqual(orden, ['c', 'b', 'd', 'a', 'e'])
})

test('PIN: arriba los que tienen agenda hoy por consultorio; abajo los demas por nombre', async () => {
  const { ordenarConAgendaPrimero } = await import('@/lib/turnos/orden-consultorios')
  const catalogo = {
    servicios: [
      { id: 'odo', nombre: 'ODONTOLOGIA PYM' },
      { id: 'ce', nombre: 'CONSULTA EXTERNA' },
    ],
    modulos: [
      { id: 'o1', nombre: 'CONS 01 - ODONTOLOGIA PYM' },
      { id: 'c3', nombre: 'CONS 03 - CONSULTA EXTERNA' },
      { id: 'c1', nombre: 'CONS 01 - CONSULTA EXTERNA' },
    ],
  }
  const conAgenda = new Set(['zoe', 'ana', 'odo'])
  const medicos = [
    { id: 'beto', nombre: 'BETO', servicioId: 'ce', moduloId: 'c1' },
    { id: 'odo', nombre: 'ODILIA', servicioId: 'odo', moduloId: 'o1' },
    { id: 'zoe', nombre: 'ZOE', servicioId: 'ce', moduloId: 'c1' },
    { id: 'alba', nombre: 'ALBA', servicioId: 'odo', moduloId: 'o1' },
    { id: 'ana', nombre: 'ANA', servicioId: 'ce', moduloId: 'c3' },
  ]
  const orden = ordenarConAgendaPrimero(medicos, (id) => conAgenda.has(id), catalogo).map((m) => m.id)
  assert.deepEqual(orden, ['zoe', 'ana', 'odo', 'alba', 'beto'])
})

test('el selector de servicio de Citas va en el orden del hospital: Consulta externa, los demas, Odontologia', async () => {
  const { compararServicios } = await import('@/lib/turnos/orden-consultorios')
  const nombres = ['ODONTOLOGIA', 'PEDIATRIA', 'CONSULTA EXTERNA', 'GINECOLOGIA', 'ODONTOLOGIA PYM']
  assert.deepEqual([...nombres].sort(compararServicios), [
    'CONSULTA EXTERNA',
    'GINECOLOGIA',
    'PEDIATRIA',
    'ODONTOLOGIA',
    'ODONTOLOGIA PYM',
  ])
})
