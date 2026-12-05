// Quien ocupa hoy cada consultorio, en cada jornada (pantalla Consultorios).
//
// Lo que importa: el consultorio sale con el medico que atiende ahi HOY en esa
// jornada (dia completo = las dos), el que no tiene a nadie sale igual y libre,
// dos medicos en el mismo consultorio y jornada salen los dos, el orden
// recibido se respeta con los inactivos al final, y el contador cuenta solo
// los ocupados.
import assert from 'node:assert/strict'
import test from 'node:test'

const { ocupantesDeHoy, consultoriosDeLaJornada, contarOcupados } = await import('@/lib/turnos/ocupacion-de-consultorios')

const medico = (id, nombre, moduloId, activo = true) => ({ id, nombre, moduloId, activo })
const modulo = (id, activo = true) => ({ id, nombre: `Consultorio ${id}`, activo })

test('el medico ocupa su consultorio del dia en la jornada que dicen sus citas de hoy', () => {
  const ocupantes = ocupantesDeHoy(
    [medico('p1', 'Ana', 'm1'), medico('p2', 'Beto', 'm2')],
    [{ profesionalId: 'p1', jornada: 'MANANA' }, { profesionalId: 'p2', jornada: 'TARDE' }],
  )
  assert.deepEqual(ocupantes, [
    { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'MANANA' },
    { moduloId: 'm2', profesionalId: 'p2', nombre: 'Beto', jornada: 'TARDE' },
  ])
})

test('sin citas hoy, sin consultorio o inactivo, el medico no ocupa nada', () => {
  const ocupantes = ocupantesDeHoy(
    [medico('p1', 'Ana', 'm1'), medico('p2', 'Beto', null), medico('p3', 'Caro', 'm3', false), medico('p4', 'Dani', 'm4')],
    [
      { profesionalId: 'p2', jornada: 'MANANA' },
      { profesionalId: 'p3', jornada: 'MANANA' },
      { profesionalId: 'p4', jornada: null },
    ],
  )
  assert.deepEqual(ocupantes, [])
})

test('en la pestaña sale cada consultorio, ocupado o libre, en el orden recibido', () => {
  const ocupantes = [{ moduloId: 'm2', profesionalId: 'p1', nombre: 'Ana', jornada: 'MANANA' }]
  const filas = consultoriosDeLaJornada([modulo('m1'), modulo('m2')], ocupantes, 'MANANA')
  assert.deepEqual(filas.map((f) => [f.modulo.id, f.medicos.map((m) => m.nombre)]), [['m1', []], ['m2', ['Ana']]])
})

test('el medico de la mañana no ocupa el consultorio en la tarde', () => {
  const ocupantes = [{ moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'MANANA' }]
  const filas = consultoriosDeLaJornada([modulo('m1')], ocupantes, 'TARDE')
  assert.deepEqual(filas[0].medicos, [])
})

test('el de dia completo ocupa el consultorio en las dos pestañas', () => {
  const ocupantes = [{ moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'COMPLETA' }]
  for (const jornada of ['MANANA', 'TARDE']) {
    assert.deepEqual(consultoriosDeLaJornada([modulo('m1')], ocupantes, jornada)[0].medicos, [{ profesionalId: 'p1', nombre: 'Ana' }])
  }
})

test('dos medicos en el mismo consultorio y jornada salen los dos, por nombre', () => {
  const ocupantes = [
    { moduloId: 'm1', profesionalId: 'p2', nombre: 'Zoe', jornada: 'MANANA' },
    { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'COMPLETA' },
  ]
  const [fila] = consultoriosDeLaJornada([modulo('m1')], ocupantes, 'MANANA')
  assert.deepEqual(fila.medicos.map((m) => m.nombre), ['Ana', 'Zoe'])
})

test('los consultorios inactivos van al final, sin perder el orden entre ellos', () => {
  const filas = consultoriosDeLaJornada([modulo('m1', false), modulo('m2'), modulo('m3', false), modulo('m4')], [], 'MANANA')
  assert.deepEqual(filas.map((f) => f.modulo.id), ['m2', 'm4', 'm1', 'm3'])
})

test('el contador cuenta los consultorios ocupados, no los medicos', () => {
  const ocupantes = [
    { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'MANANA' },
    { moduloId: 'm1', profesionalId: 'p2', nombre: 'Beto', jornada: 'MANANA' },
    { moduloId: 'm2', profesionalId: 'p3', nombre: 'Caro', jornada: 'TARDE' },
  ]
  const modulos = [modulo('m1'), modulo('m2'), modulo('m3')]
  assert.equal(contarOcupados(consultoriosDeLaJornada(modulos, ocupantes, 'MANANA')), 1)
  assert.equal(contarOcupados(consultoriosDeLaJornada(modulos, ocupantes, 'TARDE')), 1)
  assert.equal(contarOcupados(consultoriosDeLaJornada([], ocupantes, 'TARDE')), 0)
})

// Vista 4: al tocar un consultorio se ven los dos medicos del dia, sin
// importar la pestaña elegida.
test('el consultorio tocado trae a su medico de la mañana y al de la tarde', async () => {
  const { medicosDelDiaEnElConsultorio } = await import('@/lib/turnos/ocupacion-de-consultorios')
  const ocupantes = [
    { moduloId: 'm1', profesionalId: 'p2', nombre: 'Beto', jornada: 'TARDE' },
    { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'MANANA' },
    { moduloId: 'm2', profesionalId: 'p3', nombre: 'Caro', jornada: 'MANANA' },
  ]
  assert.deepEqual(medicosDelDiaEnElConsultorio(modulo('m1'), ocupantes), {
    MANANA: [{ profesionalId: 'p1', nombre: 'Ana' }],
    TARDE: [{ profesionalId: 'p2', nombre: 'Beto' }],
  })
})

test('el de dia completo sale en las dos jornadas, varios en una salen todos y sin nadie queda libre', async () => {
  const { medicosDelDiaEnElConsultorio } = await import('@/lib/turnos/ocupacion-de-consultorios')
  const ocupantes = [
    { moduloId: 'm1', profesionalId: 'p2', nombre: 'Beto', jornada: 'MANANA' },
    { moduloId: 'm1', profesionalId: 'p1', nombre: 'Ana', jornada: 'COMPLETA' },
  ]
  assert.deepEqual(medicosDelDiaEnElConsultorio(modulo('m1'), ocupantes), {
    MANANA: [{ profesionalId: 'p1', nombre: 'Ana' }, { profesionalId: 'p2', nombre: 'Beto' }],
    TARDE: [{ profesionalId: 'p1', nombre: 'Ana' }],
  })
  assert.deepEqual(medicosDelDiaEnElConsultorio(modulo('m9'), ocupantes), { MANANA: [], TARDE: [] })
})
