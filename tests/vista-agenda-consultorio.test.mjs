// Lo que el doctor ve de su lista con el buscador o un filtro puestos.
//
// La busqueda y el filtro son de la pantalla y las recargas no los borran. Con
// texto escrito, o con "atendidos" apretado, un paciente recien llegado entraba
// al contador "en espera" pero no a la lista: el doctor creia que no habia
// llegado. Los pacientes EN ESPERA (los que puede llamar) se ven siempre, y la
// vista vuelve a "todos" en cuanto el doctor llama o cierra a un paciente.
import assert from 'node:assert/strict'
import test from 'node:test'

const { enEsperaFueraDeLaVista, vistaTrasCambioDeTurno, VISTA_COMPLETA } = await import('@/lib/consultorio/vista-agenda')

const item = (citaId, nombrePaciente, estado, extra = {}) => ({
  citaId,
  turnoId: estado === 'PROGRAMADA' ? null : `t-${citaId}`,
  documentoPaciente: `10${citaId}`,
  nombrePaciente,
  horaCita: '2026-10-26T12:00:00.000Z',
  estado,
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
  item('1', 'Maria Lopez', 'EN_ESPERA'),
  item('2', 'Pedro Recien Llegado', 'EN_ESPERA'),
  item('3', 'Maria Atendida', 'ATENDIDA'),
  item('4', 'Luis En Atencion', 'LLAMADO'),
  item('5', 'Rosa Sin Llegar', 'PROGRAMADA'),
]

const ids = (items) => items.map((i) => i.citaId)

// Pedido del hospital (nov. 2026): con texto escrito salen SOLO los que
// coinciden. El bloque de los que esperan fuera queda para el filtro.
test('con busqueda, solo salen los que coinciden: nadie aparte "fuera de la vista"', () => {
  assert.deepEqual(enEsperaFueraDeLaVista(AGENDA, { filtro: 'todos', busqueda: 'maria' }), [])
  assert.deepEqual(enEsperaFueraDeLaVista(AGENDA, { filtro: 'atendidos', busqueda: 'zzz' }), [], 'el texto manda sobre el filtro')
})

test('con el filtro "atendidos", todos los que esperan siguen a la vista', () => {
  assert.deepEqual(ids(enEsperaFueraDeLaVista(AGENDA, { filtro: 'atendidos', busqueda: '' })), ['1', '2'])
})

test('sin busqueda y sin filtro, o filtrando "en espera", no hay nadie fuera de la vista', () => {
  assert.deepEqual(enEsperaFueraDeLaVista(AGENDA, { filtro: 'todos', busqueda: '' }), [])
  assert.deepEqual(enEsperaFueraDeLaVista(AGENDA, { filtro: 'espera', busqueda: '   ' }), [])
})

test('solo cuentan los que el doctor puede llamar: ni el que no ha llegado ni el que ya entro', () => {
  const fuera = enEsperaFueraDeLaVista(AGENDA, { filtro: 'atendidos', busqueda: '' })
  assert.deepEqual(ids(fuera), ['1', '2'])
})

test('al llamar a otro paciente la busqueda y el filtro se limpian', () => {
  const puesta = { filtro: 'atendidos', busqueda: 'maria', turnoActualId: 't-4' }
  assert.deepEqual(vistaTrasCambioDeTurno(puesta, 't-1'), { ...VISTA_COMPLETA, turnoActualId: 't-1' })
})

test('al cerrar la atencion (ya no hay paciente) tambien se limpian', () => {
  const puesta = { filtro: 'espera', busqueda: 'pedro', turnoActualId: 't-4' }
  assert.deepEqual(vistaTrasCambioDeTurno(puesta, null), { ...VISTA_COMPLETA, turnoActualId: null })
})

test('mientras el paciente en atencion no cambia, la vista del doctor se respeta', () => {
  const puesta = { filtro: 'atendidos', busqueda: 'maria', turnoActualId: 't-4' }
  assert.equal(vistaTrasCambioDeTurno(puesta, 't-4'), puesta)
})

// --- Una sola fila desplegada a la vez (QA, nov. 2026) ---

const { alternarDesplegada, conFiltro, conBusqueda } = await import('@/lib/consultorio/vista-agenda')

test('tocar una fila la despliega, tocar otra cambia a esa y tocarla otra vez la pliega', () => {
  const una = alternarDesplegada(VISTA_COMPLETA, 'c1')
  assert.equal(una.desplegada, 'c1')
  assert.equal(alternarDesplegada(una, 'c2').desplegada, 'c2', 'nunca dos a la vez')
  assert.equal(alternarDesplegada(una, 'c1').desplegada, null)
})

test('buscar, filtrar o cambiar de paciente en atencion pliega la fila desplegada', () => {
  const abierta = { ...VISTA_COMPLETA, desplegada: 'c1', turnoActualId: 't-4' }
  assert.equal(conBusqueda(abierta, 'maria').desplegada, null)
  assert.equal(conBusqueda(abierta, 'maria').busqueda, 'maria')
  assert.equal(conFiltro(abierta, 'espera').desplegada, null)
  assert.equal(conFiltro(abierta, 'espera').filtro, 'espera')
  assert.equal(vistaTrasCambioDeTurno(abierta, 't-1').desplegada, null)
})
