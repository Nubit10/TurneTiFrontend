// SPEC-26: la voz del llamado contra el Backend. Ajustes, piezas, lo que se
// dice en cada llamado, `voice.test` y los llamados de la foto ya dichos.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  AJUSTES_DE_PARTIDA,
  errorDeLaVoz,
  moverPieza,
  piezasQueFaltan,
  quitarPieza,
  vocesDeLaFotoParaDarPorDichas,
  vozDelServidorDesde,
  vozDesdeElBackend,
  vozHaciaElBackend,
  vozQueSuena,
} = await import('@/lib/voz/backend')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')
const { casillaDesdeSlot } = await import('@/lib/cartelera/backend')

const GET = {
  enabled: true,
  pieces: ['patient', 'office', 'service', 'patient', 'otra'],
  nameFormat: 'full',
  speed: 3,
  volume: 0.5,
  bell: true,
  gender: 'male',
  officePhrase: 'consultorio número {number}',
  officePhraseByService: { s1: 'consultorio número {number}, odontología' },
  officeSaidAs: { o1: 'sala rosa' },
  version: 4,
  pieceOptions: ['patient', 'office', 'service', 'professional', 'program', 'specialty'],
  previews: { example: 'Ana Ruiz, consultorio número 3.', byService: { s1: 'Odontología: ...' }, byOffice: { o1: 'sala rosa' } },
}

test('GET /settings/voice queda en español, sin piezas repetidas ni desconocidas', () => {
  const { ajustes, version, opciones, vistas } = vozDesdeElBackend(GET)
  assert.deepEqual(ajustes.piezas, ['nombre', 'consultorio', 'servicio'])
  assert.equal(ajustes.formatoNombre, 'completo')
  assert.equal(ajustes.velocidad, 1.5)
  assert.equal(ajustes.genero, 'hombre')
  assert.equal(ajustes.consultorioDicho.o1, 'sala rosa')
  assert.equal(version, 4)
  assert.equal(opciones.length, 6)
  assert.equal(vistas.ejemplo, 'Ana Ruiz, consultorio número 3.')
  assert.deepEqual(vozDesdeElBackend(null).ajustes.piezas, ['nombre', 'consultorio'])
})

test('el cuerpo que se manda va en ingles y sin frases vacias', () => {
  const cuerpo = vozHaciaElBackend({ ...vozDesdeElBackend(GET).ajustes, frasePorServicio: { s1: '  ', s2: ' x {number} ' }, consultorioDicho: { o1: '7' } })
  assert.deepEqual(cuerpo.pieces, ['patient', 'office', 'service'])
  assert.equal(cuerpo.nameFormat, 'full')
  assert.equal(cuerpo.gender, 'male')
  assert.deepEqual(cuerpo.officePhraseByService, { s2: 'x {number}' })
  assert.deepEqual(cuerpo.officeSaidAs, { o1: '7' })
})

test('SPEC-64: las voces para elegir, la elegida y lo que se manda', () => {
  const speakers = [
    { id: 'sofia', name: 'Sofía', gender: 'female', description: 'Clara, de locutora' },
    { id: 'mateo', name: 'Mateo', gender: 'male', description: 'Firme y formal' },
    { id: '', name: 'Sin id' },
  ]
  const { ajustes, vozDelServidor } = vozDesdeElBackend({ ...GET, speaker: 'mateo', serverVoice: { available: true, format: 'mp3', genders: ['female', 'male'], speakers } })
  assert.deepEqual(vozDelServidor.voces.map((v) => [v.id, v.nombre, v.genero]), [['sofia', 'Sofía', 'mujer'], ['mateo', 'Mateo', 'hombre']])
  assert.equal(vozQueSuena(ajustes, vozDelServidor.voces).nombre, 'Mateo')
  assert.equal(vozHaciaElBackend(ajustes).speaker, 'mateo')
  // Sin elegir: la primera de su genero, y el campo no viaja (un Backend viejo lo rechaza).
  const sinElegir = vozDesdeElBackend(GET).ajustes
  assert.equal(vozQueSuena(sinElegir, vozDelServidor.voces).id, 'mateo')
  assert.equal(vozQueSuena(sinElegir, []), null)
  assert.equal('speaker' in vozHaciaElBackend(sinElegir), false)
})

test('piezas: subir, bajar, quitar (nunca la ultima) y las que faltan', () => {
  assert.deepEqual(moverPieza(['nombre', 'consultorio', 'medico'], 2, -1), ['nombre', 'medico', 'consultorio'])
  assert.deepEqual(moverPieza(['nombre', 'consultorio'], 0, -1), ['nombre', 'consultorio'])
  assert.deepEqual(quitarPieza(['nombre', 'consultorio'], 'nombre'), ['consultorio'])
  assert.deepEqual(quitarPieza(['nombre'], 'nombre'), ['nombre'])
  assert.deepEqual(piezasQueFaltan(['nombre'], ['nombre', 'medico']), ['medico'])
})

test('errores antes de enviar', () => {
  assert.equal(errorDeLaVoz(AJUSTES_DE_PARTIDA), null)
  assert.match(errorDeLaVoz({ ...AJUSTES_DE_PARTIDA, piezas: [] }), /al menos un dato/)
  assert.match(errorDeLaVoz({ ...AJUSTES_DE_PARTIDA, fraseDelConsultorio: 'x'.repeat(81) }), /80/)
  assert.match(errorDeLaVoz({ ...AJUSTES_DE_PARTIDA, consultorioDicho: { o1: 'x'.repeat(41) } }), /40/)
})

test('lo que se dice: sin id o sin texto, nada', () => {
  assert.deepEqual(vozDelServidorDesde({ id: 'v1', text: 'Ana Ruiz, consultorio número 3.', volume: 2, bell: true, gender: 'female', speed: 1.2 }), {
    id: 'v1',
    texto: 'Ana Ruiz, consultorio número 3.',
    volumen: 1,
    campana: true,
    genero: 'mujer',
    velocidad: 1.2,
  })
  assert.equal(vozDelServidorDesde({ id: 'v1', text: ' ' }), null)
  assert.equal(vozDelServidorDesde({ text: 'hola' }), null)
})

const SLOT = { officeId: 'o1', officeName: 'Consultorio 3', officeNumber: 3, serviceId: 's1', serviceName: 'C. EXT.', ticketId: 't1', calledAt: '2026-12-09T15:00:00.000Z', voiceId: 'v0' }

test('ticket.called con voz: la casilla lleva el id de la voz; sin voz, la casilla de siempre', () => {
  const conVoz = interpretarMensajeDelCanal(JSON.stringify({ type: 'ticket.called', slot: SLOT, repeated: false, voice: { id: 'v9', text: 'Ana Ruiz, consultorio número 3.' } }))
  assert.equal(conVoz.evento.voz.id, 'v9')
  assert.equal(conVoz.evento.casilla.vozId, 'v9')
  const sinVoz = interpretarMensajeDelCanal(JSON.stringify({ type: 'ticket.called', slot: SLOT, repeated: true }))
  assert.equal(sinVoz.evento.voz, undefined)
  assert.equal(sinVoz.evento.repetido, true)
})

test('voice.test es una prueba de voz con su propia configuracion', () => {
  const m = interpretarMensajeDelCanal(JSON.stringify({ type: 'voice.test', voice: { id: 't1', text: 'Ejemplo.', volume: 0.4, bell: false, gender: 'male', speed: 1 } }))
  assert.equal(m.evento.tipo, 'voz.prueba')
  assert.equal(m.evento.voz.texto, 'Ejemplo.')
  assert.equal(m.evento.genero, 'hombre')
  assert.equal(interpretarMensajeDelCanal(JSON.stringify({ type: 'voice.test' })), null)
})

test('la foto trae voiceId; se dan por dichos solo los de hace mas de 20 s', () => {
  assert.equal(casillaDesdeSlot(SLOT).vozId, 'v0')
  const ahora = Date.parse('2026-12-09T15:00:30.000Z')
  const casillas = [
    { vozId: 'viejo', horaLlamado: '2026-12-09T15:00:00.000Z' },
    { vozId: 'reciente', horaLlamado: '2026-12-09T15:00:25.000Z' },
    { vozId: 'sin-hora', horaLlamado: null },
    { vozId: null, horaLlamado: '2026-12-09T14:00:00.000Z' },
  ]
  assert.deepEqual(vocesDeLaFotoParaDarPorDichas(casillas, ahora), ['viejo', 'sin-hora'])
})
