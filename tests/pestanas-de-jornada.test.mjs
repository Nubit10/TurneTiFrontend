// Reparto de una lista de medicos entre las pestañas "mañana" y "tarde"
// (Profesionales, PIN de medicos). Quien hace el dia completo sale en las dos;
// los inactivos siguen viendose, pero al final de su pestaña.
import assert from 'node:assert/strict'
import test from 'node:test'

const { porCadaJornada, repartirPorJornada, jornadaQueUbica, rangosDeLasJornadas, jornadaDeLaHora, jornadaDeAhora } = await import(
  '@/lib/turnos/pestanas-de-jornada'
)

const medico = (nombre, jornada, activo = true) => ({ nombre, jornada, activo })
const nombres = (lista) => lista.map((m) => m.nombre)
const repartir = (lista) => repartirPorJornada(lista, { jornadaDe: (m) => m.jornada, estaActivo: (m) => m.activo })

test('cada medico sale en la pestaña de su jornada', () => {
  const reparto = repartir([medico('Ana', 'MANANA'), medico('Beto', 'TARDE')])
  assert.deepEqual(nombres(reparto.MANANA), ['Ana'])
  assert.deepEqual(nombres(reparto.TARDE), ['Beto'])
})

test('el dia completo sale en las dos pestañas y cuenta en ambas', () => {
  const reparto = repartir([medico('Ana', 'MANANA'), medico('Carla', 'COMPLETA'), medico('Beto', 'TARDE')])
  assert.deepEqual(nombres(reparto.MANANA), ['Ana', 'Carla'])
  assert.deepEqual(nombres(reparto.TARDE), ['Carla', 'Beto'])
  assert.equal(reparto.MANANA.length + reparto.TARDE.length, 4)
})

test('los inactivos van al final de su pestaña, sin desordenar a los demas', () => {
  const reparto = repartir([
    medico('Dora', 'MANANA', false),
    medico('Ana', 'MANANA'),
    medico('Eva', 'COMPLETA', false),
    medico('Carla', 'COMPLETA'),
  ])
  assert.deepEqual(nombres(reparto.MANANA), ['Ana', 'Carla', 'Dora', 'Eva'])
  assert.deepEqual(nombres(reparto.TARDE), ['Carla', 'Eva'])
})

test('sin jornada no sale en ninguna pestaña', () => {
  const reparto = repartir([medico('Ana', null), medico('Beto', undefined)])
  assert.deepEqual(reparto, { MANANA: [], TARDE: [] })
})

test('lista vacia: las dos pestañas vacias', () => {
  assert.deepEqual(repartir([]), { MANANA: [], TARDE: [] })
})

test('sin `estaActivo` todos cuentan como activos y se respeta el orden', () => {
  const reparto = repartirPorJornada([medico('Beto', 'TARDE', false), medico('Ana', 'TARDE')], { jornadaDe: (m) => m.jornada })
  assert.deepEqual(nombres(reparto.TARDE), ['Beto', 'Ana'])
})

test('manda la jornada del dia; sin ella, la habitual de la ficha', () => {
  assert.equal(jornadaQueUbica('TARDE', 'MANANA'), 'TARDE')
  assert.equal(jornadaQueUbica(null, 'MANANA'), 'MANANA')
  assert.equal(jornadaQueUbica(undefined, 'COMPLETA'), 'COMPLETA')
})

test('los rangos de cada pestaña salen de la configuracion del hospital', () => {
  const rangos = rangosDeLasJornadas({
    jornadaMananaInicio: '07:00',
    jornadaMananaFin: '12:00',
    jornadaTardeInicio: '13:30',
    jornadaTardeFin: '17:00',
  })
  assert.deepEqual(rangos, [
    { jornada: 'MANANA', etiqueta: 'Jornada de la mañana', desde: '07:00', hasta: '12:00' },
    { jornada: 'TARDE', etiqueta: 'Jornada de la tarde', desde: '13:30', hasta: '17:00' },
  ])
})

test('sin configuracion, las pestañas salen sin horario', () => {
  assert.deepEqual(rangosDeLasJornadas(null), [
    { jornada: 'MANANA', etiqueta: 'Jornada de la mañana', desde: null, hasta: null },
    { jornada: 'TARDE', etiqueta: 'Jornada de la tarde', desde: null, hasta: null },
  ])
})

test('antes de la una es la mañana; desde la una, la tarde', () => {
  assert.equal(jornadaDeLaHora(0), 'MANANA')
  assert.equal(jornadaDeLaHora(12), 'MANANA')
  assert.equal(jornadaDeLaHora(13), 'TARDE')
  assert.equal(jornadaDeLaHora(23), 'TARDE')
})

test('la jornada de ahora se mide en hora de Colombia', () => {
  // 17:59 UTC = 12:59 en Bogota; 18:00 UTC = 13:00.
  assert.equal(jornadaDeAhora(new Date('2026-11-12T17:59:00Z')), 'MANANA')
  assert.equal(jornadaDeAhora(new Date('2026-11-12T18:00:00Z')), 'TARDE')
})

test('porCadaJornada arma lo de cada pestaña con su jornada', () => {
  assert.deepEqual(porCadaJornada((jornada) => jornada.toLowerCase()), { MANANA: 'manana', TARDE: 'tarde' })
})
