// Ajustes > Sonido y voz > Consultorios: como se dice cada uno (SPEC-59).
import assert from 'node:assert/strict'
import test from 'node:test'

const { FRASES_HECHAS, ejemploEn, fraseDelServicio, lugarDicho, palabrasDelDato, partirFrase, unirFrase } = await import('@/lib/voz/frase-del-consultorio')

const FRASES = { fraseDelConsultorio: 'consultorio número {number}', frasePorServicio: { odo: 'consultorio {number}, odontología' }, consultorioDicho: {} }
const CONSULTORIO = { id: 'c1', nombre: 'CONS 01 - CONSULTA EXTERNA', numero: 1, nombreEnPantalla: null, servicioId: 'ext' }

test('una frase se parte por el numero y se vuelve a unir igual', () => {
  for (const frase of [...FRASES_HECHAS, 'consultorio número {number}, odontología', 'sala {number} del segundo piso', 'toma de muestras', '{number}']) {
    assert.equal(unirFrase(partirFrase(frase)), frase)
  }
  assert.deepEqual(partirFrase('consultorio {number}, odontología'), { antes: 'consultorio', conNumero: true, despues: ', odontología' })
  assert.deepEqual(partirFrase('laboratorio'), { antes: 'laboratorio', conNumero: false, despues: '' })
})

test('los espacios de mientras se escribe no se guardan', () => {
  assert.equal(unirFrase({ antes: ' consultorio ', conNumero: true, despues: ' ' }), 'consultorio {number}')
  assert.equal(unirFrase({ antes: '', conNumero: false, despues: '' }), '')
})

test('manda el consultorio, luego su servicio y luego la frase general', () => {
  assert.equal(lugarDicho(FRASES, CONSULTORIO), 'consultorio número 1')
  assert.equal(lugarDicho(FRASES, { ...CONSULTORIO, servicioId: 'odo' }), 'consultorio 1, odontología')
  assert.equal(lugarDicho({ ...FRASES, consultorioDicho: { c1: 'sala rosa' } }, { ...CONSULTORIO, servicioId: 'odo' }), 'sala rosa')
  assert.equal(lugarDicho({ ...FRASES, consultorioDicho: { c1: ' 7 ' } }, { ...CONSULTORIO, servicioId: 'odo' }), 'consultorio 7, odontología')
  assert.equal(fraseDelServicio({ ...FRASES, fraseDelConsultorio: '' }, null), 'consultorio número {number}')
})

test('sin numero se dice el nombre, y el de la pantalla manda sobre el numero', () => {
  assert.equal(lugarDicho(FRASES, { ...CONSULTORIO, numero: null, nombre: 'ECOGRAFIA' }), 'ECOGRAFIA')
  assert.equal(lugarDicho(FRASES, { ...CONSULTORIO, nombreEnPantalla: 'Obstetricia' }), 'Obstetricia')
})

test('el ejemplo se dice en otro lugar sin tocar lo demas', () => {
  assert.equal(ejemploEn('Ana Pérez, consultorio número 3, doctora Ana Ruiz.', FRASES, 'sala rosa'), 'Ana Pérez, sala rosa, doctora Ana Ruiz.')
  // Una frase con signos no se lee como una expresion.
  assert.equal(ejemploEn('Ana Pérez, sala (3).', { ...FRASES, fraseDelConsultorio: 'sala ({number})' }, 'sala $1'), 'Ana Pérez, sala $1.')
  assert.equal(ejemploEn('Ana Pérez.', FRASES, 'sala rosa'), 'Ana Pérez.')
})

test('se sabe que palabras del anuncio son de cada dato', () => {
  const anuncio = 'Ana Pérez, consultorio número 3, doctora Ana Ruiz.'
  assert.deepEqual([0, 1, 2].map((i) => palabrasDelDato(anuncio, 3, i)), [[0, 2], [2, 5], [5, 8]])
  assert.deepEqual(palabrasDelDato('Ana Pérez, consultorio 3, odontología.', 2, 1), [0, 0])
  assert.deepEqual(palabrasDelDato(anuncio, 3, -1), [0, 0])
})
