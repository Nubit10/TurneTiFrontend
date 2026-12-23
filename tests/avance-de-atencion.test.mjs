// Avance de atencion por doctor en la pantalla de Citas.
//
// La pregunta del mostrador no es solo "cuantas citas tiene" sino "como va":
// cuantas ya atendio, cuantos pacientes esperan en sala y, cuando la jornada
// ya termino, cuantos no llegaron. Las canceladas no cuentan: esa cita ya no
// existe para el doctor.
import assert from 'node:assert/strict'
import test from 'node:test'

const { avanceDeColumna, citasDeLaColumna, datosDelAvance, jornadaTerminada, resumenDeCitas, jornadasVisibles } = await import(
  '@/lib/citas/agenda-del-dia'
)

let consecutivo = 0
const cita = (profesionalId, hora, estado, estadoTurno) => ({
  id: `c${++consecutivo}`,
  documentoPaciente: '1067000000',
  nombrePaciente: 'PACIENTE DE PRUEBA',
  profesionalId,
  hora,
  horaCita: `2026-11-10T${hora}:00-05:00`,
  estado,
  ...(estadoTurno === undefined ? {} : { estadoTurno }),
})

const columna = (profesionalId, citas) => ({
  profesionalId,
  profesionalNombre: `DR. ${profesionalId.toUpperCase()}`,
  servicioNombre: 'Medicina general',
  moduloNombre: null,
  citas,
})

const porHora = (citas) =>
  citas.reduce((indice, c) => {
    const clave = `${c.profesionalId}|${c.hora}`
    return { ...indice, [clave]: [...(indice[clave] ?? []), c] }
  }, {})

const bloque = (jornada, columnas, citas) => ({
  jornada,
  etiqueta: jornada,
  desde: '07:00',
  hasta: '12:00',
  filas: [],
  columnas,
  citas: porHora(citas),
})

test('cuenta atendidas, en sala y sin llegar, y deja fuera las canceladas', () => {
  const avance = avanceDeColumna([
    cita('ana', '07:00', 'ATENDIDA'),
    cita('ana', '07:10', 'ATENDIDA'),
    cita('ana', '07:20', 'PRESENTADO'),
    cita('ana', '07:30', 'PROGRAMADA'),
    cita('ana', '07:40', 'CANCELADA'),
  ])

  assert.deepEqual(avance, { total: 4, atendidas: 2, enSala: 1, sinLlegar: 1, noSeAtendieron: 0 })
})

test('dos pacientes a la misma hora cuentan los dos', () => {
  const ana = [cita('ana', '07:00', 'ATENDIDA'), cita('ana', '07:00', 'PRESENTADO')]
  const manana = bloque('MANANA', [columna('ana', 2)], ana)

  assert.equal(citasDeLaColumna(manana, 'ana').length, 2)
  assert.deepEqual(avanceDeColumna(citasDeLaColumna(manana, 'ana')), {
    total: 2,
    atendidas: 1,
    enSala: 1,
    sinLlegar: 0,
    noSeAtendieron: 0,
  })
})

test('las citas de la columna son solo las de ese doctor, aunque el id de otro empiece igual', () => {
  const manana = bloque('MANANA', [columna('ana', 1), columna('anabel', 1)], [
    cita('ana', '07:00', 'ATENDIDA'),
    cita('anabel', '07:00', 'PROGRAMADA'),
  ])

  assert.deepEqual(
    citasDeLaColumna(manana, 'ana').map((c) => c.profesionalId),
    ['ana'],
  )
})

test('un medico sin citas tiene avance en cero, sin dividir entre cero', () => {
  const manana = bloque('MANANA', [columna('beto', 0)], [])

  assert.deepEqual(avanceDeColumna(citasDeLaColumna(manana, 'beto')), {
    total: 0,
    atendidas: 0,
    enSala: 0,
    sinLlegar: 0,
    noSeAtendieron: 0,
  })
})

test('el resumen del dia suma las atendidas de los medicos con citas', () => {
  const bloques = [
    bloque('MANANA', [columna('ana', 2), columna('beto', 0)], [
      cita('ana', '07:00', 'ATENDIDA'),
      cita('ana', '07:00', 'ATENDIDA'),
    ]),
    bloque('TARDE', [columna('ana', 1), columna('dani', 2)], [
      cita('ana', '14:00', 'PRESENTADO'),
      cita('dani', '14:00', 'ATENDIDA'),
      cita('dani', '14:10', 'CANCELADA'),
      cita('dani', '14:20', 'PROGRAMADA'),
    ]),
  ]

  assert.deepEqual(resumenDeCitas(bloques), { citas: 5, medicos: 2, atendidas: 3 })
})

test('el resumen visible respeta el filtro: solo cuenta las atendidas de quien se ve', () => {
  const bloques = [
    bloque('MANANA', [columna('ana', 1), columna('dani', 1)], [
      cita('ana', '07:00', 'ATENDIDA'),
      cita('dani', '07:00', 'ATENDIDA'),
    ]),
  ]

  assert.deepEqual(resumenDeCitas(jornadasVisibles(bloques, { texto: 'dani', servicio: '' })), {
    citas: 1,
    medicos: 1,
    atendidas: 1,
  })
})

test('la jornada termino en un dia pasado o cuando hoy ya paso su hora de cierre', () => {
  assert.equal(jornadaTerminada({ esPasado: true, horaDeCorte: null, hasta: '12:00' }), true)
  assert.equal(jornadaTerminada({ esPasado: false, horaDeCorte: '12:00', hasta: '12:00' }), true)
  assert.equal(jornadaTerminada({ esPasado: false, horaDeCorte: '11:59', hasta: '12:00' }), false)
})

test('un dia futuro nunca tiene la jornada terminada', () => {
  assert.equal(jornadaTerminada({ esPasado: false, horaDeCorte: null, hasta: '12:00' }), false)
})

// EN SALA ES QUIEN SIGUE ESPERANDO. La cita se queda en PRESENTADO aunque su
// turno haya terminado AUSENTE o CANCELADO; por eso se mira el turno vigente.
test('el PRESENTADO cuyo turno quedo ausente o cancelado no esta en sala: no se atendio', () => {
  const avance = avanceDeColumna([
    cita('ana', '07:00', 'PRESENTADO', 'EN_ESPERA'),
    cita('ana', '07:10', 'PRESENTADO', 'LLAMADO'),
    cita('ana', '07:20', 'PRESENTADO', 'EN_ATENCION'),
    cita('ana', '07:30', 'PRESENTADO', 'AUSENTE'),
    cita('ana', '07:40', 'PRESENTADO', 'CANCELADO'),
    cita('ana', '07:50', 'ATENDIDA', 'ATENDIDO'),
  ])

  assert.deepEqual(avance, { total: 6, atendidas: 1, enSala: 3, sinLlegar: 0, noSeAtendieron: 2 })
})

test('el PRESENTADO sin estado de turno sigue contando en sala (horario de antes)', () => {
  const avance = avanceDeColumna([cita('ana', '07:00', 'PRESENTADO'), cita('ana', '07:10', 'PRESENTADO', null)])

  assert.equal(avance.enSala, 2)
  assert.equal(avance.noSeAtendieron, 0)
})

const avanceDe = (cambios) => ({ total: 10, atendidas: 0, enSala: 0, sinLlegar: 0, noSeAtendieron: 0, ...cambios })
const textos = (datos) => datos.map((d) => d.texto)

test('la tarjeta dice cuantos estan en sala y cuantos no respondieron', () => {
  const datos = datosDelAvance(avanceDe({ enSala: 3, noSeAtendieron: 1 }), { jornadaTerminada: false, diaPasado: false })

  assert.deepEqual(datos, [
    { tono: 'EN_SALA', texto: '3 en sala' },
    { tono: 'NO_RESPONDIO', texto: '1 no respondió' },
  ])
})

test('no llegaron solo con la jornada terminada', () => {
  const abierta = datosDelAvance(avanceDe({ sinLlegar: 5 }), { jornadaTerminada: false, diaPasado: false })
  const cerrada = datosDelAvance(avanceDe({ sinLlegar: 5, noSeAtendieron: 2 }), { jornadaTerminada: true, diaPasado: false })

  assert.deepEqual(abierta, [])
  assert.deepEqual(textos(cerrada), ['2 no respondieron', '5 no llegaron'])
})

test('en un dia pasado los que siguen abiertos no estan en sala: quedaron sin cerrar', () => {
  const datos = datosDelAvance(avanceDe({ enSala: 1, sinLlegar: 1 }), { jornadaTerminada: true, diaPasado: true })

  assert.deepEqual(datos, [
    { tono: 'EN_SALA', texto: '1 sin cerrar' },
    { tono: 'SIN_LLEGAR', texto: '1 no llegó' },
  ])
})
