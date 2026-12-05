// El buscador de pacientes del consultorio: filtra la agenda ya cargada, sin
// pedir nada al servidor, por nombre o documento y sin distinguir tildes ni
// mayusculas. Agrupa por lo que el doctor puede hacer con cada paciente.
import assert from 'node:assert/strict'
import test from 'node:test'

const { buscarEnAgenda } = await import('@/lib/consultorio/buscador-agenda')

const item = (citaId, extra = {}) => ({
  citaId,
  turnoId: `t-${citaId}`,
  documentoPaciente: '1067890123',
  nombrePaciente: 'Paciente',
  horaCita: '2026-10-26T12:00:00.000Z',
  estado: 'EN_ESPERA',
  codigo: null,
  vecesLlamado: 0,
  cierreAutomatico: false,
  horaLlegada: null,
  puestoEnFila: null,
  prioridad: 'NORMAL',
  horaPrimerLlamado: null,
  llegoTarde: false,
  recuperable: false,
  ...extra,
})

const AGENDA = [
  item('1', { nombrePaciente: 'José Ángel Pérez', estado: 'LLAMADO', documentoPaciente: '111' }),
  item('2', { nombrePaciente: 'Maria Perez', estado: 'EN_ESPERA', puestoEnFila: 2, documentoPaciente: '222' }),
  item('3', { nombrePaciente: 'Pedro Pérez', estado: 'AUSENTE', recuperable: true, documentoPaciente: '333' }),
  item('4', { nombrePaciente: 'Ana Perez', estado: 'ATENDIDA', cierreAutomatico: true, recuperable: true, documentoPaciente: '444' }),
  item('5', { nombrePaciente: 'Luis Perez', estado: 'ATENDIDA', documentoPaciente: '555' }),
  item('6', { nombrePaciente: 'Rosa Perez', estado: 'PROGRAMADA', turnoId: null, documentoPaciente: '1.067.890.999' }),
]

test('sin tildes ni mayusculas: "PEREZ" encuentra a todos los Pérez, agrupados y sin duplicados', () => {
  const grupos = buscarEnAgenda(AGENDA, 'PEREZ')
  assert.deepEqual(
    grupos.map((g) => [g.grupo, g.items.map((i) => i.citaId)]),
    [
      ['EN_ATENCION', ['1']],
      ['EN_ESPERA', ['2']],
      ['SIN_RESPUESTA', ['3', '4']],
      ['ATENDIDO', ['5']],
      ['NO_HA_LLEGADO', ['6']],
    ],
  )
  const todos = grupos.flatMap((g) => g.items.map((i) => i.citaId))
  assert.equal(new Set(todos).size, todos.length)
})

test('busca por nombre con tildes escritas o no', () => {
  assert.deepEqual(buscarEnAgenda(AGENDA, 'jose angel').flatMap((g) => g.items.map((i) => i.citaId)), ['1'])
  assert.deepEqual(buscarEnAgenda(AGENDA, 'Ángel').flatMap((g) => g.items.map((i) => i.citaId)), ['1'])
})

test('busca por documento, escrito con o sin puntos', () => {
  assert.deepEqual(buscarEnAgenda(AGENDA, '1.067.890.9').flatMap((g) => g.items.map((i) => i.citaId)), ['6'])
  assert.deepEqual(buscarEnAgenda(AGENDA, '333').flatMap((g) => g.items.map((i) => i.citaId)), ['3'])
})

test('sin texto o sin coincidencias no devuelve grupos', () => {
  assert.deepEqual(buscarEnAgenda(AGENDA, '   '), [])
  assert.deepEqual(buscarEnAgenda(AGENDA, 'zzz'), [])
})
