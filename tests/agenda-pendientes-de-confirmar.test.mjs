// Los pacientes que el doctor paso con "Siguiente" sin marcar "Atendido" ni
// "No se presento" van en un bloque propio de la lista: "Pendientes de
// confirmar". Ahi, y en el grupo de atendidos (para corregir un error), cada
// fila puede volver a llamarse.
import assert from 'node:assert/strict'
import test from 'node:test'

const { armarAgenda, grupoDeAgenda } = await import('@/lib/turnos/agenda-profesional')
const { partirLaLista, DEJA_VER } = await import('@/lib/consultorio/vista-agenda')
const { resumenDelDia, advertenciaDeRellamado } = await import('@/lib/consultorio/presentacion')

const DIA = '2026-10-26'
const a = (hora) => new Date(`${DIA}T${hora}:00-05:00`).toISOString()

const item = (citaId, estado, extra = {}) => ({ citaId, estado, cierreAutomatico: false, ...extra })
const ids = (items) => items.map((i) => i.citaId)

test('el pasado con "Siguiente" y el ausente van a pendientes; el atendido a mano, a atendidos', () => {
  assert.equal(grupoDeAgenda(item('1', 'ATENDIDA', { cierreAutomatico: true })), 'SIN_RESPUESTA')
  assert.equal(grupoDeAgenda(item('2', 'AUSENTE')), 'SIN_RESPUESTA')
  assert.equal(grupoDeAgenda(item('3', 'ATENDIDA')), 'ATENDIDO')
})

test('la lista se parte en lo de arriba, el bloque de pendientes y lo cerrado, sin perder el orden', () => {
  const lista = [
    item('1', 'LLAMADO'),
    item('2', 'EN_ESPERA'),
    item('3', 'ATENDIDA', { cierreAutomatico: true }),
    item('4', 'AUSENTE'),
    item('5', 'ATENDIDA'),
  ]
  const partes = partirLaLista(lista)
  assert.deepEqual(ids(partes.arriba), ['1', '2'])
  assert.deepEqual(ids(partes.pendientes), ['3', '4'])
  assert.deepEqual(ids(partes.abajo), ['5'])
})

test('el filtro y el contador de atendidos no cuentan a quien se paso sin confirmar', () => {
  const lista = [item('1', 'ATENDIDA'), item('2', 'ATENDIDA', { cierreAutomatico: true })]
  assert.deepEqual(ids(lista.filter(DEJA_VER.atendidos)), ['1'])
  assert.equal(resumenDelDia(lista).atendidos, 1)
})

test('la agenda lleva la hora del ultimo llamado y la de atencion, y el atendido manual se puede rellamar', () => {
  const cita = { id: 'c1', documentoPaciente: '1', nombrePaciente: 'Ana', horaCita: a('07:00') }
  const turno = {
    id: 't1',
    codigo: 'C-001',
    estado: 'ATENDIDO',
    cierreAutomatico: false,
    profesionalId: 'p1',
    fechaGeneracion: a('06:50'),
    vecesLlamado: 2,
    horaPrimerLlamado: a('07:00'),
    horaLlamado: a('07:03'),
    horaAtencion: a('07:12'),
    prioridad: 'NORMAL',
  }
  const [fila] = armarAgenda([{ cita, turno }], { hoy: DIA, ahora: '07:30', finDeJornada: '17:00' })
  assert.equal(fila.recuperable, true)
  assert.equal(fila.horaUltimoLlamado, a('07:03'))
  assert.equal(fila.horaAtencion, a('07:12'))
})

test('rellamar a un atendido a mano advierte la hora en que se marco; los demas no', () => {
  const atendido = item('1', 'ATENDIDA', { horaAtencion: a('07:12') })
  assert.match(advertenciaDeRellamado(atendido), /ya fue marcado como atendido a las .*7:12.*Queda registrado/s)
  assert.equal(advertenciaDeRellamado(item('2', 'ATENDIDA', { cierreAutomatico: true })), null)
  assert.equal(advertenciaDeRellamado(item('3', 'AUSENTE')), null)
})
