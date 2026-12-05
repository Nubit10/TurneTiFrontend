// Que hace cada fila de la lista del doctor al tocarla (pedido del hospital,
// nov. 2026): en vez de botones sueltos, toda fila con algo que hacer se toca
// y despliega su panel.
//
//   - En espera: "Llamar".
//   - Sin confirmar (se cerro solo al pasar al siguiente): "Si vino", "No vino"
//     y "Volver a llamar".
//   - No se presento: "¿Quieres volverlo a llamar?".
//   - Atendido a mano: "Ya lo atendiste. ¿Quieres volver a llamarlo?".
//   - Jornada terminada: la fila cerrada se toca igual y dice por que ya no.
import assert from 'node:assert/strict'
import test from 'node:test'

const { accionesDeLaFila } = await import('@/lib/consultorio/acciones-de-la-fila')
const { buscarEnAgenda } = await import('@/lib/consultorio/buscador-agenda')

const item = (estado, extra = {}) => ({
  citaId: `c-${estado}`,
  turnoId: `t-${estado}`,
  nombrePaciente: 'Maria Perez',
  documentoPaciente: '222',
  estado,
  cierreAutomatico: false,
  recuperable: false,
  jornadaTerminoA: null,
  ...extra,
})
const CON_RED = { puedeLlamar: true }
const SIN_RED = { puedeLlamar: false }

test('en espera: la fila se toca y ofrece "Llamar"', () => {
  assert.deepEqual(accionesDeLaFila(item('EN_ESPERA'), CON_RED)?.acciones, ['llamar'])
})

test('en espera sin red, o sin turno: la fila no se toca', () => {
  assert.equal(accionesDeLaFila(item('EN_ESPERA'), SIN_RED), null)
  assert.equal(accionesDeLaFila(item('EN_ESPERA', { turnoId: null }), CON_RED), null)
})

test('sin confirmar: "Si vino", "No vino" y "Volver a llamar"', () => {
  const panel = accionesDeLaFila(item('ATENDIDA', { cierreAutomatico: true, recuperable: true }), CON_RED)
  assert.deepEqual(panel?.acciones, ['confirmar_atendido', 'confirmar_ausente', 'volver_a_llamar'])
})

test('sin confirmar y sin red: se puede confirmar, pero no volver a llamar', () => {
  const panel = accionesDeLaFila(item('ATENDIDA', { cierreAutomatico: true, recuperable: true }), SIN_RED)
  assert.deepEqual(panel?.acciones, ['confirmar_atendido', 'confirmar_ausente'])
})

test('no se presento: pregunta si volverlo a llamar', () => {
  const panel = accionesDeLaFila(item('AUSENTE', { recuperable: true }), CON_RED)
  assert.deepEqual(panel?.acciones, ['volver_a_llamar'])
  assert.equal(panel?.pregunta, '¿Quieres volverlo a llamar?')
})

test('atendido a mano: recuerda que ya lo atendio antes de volver a llamarlo', () => {
  const panel = accionesDeLaFila(item('ATENDIDA', { recuperable: true }), CON_RED)
  assert.deepEqual(panel?.acciones, ['volver_a_llamar'])
  assert.equal(panel?.pregunta, 'Ya lo atendiste. ¿Quieres volver a llamarlo?')
})

test('jornada terminada: la fila cerrada se toca y dice a que hora termino, sin ofrecer rellamar', () => {
  for (const cerrado of [item('AUSENTE'), item('ATENDIDA')]) {
    const panel = accionesDeLaFila({ ...cerrado, jornadaTerminoA: '12:00' }, CON_RED)
    assert.deepEqual(panel?.acciones, [], cerrado.estado)
    assert.match(panel?.aviso ?? '', /El plazo para volver a llamar terminó a las 12:00/)
  }
})

test('sin confirmar con la jornada terminada: todavia se confirma, y dice por que no se rellama', () => {
  const panel = accionesDeLaFila(item('ATENDIDA', { cierreAutomatico: true, jornadaTerminoA: '12:00' }), CON_RED)
  assert.deepEqual(panel?.acciones, ['confirmar_atendido', 'confirmar_ausente'])
  assert.match(panel?.aviso ?? '', /12:00/)
})

test('sin nada que hacer, la fila no se toca: en atencion, sin llegar, cancelado', () => {
  for (const estado of ['LLAMADO', 'EN_ATENCION', 'PROGRAMADA']) assert.equal(accionesDeLaFila(item(estado), CON_RED), null, estado)
  assert.equal(accionesDeLaFila(item('AUSENTE', { recuperable: false }), CON_RED), null, 'cancelado u otro dia')
})

test('cerrado recuperable sin red: no se toca (no hay nada que se pueda hacer)', () => {
  assert.equal(accionesDeLaFila(item('AUSENTE', { recuperable: true }), SIN_RED), null)
})

test('el paciente en espera hallado con el buscador responde igual que en la lista', () => {
  const agenda = [item('EN_ESPERA'), item('PROGRAMADA', { citaId: 'c2', turnoId: null })]
  const hallados = buscarEnAgenda(agenda, 'maria').flatMap((grupo) => grupo.items)
  assert.deepEqual(hallados.filter((hallado) => accionesDeLaFila(hallado, CON_RED)).map((hallado) => hallado.citaId), ['c-EN_ESPERA'])
})

// --- Lo que la agenda le dice a la fila sobre la jornada ----------------------

const { armarAgenda } = await import('@/lib/turnos/agenda-profesional')

const HOY = '2026-10-26'
const aLas = (hora) => new Date(`${HOY}T${hora}:00-05:00`).toISOString()
const cerrado = (estado, extra = {}) => ({
  cita: { id: `c-${estado}`, documentoPaciente: '1', nombrePaciente: 'Ana', horaCita: aLas('07:00') },
  turno: { id: `t-${estado}`, codigo: 'C-001', estado, cierreAutomatico: false, fechaGeneracion: aLas('06:50'), vecesLlamado: 1, prioridad: 'NORMAL', ...extra },
})
const jornada = (ahora) => ({ hoy: HOY, ahora, finDeJornada: '12:00' })

test('pasada la jornada, el cerrado de hoy dice a que hora termino y ya no es recuperable', () => {
  const [ausente] = armarAgenda([cerrado('AUSENTE')], jornada('12:01'))
  assert.equal(ausente.recuperable, false)
  assert.equal(ausente.jornadaTerminoA, '12:00')
})

test('dentro de la jornada, el cerrado es recuperable y no trae aviso de jornada', () => {
  const [ausente] = armarAgenda([cerrado('AUSENTE')], jornada('11:00'))
  assert.equal(ausente.recuperable, true)
  assert.equal(ausente.jornadaTerminoA, null)
})

test('el aviso de jornada es solo para cerrados de hoy: ni en espera, ni cancelado, ni de otro dia', () => {
  const otroDia = cerrado('AUSENTE', { fechaGeneracion: new Date('2026-10-25T06:50:00-05:00').toISOString() })
  const items = armarAgenda([cerrado('EN_ESPERA'), cerrado('CANCELADO'), otroDia], jornada('13:00'))
  assert.deepEqual(items.map((i) => i.jornadaTerminoA), [null, null, null])
})
