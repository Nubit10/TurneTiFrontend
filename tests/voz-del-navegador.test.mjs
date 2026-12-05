// LA VOZ DEL NAVEGADOR (`speechSynthesis`), respaldo del audio del servidor.
//
// En un Windows sin voces en español instaladas, Chrome solo ofrece las de
// Google ("Google español"), que llegan tarde (`voiceschanged`). Si no hay
// ninguna en español NO se habla: una voz en ingles leyendo un nombre en
// español confunde a la sala. Queda la campana.
import assert from 'node:assert/strict'
import test from 'node:test'

const { elegirVozEnEspanol, generoDeLaVoz, vozParaHablar } = await import('@/lib/turnos/voz-del-navegador')

const voz = (name, lang) => ({ name, lang })
const DAVID = voz('Microsoft David', 'en-US')
const GOOGLE_ES = voz('Google español', 'es-ES')
const GOOGLE_US = voz('Google español de Estados Unidos', 'es-US')
const SALOME = voz('Microsoft Salome', 'es-CO')

test('prefiere la voz de Colombia sobre cualquier otra en español', () => {
  assert.equal(elegirVozEnEspanol([DAVID, GOOGLE_ES, SALOME, GOOGLE_US]), SALOME)
})

test('sin voz de Colombia prefiere la latinoamericana sobre la de España', () => {
  assert.equal(elegirVozEnEspanol([DAVID, GOOGLE_ES, GOOGLE_US]), GOOGLE_US)
})

test('acepta cualquier voz es-*, sin importar mayusculas ni guion bajo', () => {
  const rara = voz('Otra', 'ES_es')
  assert.equal(elegirVozEnEspanol([DAVID, rara]), rara)
})

test('sin ninguna voz en español no elige ninguna', () => {
  assert.equal(elegirVozEnEspanol([DAVID]), null)
  assert.equal(elegirVozEnEspanol([]), null)
})

test('con voz en español habla con ella y en su lengua', () => {
  assert.deepEqual(vozParaHablar([DAVID, GOOGLE_ES], 'mujer'), { voz: GOOGLE_ES, lang: 'es-ES' })
})

test('sin voz en español no hay con que hablar: nunca la voz por defecto en ingles', () => {
  assert.equal(vozParaHablar([DAVID, voz('Microsoft Zira', 'en-US')], 'mujer'), null)
  assert.equal(vozParaHablar([], 'hombre'), null)
})

const RAUL = voz('Microsoft Raul - Spanish (Mexico)', 'es-MX')
const SABINA = voz('Microsoft Sabina - Spanish (Mexico)', 'es-MX')
const GONZALO = voz('Microsoft Gonzalo Online (Natural) - Spanish (Colombia)', 'es-CO')
const ALVARO = voz('Microsoft Álvaro', 'es-ES')

test('reconoce el genero por el nombre de las voces conocidas, con o sin tilde', () => {
  assert.equal(generoDeLaVoz(SABINA), 'mujer')
  assert.equal(generoDeLaVoz(SALOME), 'mujer')
  assert.equal(generoDeLaVoz(GOOGLE_US), 'mujer')
  assert.equal(generoDeLaVoz(RAUL), 'hombre')
  assert.equal(generoDeLaVoz(ALVARO), 'hombre')
  assert.equal(generoDeLaVoz(DAVID), null)
})

test('elige la voz en español del genero pedido aunque haya otra mas cercana al acento', () => {
  assert.equal(vozParaHablar([SALOME, RAUL], 'hombre')?.voz, RAUL)
  assert.equal(vozParaHablar([GONZALO, SABINA], 'mujer')?.voz, SABINA)
  assert.equal(vozParaHablar([GONZALO, SABINA], 'hombre')?.voz, GONZALO)
})

test('sin voz en español del genero pedido usa otra en español, nunca una en ingles', () => {
  assert.equal(vozParaHablar([DAVID, GOOGLE_ES], 'hombre')?.voz, GOOGLE_ES)
})

test('la eleccion no depende del orden en que el navegador entrega las voces', () => {
  const voces = [GOOGLE_ES, GOOGLE_US, SABINA, RAUL, DAVID]
  for (const genero of ['mujer', 'hombre']) {
    const elegida = vozParaHablar(voces, genero)?.voz
    assert.equal(vozParaHablar([...voces].reverse(), genero)?.voz, elegida)
  }
})

const PABLO = voz('Microsoft Pablo - Spanish (Spain)', 'es-ES')
const TOMAS = voz('Microsoft Tomas Online (Natural) - Spanish (Argentina)', 'es-AR')

test('con voz de hombre pedida, una latina de mujer gana a un hombre de España', () => {
  assert.equal(vozParaHablar([PABLO, SALOME], 'hombre')?.voz, SALOME)
  assert.equal(vozParaHablar([PABLO, GOOGLE_US], 'hombre')?.voz, GOOGLE_US)
})

test('el genero decide solo entre las voces latinas', () => {
  assert.equal(vozParaHablar([PABLO, SALOME, RAUL], 'hombre')?.voz, RAUL)
  assert.equal(vozParaHablar([PABLO, TOMAS, SALOME], 'hombre')?.voz, TOMAS)
})

test('otras voces americanas (es-AR) van antes que las de España', () => {
  assert.equal(elegirVozEnEspanol([GOOGLE_ES, TOMAS]), TOMAS)
})

test('España solo como ultimo recurso, y alli tambien respeta el genero', () => {
  assert.equal(vozParaHablar([DAVID, GOOGLE_ES, PABLO], 'hombre')?.voz, PABLO)
  assert.equal(vozParaHablar([DAVID, GOOGLE_ES, PABLO], 'mujer')?.voz, GOOGLE_ES)
})
