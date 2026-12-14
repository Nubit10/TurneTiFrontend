// SPEC-23: los televisores contra el Backend. Nombre (SPEC-34),
// identidad del equipo, bloqueo y el nombre de la puerta en Equipos bloqueados.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  esIdDelEquipoValido,
  generarIdDelEquipo,
  esperaDelEquipo,
  esperaTrasDemasiadosIntentos,
  mensajeDelBackend,
} = await import('@/lib/pantallas/televisores-del-backend')
const { errorDelNombreDelTelevisor: errorDelNombre } = await import('@/lib/pantallas/diseno-del-televisor')
const { nombreDeLaPuerta } = await import('@/lib/seguridad/equipos-bloqueados')
const { esperaDeLaRespuesta } = await import('@/lib/seguridad/espera-de-pin')

test('el nombre del televisor va de 1 a 60 letras', () => {
  assert.match(errorDelNombre('   '), /Escribe un nombre/)
  assert.match(errorDelNombre('x'.repeat(61)), /60/)
  assert.equal(errorDelNombre(' Sala de espera 1 '), null)
})

test('el id del equipo tiene 8-100 letras A-Za-z0-9_- y se genera al azar', () => {
  const id = generarIdDelEquipo((bytes) => bytes.fill(171))
  assert.equal(id, 'ab'.repeat(16))
  assert.ok(esIdDelEquipoValido(id))
  assert.equal(esIdDelEquipoValido('corto'), false)
  assert.equal(esIdDelEquipoValido('con espacios 123'), false)
  assert.equal(esIdDelEquipoValido(null), false)
})

test('un equipo bloqueado se lee como la espera de las entradas con PIN', () => {
  const ahora = Date.parse('2026-12-09T16:00:00.000Z')
  const traducida = esperaDelEquipo({ blocked: true, until: '2026-12-09T16:05:00.000Z', message: 'Lo has bloqueado.' })
  assert.deepEqual(esperaDeLaRespuesta(traducida, ahora), { mensaje: 'Lo has bloqueado.', hasta: Date.parse('2026-12-09T16:05:00.000Z') })
  assert.equal(esperaDelEquipo({ blocked: false }), null)
  assert.equal(esperaDelEquipo({ blocked: true, until: 'nunca' }), null)
})

test('el 429 espera los segundos de Retry-After con el mensaje del Backend', () => {
  assert.deepEqual(esperaTrasDemasiadosIntentos({ message: 'Bloqueado.' }, '120'), { message: 'Bloqueado.', segundos: 120 })
  assert.equal(esperaTrasDemasiadosIntentos(null, null).segundos, 60)
})

test('el mensaje del Backend se muestra tal cual (tambien si viene en arreglo)', () => {
  assert.equal(mensajeDelBackend({ message: 'PIN incorrecto.' }), 'PIN incorrecto.')
  assert.equal(mensajeDelBackend({ message: ['Uno.', 'Dos.'] }), 'Uno. Dos.')
  assert.equal(mensajeDelBackend('x'), null)
})

test('en Equipos bloqueados, la puerta screen se ve como Televisor', () => {
  assert.equal(nombreDeLaPuerta('screen'), 'Televisor')
  assert.equal(nombreDeLaPuerta('doctor'), 'Navegador')
})
