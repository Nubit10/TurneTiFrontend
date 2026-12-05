// El televisor se entera de que su "Proximo" cambio (fase 3a).
//
// Pasar un paciente que espera a otro medico cambia el proximo turno de los
// dos consultorios, pero la pantalla ignoraba `fila.cambiada` y se quedaba
// anunciando como proximo a alguien que ya no estaba en esa fila. Ahora hay un
// evento propio, sin datos del paciente, y la pantalla resincroniza con una
// espera dispersa: ~20 televisores detras de la misma IP no piden la foto a la
// vez.
import assert from 'node:assert/strict'
import test from 'node:test'

const { interpretarMensaje } = await import('@/lib/realtime/canal')
const { esperaParaResincronizarCartelera, MS_DISPERSION_CARTELERA } = await import('@/lib/turnos/pantalla-tv')

test('el canal acepta el evento de cartelera cambiada, que no lleva datos', () => {
  assert.deepEqual(interpretarMensaje(JSON.stringify({ tipo: 'cartelera.cambiada' })), { tipo: 'cartelera.cambiada' })
})

test('la espera se dispersa entre televisores, dentro de un tope', () => {
  assert.equal(esperaParaResincronizarCartelera(0), 0)
  assert.equal(esperaParaResincronizarCartelera(0.5), Math.round(MS_DISPERSION_CARTELERA / 2))
  assert.ok(esperaParaResincronizarCartelera(0.9999) <= MS_DISPERSION_CARTELERA)
})
