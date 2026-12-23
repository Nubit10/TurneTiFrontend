// SPEC-28 (SPEC-23 del Backend): el audio de la voz lo genera el servidor.
import assert from 'node:assert/strict'
import test from 'node:test'

const { esRutaConTokenDelTelevisor, rutaAudioDelTelevisor } = await import('@/lib/contratos/televisores')
const { rutaAudioDeLaCartelera, RUTA_ESCUCHAR_LA_VOZ } = await import('@/lib/contratos/voz-del-llamado')
const { vozDesdeElBackend, vozHaciaElBackend, vozDelServidorDisponibleDesde } = await import('@/lib/voz/backend')

test('rutas del audio: televisor y cartelera del personal', () => {
  assert.equal(rutaAudioDelTelevisor('v 1'), '/api/screens/voice/v%201')
  assert.equal(rutaAudioDeLaCartelera('v-1'), '/api/tickets/board/voice/v-1')
  assert.equal(RUTA_ESCUCHAR_LA_VOZ, '/api/settings/voice/listen')
})

test('el audio del televisor lleva su token; el panel de televisores no', () => {
  assert.equal(esRutaConTokenDelTelevisor('/api/screens/voice/v-1'), true)
  assert.equal(esRutaConTokenDelTelevisor('/api/screens/board'), true)
  assert.equal(esRutaConTokenDelTelevisor('/api/screens'), false)
  assert.equal(esRutaConTokenDelTelevisor('/api/tickets/board/voice/v-1'), false)
})

test('serverVoice se lee en español', () => {
  assert.deepEqual(vozDelServidorDisponibleDesde({ available: true, format: 'wav', genders: ['female', 'male', 'otro'] }), {
    disponible: true,
    formato: 'wav',
    generos: ['mujer', 'hombre'],
    voces: [],
  })
  assert.deepEqual(vozDelServidorDisponibleDesde({ available: false }), { disponible: false, formato: null, generos: [], voces: [] })
  assert.equal(vozDelServidorDisponibleDesde(undefined), null)
})

test('serverVoice llega en la lectura y nunca vuelve en el cuerpo', () => {
  const lectura = vozDesdeElBackend({ pieces: ['patient'], version: 3, serverVoice: { available: false, format: 'mp3', genders: ['female'] } })
  assert.equal(lectura.vozDelServidor?.disponible, false)
  const cuerpo = vozHaciaElBackend(lectura.ajustes)
  assert.equal('serverVoice' in cuerpo, false)
  assert.equal('version' in cuerpo, false)
})
