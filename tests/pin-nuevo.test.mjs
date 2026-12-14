// SPEC-40: el medico entra solo con su PIN `AAA-999999`; el PIN viejo de 6
// digitos va con el codigo del hospital hasta el 2026-12-28. Y el panel
// "PIN de medicos" distingue v1 / v2.
import assert from 'node:assert/strict'
import test from 'node:test'

const { pinAlEscribir, tipoDePin, tecladoDelPin, cuerpoDelIngreso, negocioDelIngreso } = await import('@/lib/consultorio/pin-nuevo')
const { pinesDesdeBackend, pinSorteadoDesdeBackend, pinesPasadosDesdeBackend, formatoDelPin } = await import('@/lib/consultorio/pines-del-backend')

test('el PIN se escribe en mayusculas y con guion solo tras la 3.ª letra', () => {
  assert.equal(pinAlEscribir('jp'), 'JP')
  assert.equal(pinAlEscribir('jpg'), 'JPG')
  assert.equal(pinAlEscribir('jpg4'), 'JPG-4')
  assert.equal(pinAlEscribir('jpg482193'), 'JPG-482193')
  assert.equal(pinAlEscribir('JPG 482193'), 'JPG-482193')
  assert.equal(pinAlEscribir('JPG-482193999'), 'JPG-482193')
  assert.equal(pinAlEscribir('JPG-'), 'JPG')
  assert.equal(pinAlEscribir('j1'), 'J')
})

test('un PIN que empieza por digito es el viejo: solo 6 digitos', () => {
  assert.equal(pinAlEscribir('482 193'), '482193')
  assert.equal(pinAlEscribir('4821937'), '482193')
  assert.equal(tipoDePin('482193'), 'viejo')
  assert.equal(tipoDePin('jpg482193'), 'nuevo')
  assert.equal(tipoDePin('JPG-4821'), 'incompleto')
})

test('teclado de letras para las 3 primeras, numerico despues', () => {
  assert.equal(tecladoDelPin(''), 'text')
  assert.equal(tecladoDelPin('JP'), 'text')
  assert.equal(tecladoDelPin('JPG'), 'numeric')
  assert.equal(tecladoDelPin('4'), 'numeric')
})

test('el cuerpo del ingreso: el PIN nuevo solo, el viejo con el codigo del hospital', () => {
  assert.deepEqual(cuerpoDelIngreso('jpg482193', 'hospital-chinu'), { pin: 'JPG-482193' })
  assert.deepEqual(cuerpoDelIngreso('482193', ' hospital-chinu '), { pin: '482193', businessCode: 'hospital-chinu' })
  assert.equal(cuerpoDelIngreso('482193', ''), null)
  assert.equal(cuerpoDelIngreso('JPG-48', 'x'), null)
})

test('el negocio del ingreso: nombre y logo https', () => {
  assert.deepEqual(negocioDelIngreso({ business: { id: 'b', name: 'Hospital San Rafael', code: 'h', logoUrl: 'https://res.cloudinary.com/l.png' } }), {
    nombre: 'Hospital San Rafael',
    logo: 'https://res.cloudinary.com/l.png',
  })
  assert.deepEqual(negocioDelIngreso({ business: { name: 'H', logoUrl: null } }), { nombre: 'H', logo: null })
  assert.equal(negocioDelIngreso({ professional: { name: 'Ana' } }), null)
})

test('PIN de medicos: format v1 / v2 y el valor con guion', () => {
  const { medicos } = pinesDesdeBackend([
    { id: 'm1', name: 'Ana', pin: { isActive: true, format: 'v2', value: 'JPG-482193' } },
    { id: 'm2', name: 'Luis', pin: { isActive: true, format: 'v1', value: '482913' } },
    { id: 'm3', name: 'Eva', pin: { isActive: false, value: 'ABC-111222' } },
  ])
  assert.equal(medicos[0].pin.pin, 'JPG-482193')
  assert.equal(medicos[0].pin.formato, 'v2')
  assert.equal(medicos[1].pin.formato, 'v1')
  assert.equal(medicos[2].pin.formato, 'v2')
  assert.equal(formatoDelPin(undefined, null), null)
  assert.equal(pinSorteadoDesdeBackend({ pin: 'JPG-482193', format: 'v2' }), 'JPG-482193')
  assert.equal(pinesPasadosDesdeBackend({ upgraded: 7 }), 7)
  assert.equal(pinesPasadosDesdeBackend(null), 0)
})
