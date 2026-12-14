// Programas y especialidades del servicio: el repetido se avisa antes de
// mandarlo (sin tildes ni mayusculas) y las sugerencias no repiten lo que hay.
import assert from 'node:assert/strict'
import test from 'node:test'

const { nombreComparable, problemaDelNombre, sugerenciasDisponibles } = await import('@/lib/catalogo-del-medico/nombres')

const HAY = [
  { id: 'a', nombre: 'Pediatría' },
  { id: 'b', nombre: 'PYM' },
]

test('compara sin tildes, mayusculas ni espacios de mas', () => {
  assert.equal(nombreComparable('  Pediatría   infantil '), 'pediatria infantil')
})

test('avisa el repetido con el nombre que ya existe', () => {
  assert.equal(problemaDelNombre('pediatria', HAY), 'Ya existe «Pediatría» en este servicio.')
})

test('al renombrar, su propio nombre no cuenta como repetido', () => {
  assert.equal(problemaDelNombre('Pediatria', HAY, 'a'), null)
})

test('muy corto o muy largo', () => {
  assert.equal(problemaDelNombre(' a ', HAY), 'Escribe al menos 2 letras.')
  assert.equal(problemaDelNombre('x'.repeat(61), HAY), 'Máximo 60 letras.')
  assert.equal(problemaDelNombre('Ginecología', HAY), null)
})

test('las sugerencias quitan lo que ya esta, en su orden', () => {
  assert.deepEqual(sugerenciasDisponibles(['PYM', 'Crónicos', 'pediatria', 'Vacunación'], HAY), ['Crónicos', 'Vacunación'])
})
