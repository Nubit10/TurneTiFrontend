// Ajustes > Sonido y voz: una pregunta en vez de tres interruptores (SPEC-59).
import assert from 'node:assert/strict'
import test from 'node:test'

const { interruptoresDe, nombreDeLaVelocidad, palabrasDichas, palabrasNuevas, queSuena } = await import('@/lib/voz/que-suena')

const TODO = { sonido: true, voz: true, campana: true }

test('los tres interruptores dicen una sola cosa', () => {
  assert.equal(queSuena(TODO), 'campana-y-voz')
  assert.equal(queSuena({ ...TODO, campana: false }), 'voz')
  assert.equal(queSuena({ ...TODO, voz: false, campana: false }), 'campana')
  assert.equal(queSuena({ ...TODO, sonido: false }), 'nada')
})

test('elegir y volver a leer da lo mismo, venga de donde venga', () => {
  for (const sonido of [true, false]) {
    for (const voz of [true, false]) {
      for (const campana of [true, false]) {
        for (const eleccion of ['campana-y-voz', 'voz', 'campana', 'nada']) {
          assert.equal(queSuena(interruptoresDe(eleccion, { sonido, voz, campana })), eleccion)
        }
      }
    }
  }
})

test('en silencio se conserva la voz elegida', () => {
  assert.deepEqual(interruptoresDe('nada', TODO), { sonido: false, voz: true, campana: true })
})

test('la velocidad se dice con palabras', () => {
  assert.deepEqual([0.6, 0.8, 0.9, 1, 1.1, 1.3, 1.6].map(nombreDeLaVelocidad), ['Muy lenta', 'Lenta', 'Lenta', 'Normal', 'Rápida', 'Rápida', 'Muy rápida'])
})

test('se sabe que palabras cambiaron en la frase', () => {
  const antes = 'Ana Pérez, consultorio número 3.'
  assert.deepEqual(palabrasNuevas(antes, 'Ana Pérez, consultorio número 3, doctora Ana Ruiz.'), [4, 8])
  assert.deepEqual(palabrasNuevas(antes, 'Ana María Pérez Gómez, consultorio número 3.'), [1, 4])
  assert.deepEqual(palabrasNuevas(antes, antes), [0, 0])
  // Al quitar no hay nada nuevo que resaltar.
  assert.deepEqual(palabrasNuevas('uno dos tres', 'uno tres'), [0, 0])
})

test('las palabras se van diciendo con el audio', () => {
  const frase = 'Ana Pérez, consultorio número 3.'
  assert.equal(palabrasDichas(frase, 0), 0)
  assert.equal(palabrasDichas(frase, 0.05), 1)
  assert.equal(palabrasDichas(frase, 0.5), 3)
  assert.equal(palabrasDichas(frase, 1), 5)
})
