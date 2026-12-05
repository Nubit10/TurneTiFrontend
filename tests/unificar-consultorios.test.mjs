// Consultorios repetidos: Salud Plus escribe el mismo consultorio de varias
// formas y la carga creaba uno por cada forma. Decision del hospital: un
// consultorio es servicio + numero; PYM y CRONICOS son el mismo consultorio
// fisico de su numero. Sin numero, queda aparte.
import assert from 'node:assert/strict'
import test from 'node:test'

const { gruposDeDuplicados, choquesAlUnificar, motivoQueImpideUnificar, esNombreCanonico } = await import(
  '@/lib/turnos/unificar-consultorios'
)

const CE = 'serv-ce'
const OD = 'serv-od'
let id = 0
const modulo = (nombre, servicioId, cambios = {}) => ({ id: `m${++id}`, nombre, servicioId, activo: true, numero: null, uso: 0, ...cambios })

const REPETIDOS = [
  modulo('CONS 01- CONSULTA EXTERNA', CE),
  modulo('Consultorio 01', CE),
  modulo('CONSL 01 _CRONICOS', CE),
  modulo('CONS 03- CONSULTA EXTERNA', CE),
  modulo('CONS 03- PYM', CE),
  modulo('Consultorio 03', CE),
  modulo('CONS 01 - PYM ODONTOLOGIA', OD),
  modulo('CONS 01- ODONTOLOGIA', OD),
  modulo('CONS 02 - ODONTOLOGIA PYM', OD, { uso: 1 }),
  modulo('CONS 02 - PYM ODONTOLOGIA', OD, { uso: 5 }),
  modulo('CONSULTORIO 02 - ODONTOLOGIA', OD),
  modulo('CONS 03- PYM ONDONTOLOGIA', OD),
  modulo('CONSULTORIO 03 ODONTOLOGIA', OD),
  modulo('FISIOTERAPIA', CE),
  modulo('FISIOTERAPIA 2DO PISO', CE),
]

const nombres = (grupo) => [grupo.principal.nombre, ...grupo.duplicados.map((d) => d.nombre)].sort()
const grupoDe = (grupos, servicioId, numero) => grupos.find((g) => g.servicioId === servicioId && g.numero === numero)

test('agrupa por servicio + numero, con PYM, CRONICOS y el typo ONDONTOLOGIA', () => {
  const grupos = gruposDeDuplicados(REPETIDOS)
  assert.equal(grupos.length, 5)
  assert.deepEqual(nombres(grupoDe(grupos, CE, 1)), ['CONS 01- CONSULTA EXTERNA', 'CONSL 01 _CRONICOS', 'Consultorio 01'])
  assert.deepEqual(nombres(grupoDe(grupos, CE, 3)), ['CONS 03- CONSULTA EXTERNA', 'CONS 03- PYM', 'Consultorio 03'])
  assert.deepEqual(nombres(grupoDe(grupos, OD, 1)), ['CONS 01 - PYM ODONTOLOGIA', 'CONS 01- ODONTOLOGIA'])
  assert.deepEqual(nombres(grupoDe(grupos, OD, 2)), [
    'CONS 02 - ODONTOLOGIA PYM',
    'CONS 02 - PYM ODONTOLOGIA',
    'CONSULTORIO 02 - ODONTOLOGIA',
  ])
  assert.deepEqual(nombres(grupoDe(grupos, OD, 3)), ['CONS 03- PYM ONDONTOLOGIA', 'CONSULTORIO 03 ODONTOLOGIA'])
})

test('sin numero no se agrupa: FISIOTERAPIA queda aparte', () => {
  const grupos = gruposDeDuplicados(REPETIDOS)
  assert.ok(grupos.every((g) => ![g.principal, ...g.duplicados].some((m) => m.nombre.startsWith('FISIOTERAPIA'))))
})

test('mismo numero en otro servicio no es el mismo consultorio', () => {
  const grupos = gruposDeDuplicados([modulo('CONS 01- CONSULTA EXTERNA', CE), modulo('CONS 01- ODONTOLOGIA', OD)])
  assert.equal(grupos.length, 0)
})

test('los inactivos no entran en la agrupacion', () => {
  const grupos = gruposDeDuplicados([modulo('CONS 05- CONSULTA EXTERNA', CE), modulo('Consultorio 05', CE, { activo: false })])
  assert.equal(grupos.length, 0)
})

test('el numero puesto a mano manda sobre el del nombre', () => {
  const grupos = gruposDeDuplicados([modulo('CONS 07- CONSULTA EXTERNA', CE), modulo('SALA ROJA', CE, { numero: 7 })])
  assert.equal(grupos.length, 1)
})

test('principal sugerido: el de nombre canonico "CONS NN - SERVICIO"; entre canonicos, el de mas uso', () => {
  const grupos = gruposDeDuplicados(REPETIDOS)
  assert.equal(grupoDe(grupos, OD, 1).principal.nombre, 'CONS 01 - PYM ODONTOLOGIA')
  assert.equal(grupoDe(grupos, OD, 2).principal.nombre, 'CONS 02 - PYM ODONTOLOGIA')
})

test('principal sugerido sin canonico: el de mas uso', () => {
  const grupos = gruposDeDuplicados([modulo('Consultorio 09', CE, { uso: 1 }), modulo('CONS 09- CONSULTA EXTERNA', CE, { uso: 4 })])
  assert.equal(grupos[0].principal.nombre, 'CONS 09- CONSULTA EXTERNA')
})

test('nombre canonico', () => {
  assert.equal(esNombreCanonico('CONS 01 - PYM ODONTOLOGIA'), true)
  assert.equal(esNombreCanonico('CONS 01- ODONTOLOGIA'), false)
  assert.equal(esNombreCanonico('Consultorio 01'), false)
})

test('aviso de choque: dos medicos de consultorios distintos con jornadas que se cruzan', () => {
  const choques = choquesAlUnificar([
    { nombre: 'DRA MANANA', jornada: 'MANANA', moduloId: 'a' },
    { nombre: 'DR TARDE', jornada: 'TARDE', moduloId: 'b' },
    { nombre: 'DR COMPLETA', jornada: 'COMPLETA', moduloId: 'c' },
  ])
  assert.deepEqual(choques, [
    { medicos: ['DRA MANANA', 'DR COMPLETA'] },
    { medicos: ['DR TARDE', 'DR COMPLETA'] },
  ])
})

test('sin choque si mañana y tarde, o si ya compartian consultorio', () => {
  assert.deepEqual(
    choquesAlUnificar([
      { nombre: 'A', jornada: 'MANANA', moduloId: 'a' },
      { nombre: 'B', jornada: 'TARDE', moduloId: 'b' },
      { nombre: 'C', jornada: 'MANANA', moduloId: 'a' },
    ]),
    [],
  )
})

test('no se unifica: sin duplicados, principal repetido, inactivo o de otro grupo', () => {
  const [a, b] = [modulo('CONS 04- CONSULTA EXTERNA', CE), modulo('Consultorio 04', CE)]
  assert.equal(motivoQueImpideUnificar(a, [b]), null)
  assert.match(motivoQueImpideUnificar(a, []), /al menos un/)
  assert.match(motivoQueImpideUnificar(a, [a]), /principal/)
  assert.match(motivoQueImpideUnificar(a, [{ ...b, activo: false }]), /activo/)
  assert.match(motivoQueImpideUnificar(a, [modulo('Consultorio 05', CE)]), /mismo servicio y numero/)
  assert.match(motivoQueImpideUnificar(a, [modulo('FISIOTERAPIA', CE)]), /mismo servicio y numero/)
})

test('el principal sugerido se rotula bien en el televisor: lugar y numero', async () => {
  const { partesDeConsultorio } = await import('@/lib/turnos/nombre-consultorio')
  assert.deepEqual(partesDeConsultorio('CONS 01 - CONSULTA EXTERNA', 'CONSULTA EXTERNA'), { lugar: 'CONSULTA EXTERNA', numero: '1' })
  assert.deepEqual(partesDeConsultorio('CONS 02 - PYM ODONTOLOGIA', 'ODONTOLOGIA'), { lugar: 'ODONTOLOGIA PYM', numero: '2' })
  assert.deepEqual(partesDeConsultorio('CONSL 01 _CRONICOS', 'CONSULTA EXTERNA'), { lugar: 'CONSULTA EXTERNA', numero: '1' })
})
