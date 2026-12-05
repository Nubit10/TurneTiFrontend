// Historial, pestana de medicos: los conteos salen de lo que el medico HIZO
// (sus turnos), no solo de las citas que tenia a su nombre. Antes un medico
// que atendio 6 pacientes (3 suyos + 3 que le pasaron de otro) salia con
// "3 citados" y, si sus turnos quedaban fuera del cruce, "3 sin cerrar".
import assert from 'node:assert/strict'
import test from 'node:test'

const { filasDelHistorial, medicosPorDia, totalesDeMedicos, medicosDelPeriodo, medicosConEstado } = await import(
  '@/lib/turnos/historial'
)

const HORARIO = { jornadaMananaFin: '12:00', jornadaTardeInicio: '13:00' }
const DIA = '2026-11-09'
const hora = (hh) => `${DIA}T${hh}:00:00.000Z`

const cita = (id, datos = {}) => ({
  id,
  documentoPaciente: '1',
  nombrePaciente: `P ${id}`,
  profesionalId: datos.profesionalId ?? 'dr-a',
  servicioId: 'srv',
  horaCita: datos.horaCita ?? hora('13'),
  estado: datos.estado ?? 'PRESENTADO',
  profesionalAnteriorId: datos.profesionalAnteriorId ?? null,
})

const turno = (id, datos) => ({
  id,
  codigo: `C-${id}`,
  servicioId: 'srv',
  estado: datos.estado,
  prioridad: 'NORMAL',
  fechaGeneracion: datos.llegada ?? hora('12'),
  horaPrimerLlamado: null,
  horaLlamado: null,
  moduloId: null,
  vecesLlamado: 1,
  citaId: datos.citaId ?? null,
  profesionalId: datos.profesionalId ?? 'dr-a',
})

function resumen(citas, turnos) {
  return medicosPorDia(filasDelHistorial(citas, turnos), HORARIO, turnos)
}

test('3 citas propias + 3 pacientes que le pasaron de otro medico, los 6 atendidos: 6 atendidos y 0 sin cerrar', () => {
  const citas = [
    cita('a1'), cita('a2'), cita('a3'),
    // Movidas con "mover paciente": la cita ya es suya pero era de otro.
    cita('m1', { profesionalAnteriorId: 'dr-b' }),
    // Citas que siguen a nombre de otro medico, pero el turno lo atendio el.
    cita('b1', { profesionalId: 'dr-b' }), cita('b2', { profesionalId: 'dr-b' }),
  ]
  const turnos = ['a1', 'a2', 'a3', 'm1', 'b1', 'b2'].map((id) => turno(`t-${id}`, { citaId: id, estado: 'ATENDIDO' }))
  const [drA, ...otros] = resumen(citas, turnos)

  assert.equal(drA.profesionalId, 'dr-a')
  assert.deepEqual(
    { citados: drA.citados, atendidos: drA.atendidos, sinCerrar: drA.sinCerrar, noLlegaron: drA.noLlegaron, movidos: drA.movidos },
    { citados: 6, atendidos: 6, sinCerrar: 0, noLlegaron: 0, movidos: 3 },
  )
  assert.equal(otros.length, 0, 'las citas de dr-b que atendio dr-a no se le cuentan a dr-b')
})

test('un turno atendido sin cita (agenda a mano, llegada sin cita) tambien es del medico que lo atendio', () => {
  const [drA] = resumen([cita('a1')], [turno('t-a1', { citaId: 'a1', estado: 'ATENDIDO' }), turno('t-x', { estado: 'ATENDIDO' })])
  assert.equal(drA.atendidos, 2)
  assert.equal(drA.citados, 2)
  assert.equal(drA.movidos, 1)
})

test('una cita PRESENTADO cuyo turno ya esta ATENDIDO cuenta como atendida, en la tabla y en el medico', () => {
  const citas = [cita('c1', { estado: 'PRESENTADO' })]
  const turnos = [turno('t-c1', { citaId: 'c1', estado: 'ATENDIDO' })]
  assert.equal(filasDelHistorial(citas, turnos)[0].estado, 'ATENDIDA')
  assert.equal(resumen(citas, turnos)[0].atendidos, 1)
})

test('si una cita tuvo dos turnos (llegada deshecha y vuelta a registrar), manda el mas reciente que sigue vivo', () => {
  const citas = [cita('c1')]
  const turnos = [
    turno('t-nuevo', { citaId: 'c1', estado: 'ATENDIDO', llegada: hora('14') }),
    turno('t-viejo', { citaId: 'c1', estado: 'CANCELADO', llegada: hora('12') }),
  ]
  assert.equal(filasDelHistorial(citas, turnos)[0].estado, 'ATENDIDA')
  const [drA] = resumen(citas, turnos)
  assert.deepEqual([drA.citados, drA.atendidos, drA.sinCerrar], [1, 1, 0])
})

test('los numeros cuadran: citados = atendidos + ausentes + no llegaron + sin cerrar', () => {
  const citas = [cita('a'), cita('b'), cita('c', { estado: 'PROGRAMADA' }), cita('d')]
  const turnos = [
    turno('t-a', { citaId: 'a', estado: 'ATENDIDO' }),
    turno('t-b', { citaId: 'b', estado: 'AUSENTE' }),
    turno('t-d', { citaId: 'd', estado: 'EN_ATENCION' }),
  ]
  const [drA] = resumen(citas, turnos)
  assert.deepEqual([drA.atendidos, drA.ausentes, drA.noLlegaron, drA.sinCerrar], [1, 1, 1, 1])
  assert.equal(drA.citados, drA.atendidos + drA.ausentes + drA.noLlegaron + drA.sinCerrar)
})

test('totales del periodo, total por medico y filtro de medicos por estado', () => {
  const citas = [
    cita('a', { horaCita: '2026-11-08T13:00:00.000Z' }),
    cita('b'),
    cita('c', { profesionalId: 'dr-b', estado: 'PROGRAMADA' }),
  ]
  const turnos = [
    turno('t-a', { citaId: 'a', estado: 'ATENDIDO', llegada: '2026-11-08T12:00:00.000Z' }),
    turno('t-b', { citaId: 'b', estado: 'ATENDIDO' }),
  ]
  const porDia = resumen(citas, turnos)
  assert.deepEqual(totalesDeMedicos(porDia), {
    citados: 3, atendidos: 2, ausentes: 0, noLlegaron: 1, sinCerrar: 0, movidos: 0, porcentajeAtendidos: 67,
  })
  const total = medicosDelPeriodo(porDia)
  assert.deepEqual(total.map((m) => [m.profesionalId, m.dias, m.atendidos]), [['dr-a', 2, 2], ['dr-b', 1, 0]])
  assert.deepEqual(medicosConEstado(porDia, 'NO_LLEGO').map((m) => m.profesionalId), ['dr-b'])
  assert.equal(medicosConEstado(porDia, undefined).length, 3)
  assert.equal(totalesDeMedicos([]).porcentajeAtendidos, null)
})
