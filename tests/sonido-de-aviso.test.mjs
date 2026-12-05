// EL "TIN TIN" SOLO SUENA SI SE ACTIVA. Un unico interruptor, "Sonido de
// aviso", apagado por defecto, en la demo y en el hospital. La configuracion
// vieja guardaba `campanaAntes: true`: ya no se lee, asi que queda apagado.
import assert from 'node:assert/strict'
import test from 'node:test'

const { debeSonarAviso, normalizarVoz, VOZ_INICIAL } = await import('@/lib/turnos/voz-del-llamado')
const { motoresEnOrden } = await import('@/lib/turnos/cadena-de-voz')
const { resumenDeLaVoz, soloSeVeEnPantalla } = await import('@/lib/turnos/ajustes-de-voz')

const VOZ_VIEJA = { activa: true, campos: ['nombre', 'consultorio'], formatoNombre: 'corto', velocidad: 1, volumen: 1, campanaAntes: true, genero: 'mujer' }

test('de partida el sonido de aviso esta apagado', () => {
  assert.equal(VOZ_INICIAL.sonidoDeAviso, false)
  assert.equal(debeSonarAviso(VOZ_INICIAL), false)
})

test('una voz vieja con campanaAntes: true queda con el aviso apagado', () => {
  const voz = normalizarVoz(VOZ_VIEJA)
  assert.equal(voz.activa, true, 'el resto de la voz se conserva')
  assert.equal(debeSonarAviso(voz), false)
})

test('solo suena si el administrador lo enciende', () => {
  assert.equal(debeSonarAviso(normalizarVoz({ ...VOZ_VIEJA, sonidoDeAviso: true })), true)
})

test('sin aviso, la cadena de voz no termina en la campana', () => {
  assert.deepEqual(motoresEnOrden({ campanaYaSono: false, sonidoDeAviso: false }), ['servidor', 'android', 'navegador'])
  assert.deepEqual(motoresEnOrden({ campanaYaSono: false, sonidoDeAviso: true }), ['servidor', 'android', 'navegador', 'campana'])
  assert.deepEqual(motoresEnOrden({ campanaYaSono: true, sonidoDeAviso: true }), ['servidor', 'android', 'navegador'])
})

test('el resumen no promete una campana que no va a sonar', () => {
  const apagada = { ...VOZ_INICIAL, activa: false }
  assert.doesNotMatch(resumenDeLaVoz(apagada), /campana/i)
  assert.match(resumenDeLaVoz({ ...VOZ_INICIAL, sonidoDeAviso: true }), /aviso/i)
})

test('voz y aviso apagados: los llamados solo se ven en pantalla', () => {
  assert.equal(soloSeVeEnPantalla({ ...VOZ_INICIAL, activa: false, sonidoDeAviso: false }), true)
  assert.equal(soloSeVeEnPantalla({ ...VOZ_INICIAL, activa: false, sonidoDeAviso: true }), false)
  assert.equal(soloSeVeEnPantalla({ ...VOZ_INICIAL, activa: true }), false)
})
