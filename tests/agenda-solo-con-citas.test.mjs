// La agenda del dia muestra SOLO a los medicos con citas en el dia y jornada
// que se miran.
//
// Decision del hospital: el interruptor "Mostrar N sin citas" se quito. Un
// medico que no trae citas en el reporte ese dia no aparece en Citas, asi que
// el resumen tampoco lo cuenta: habla solo de quienes atienden.
import assert from 'node:assert/strict'
import test from 'node:test'

const { jornadasSoloConCitas, resumenDeCitas } = await import('@/lib/citas/agenda-del-dia')

const columna = (profesionalId, citas) => ({
  profesionalId,
  profesionalNombre: `DR. ${profesionalId.toUpperCase()}`,
  servicioNombre: 'Medicina general',
  moduloNombre: null,
  citas,
})

const bloque = (jornada, columnas) => ({
  jornada,
  etiqueta: jornada,
  desde: '07:00',
  hasta: '08:00',
  filas: [{ hora: '07:00', agendable: true }],
  columnas,
  citas: {},
})

const BLOQUES = [
  bloque('MANANA', [columna('ana', 2), columna('beto', 0)]),
  bloque('TARDE', [columna('ana', 1), columna('caro', 0), columna('dani', 4)]),
]

test('cada jornada deja solo a los medicos que tienen citas en ella', () => {
  assert.deepEqual(
    jornadasSoloConCitas(BLOQUES).map((b) => [b.jornada, b.columnas.map((c) => c.profesionalId)]),
    [
      ['MANANA', ['ana']],
      ['TARDE', ['ana', 'dani']],
    ],
  )
})

test('filtrar no toca el horario original: la jornada sigue con sus filas y su rango', () => {
  const [manana] = jornadasSoloConCitas(BLOQUES)

  assert.equal(manana.desde, '07:00')
  assert.equal(manana.filas.length, 1)
  assert.equal(BLOQUES[0].columnas.length, 2)
})

test('el resumen cuenta citas y medicos que atienden, una vez cada medico de dia completo', () => {
  assert.deepEqual(resumenDeCitas(BLOQUES), { citas: 7, medicos: 2, atendidas: 0 })
})

test('un dia sin citas da un resumen en cero y jornadas vacias, no el catalogo entero', () => {
  const vacio = BLOQUES.map((b) => ({ ...b, columnas: b.columnas.map((c) => ({ ...c, citas: 0 })) }))

  assert.deepEqual(resumenDeCitas(vacio), { citas: 0, medicos: 0, atendidas: 0 })
  assert.deepEqual(
    jornadasSoloConCitas(vacio).map((b) => b.columnas.length),
    [0, 0],
  )
})

// --- Buscar a un medico sin citas ---
//
// Decision del hospital: sin buscar, solo los que tienen citas. Escribiendo en
// el buscador aparecen tambien los medicos activos SIN citas que coinciden,
// para poder agendarles a mano. El filtro de servicio solo no los trae.

const { jornadasVisibles, jornadasDondeCoincide } = await import('@/lib/citas/agenda-del-dia')

const nombres = (bloques) => bloques.map((b) => [b.jornada, b.columnas.map((c) => c.profesionalId)])

test('sin texto en el buscador solo salen los medicos con citas', () => {
  assert.deepEqual(nombres(jornadasVisibles(BLOQUES, { texto: '', servicio: '' })), [
    ['MANANA', ['ana']],
    ['TARDE', ['ana', 'dani']],
  ])
})

test('con texto aparece tambien el medico sin citas que coincide, en su jornada', () => {
  assert.deepEqual(nombres(jornadasVisibles(BLOQUES, { texto: 'beto', servicio: '' })), [
    ['MANANA', ['beto']],
    ['TARDE', []],
  ])
})

test('el filtro de servicio solo no trae a los medicos sin citas', () => {
  assert.deepEqual(nombres(jornadasVisibles(BLOQUES, { texto: '', servicio: 'Medicina general' })), [
    ['MANANA', ['ana']],
    ['TARDE', ['ana', 'dani']],
  ])
})

test('se busca tambien por consultorio, sin importar mayusculas', () => {
  const conConsultorio = [bloque('MANANA', [{ ...columna('eva', 0), moduloNombre: 'CONS 03 - ODONTOLOGIA' }])]
  assert.deepEqual(nombres(jornadasVisibles(conConsultorio, { texto: 'odonto', servicio: '' })), [['MANANA', ['eva']]])
})

test('el resumen sigue contando solo a los medicos con citas aunque se vea uno sin citas', () => {
  assert.deepEqual(resumenDeCitas(jornadasVisibles(BLOQUES, { texto: 'dr', servicio: '' })), { citas: 7, medicos: 2, atendidas: 0 })
})

test('se sabe en que jornadas coincide el buscado, para avisar desde la otra pestana', () => {
  assert.deepEqual(jornadasDondeCoincide(BLOQUES, { texto: 'caro', servicio: '' }), ['TARDE'])
  assert.deepEqual(jornadasDondeCoincide(BLOQUES, { texto: 'nadie', servicio: '' }), [])
})
