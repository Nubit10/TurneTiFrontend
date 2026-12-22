// Ventanilla: la pestaña "Atendidos" se arma con lo que este equipo cerro hoy.
import assert from 'node:assert/strict'
import test from 'node:test'

const { agregarCerrado, contarCerrados, diaEnColombia, leerCerrados, llaveDeCerrados, MAXIMO_DE_CERRADOS } = await import(
  '@/lib/ventanilla/atendidos-del-equipo'
)

test('el dia es el de Colombia, no el del navegador', () => {
  // 3:00 UTC del 12 = 22:00 del 11 en Colombia.
  assert.equal(diaEnColombia(new Date('2026-12-12T03:00:00Z')), '2026-12-11')
})

test('la llave separa dia y ventanilla', () => {
  assert.equal(llaveDeCerrados('2026-12-11', 's1', 'v2'), 'turnos-ventanilla-cerrados:2026-12-11:s1:v2')
})

test('lo guardado dañado o raro se lee como vacio', () => {
  assert.deepEqual(leerCerrados(null), [])
  assert.deepEqual(leerCerrados('{no json'), [])
  assert.deepEqual(leerCerrados('{"a":1}'), [])
  assert.deepEqual(leerCerrados('[{"turnoId":"A-1","resultado":"otro","hora":"x"}]'), [])
})

test('el mas reciente va arriba y un turno repetido queda una vez con lo ultimo', () => {
  let lista = agregarCerrado([], { turnoId: 'A-1', resultado: 'no-vino', hora: '1' })
  lista = agregarCerrado(lista, { turnoId: 'A-2', resultado: 'atendido', hora: '2' })
  lista = agregarCerrado(lista, { turnoId: 'A-1', resultado: 'atendido', hora: '3' })
  assert.deepEqual(lista.map((t) => `${t.turnoId}:${t.resultado}`), ['A-1:atendido', 'A-2:atendido'])
  assert.deepEqual(contarCerrados(lista), { atendidos: 2, noVinieron: 0 })
})

test('no pasa del tope', () => {
  let lista = []
  for (let i = 0; i < MAXIMO_DE_CERRADOS + 5; i++) lista = agregarCerrado(lista, { turnoId: `A-${i}`, resultado: 'atendido', hora: String(i) })
  assert.equal(lista.length, MAXIMO_DE_CERRADOS)
  assert.equal(lista[0].turnoId, `A-${MAXIMO_DE_CERRADOS + 4}`)
})
