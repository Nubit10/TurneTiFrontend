// El texto de la columna "Rellamados" del Historial y de los Reportes: en que
// consultorio y a que hora se volvio a llamar al paciente, y si ese rellamado
// se deshizo despues con "Retroceder". Funcion pura, sin base ni red.
import assert from 'node:assert/strict'
import test from 'node:test'

const { textosDeRellamados } = await import('@/lib/turnos/rellamados')

// 15:30 UTC = 10:30 en Colombia.
const rellamado = (turnoId, fecha, consultorio = 'Consultorio 4') => ({ tipo: 'RELLAMADO', turnoId, fecha, consultorio })
const retroceso = (turnoId, fecha) => ({ tipo: 'RETROCESO', turnoId, fecha, consultorio: null })

test('sin eventos no hay texto para ningun turno', () => {
  assert.equal(textosDeRellamados([]).size, 0)
})

test('un rellamado se escribe con su consultorio y su hora de Colombia', () => {
  const textos = textosDeRellamados([rellamado('t-1', '2026-11-04T15:30:00.000Z')])
  assert.equal(textos.get('t-1'), 'Consultorio 4 · 10:30')
})

test('un retroceso posterior marca el rellamado como deshecho', () => {
  const textos = textosDeRellamados([
    retroceso('t-1', '2026-11-04T15:35:00.000Z'),
    rellamado('t-1', '2026-11-04T15:30:00.000Z'),
  ])
  assert.equal(textos.get('t-1'), 'Consultorio 4 · 10:30 (deshecho)')
})

test('varios rellamados se listan en orden y el retroceso solo deshace el ultimo anterior', () => {
  const textos = textosDeRellamados([
    rellamado('t-1', '2026-11-04T15:30:00.000Z'),
    rellamado('t-1', '2026-11-04T16:00:00.000Z', 'Consultorio 2'),
    retroceso('t-1', '2026-11-04T16:01:00.000Z'),
  ])
  assert.equal(textos.get('t-1'), 'Consultorio 4 · 10:30, Consultorio 2 · 11:00 (deshecho)')
})

test('un retroceso sin rellamado previo no inventa nada', () => {
  const textos = textosDeRellamados([retroceso('t-1', '2026-11-04T15:00:00.000Z'), rellamado('t-1', '2026-11-04T15:30:00.000Z')])
  assert.equal(textos.get('t-1'), 'Consultorio 4 · 10:30')
})

test('cada turno lleva solo sus propios rellamados', () => {
  const textos = textosDeRellamados([rellamado('t-1', '2026-11-04T15:30:00.000Z'), retroceso('t-2', '2026-11-04T15:40:00.000Z')])
  assert.equal(textos.get('t-1'), 'Consultorio 4 · 10:30')
  assert.equal(textos.has('t-2'), false)
})

test('sin consultorio guardado se dice asi, no se deja en blanco', () => {
  const textos = textosDeRellamados([rellamado('t-1', '2026-11-04T15:30:00.000Z', null)])
  assert.equal(textos.get('t-1'), 'Sin consultorio · 10:30')
})

const { rellamadosDeLosTurnos } = await import('@/lib/turnos/rellamados')

test('rellamadosDeLosTurnos devuelve solo los turnos pedidos y lee una vez', async () => {
  let lecturas = 0
  const fuente = {
    marcasDeRellamado: async () => {
      lecturas += 1
      return [rellamado('t-1', '2026-11-04T15:30:00.000Z'), rellamado('t-otro', '2026-11-04T15:40:00.000Z')]
    },
  }
  const textos = await rellamadosDeLosTurnos(fuente, [{ id: 't-1' }, { id: 't-2' }], { desde: '2026-11-04', hasta: '2026-11-04' })
  assert.deepEqual(textos, { 't-1': 'Consultorio 4 · 10:30' })
  assert.equal(lecturas, 1)
})

test('rellamadosDeLosTurnos sin turnos no consulta nada', async () => {
  const fuente = { marcasDeRellamado: async () => assert.fail('no deberia leer') }
  assert.deepEqual(await rellamadosDeLosTurnos(fuente, [], { desde: '2026-11-04', hasta: '2026-11-04' }), {})
})
