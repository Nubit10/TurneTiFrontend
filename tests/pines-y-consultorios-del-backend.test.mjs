// PIN de medicos (`/api/professional-pins`) y Consultorios (`/api/offices`)
// contra el Backend en ingles.
import assert from 'node:assert/strict'
import test from 'node:test'

const { pinesDesdeBackend, pinSorteadoDesdeBackend, rutaPinDelMedico, RUTA_PINES_DE_MEDICOS } = await import(
  '@/lib/consultorio/pines-del-backend'
)
const { cuerpoDeConsultorio, modulosDesdeBackend } = await import('@/lib/citas/backend')

test('PIN: rutas en ingles y por recurso', () => {
  assert.equal(RUTA_PINES_DE_MEDICOS, '/api/professional-pins')
  assert.equal(rutaPinDelMedico('p-1'), '/api/professionals/p-1/pin')
})

test('PIN: lista con el PIN anidado, jornada y consultorio', () => {
  const { medicos, modo, frenoGlobal } = pinesDesdeBackend([
    {
      professionalId: 'p-1',
      name: 'Ana Pérez',
      shift: 'AFTERNOON',
      office: { name: 'CONS 03' },
      pin: { pin: '123', isActive: false, updatedAt: '2026-12-09T10:00:00Z' },
    },
    { id: 'p-2', name: 'Luis Gómez', shift: 'MORNING', pin: null },
    { name: 'sin id' },
  ])
  assert.equal(modo, 'PIN')
  assert.equal(frenoGlobal, null)
  assert.equal(medicos.length, 2)
  assert.deepEqual(medicos[0], {
    profesionalId: 'p-1',
    nombre: 'Ana Pérez',
    activo: true,
    jornada: 'TARDE',
    consultorio: 'CONS 03',
    pin: { profesionalId: 'p-1', activo: false, actualizadoEn: '2026-12-09T10:00:00Z', pin: '123', formato: null },
  })
  assert.equal(medicos[1].pin, null)
  assert.equal(medicos[1].jornada, 'MANANA')
})

test('PIN: lista dentro de un objeto con el freno global', () => {
  const datos = pinesDesdeBackend({
    professionals: [{ professional: { id: 'p-9', name: 'Eva' }, pin: { isActive: true } }],
    globalLock: { until: '2026-12-09T12:00:00Z' },
  })
  assert.equal(datos.medicos[0].profesionalId, 'p-9')
  assert.equal(datos.medicos[0].pin?.pin, null)
  assert.deepEqual(datos.frenoGlobal, { hasta: '2026-12-09T12:00:00Z' })
})

test('PIN: el sorteo devuelve el PIN', () => {
  assert.equal(pinSorteadoDesdeBackend({ pin: '482' }), '482')
  assert.equal(pinSorteadoDesdeBackend({ pin: { value: '777' } }), '777')
  assert.equal(pinSorteadoDesdeBackend(null), null)
})

test('Consultorio: el alta va en una sola peticion, con numero, televisores y nombre en la pantalla', () => {
  const datos = { nombre: 'CONS 12', servicioId: 's-1', numero: 21, televisorIds: ['t-1'], nombreEnPantalla: 'Rayos X', activo: true }
  assert.deepEqual(cuerpoDeConsultorio(datos, true), {
    name: 'CONS 12',
    serviceId: 's-1',
    isActive: true,
    number: 21,
    screenName: 'Rayos X',
    screenIds: ['t-1'],
  })
  // Elegir ninguno se dice; al editar, el televisor no va: se cambia en Televisores (SPEC-73).
  assert.deepEqual(cuerpoDeConsultorio({ nombre: 'CONS 12', televisorIds: [] }, true).screenIds, [])
  assert.equal('screenIds' in cuerpoDeConsultorio({ nombre: 'CONS 12', televisorIds: ['t-1'] }, false), false)
  // Lo que se deja vacio no se manda.
  assert.deepEqual(cuerpoDeConsultorio({ nombre: 'CONS 01', servicioId: null, numero: null, nombreEnPantalla: null }, true), {
    name: 'CONS 01',
    serviceId: null,
  })
})

test('Consultorio: al editar, null quita y lo que no viene no se toca', () => {
  assert.deepEqual(cuerpoDeConsultorio({ nombre: 'CONS 02', servicioId: 's-1', numero: null, nombreEnPantalla: null }, false), {
    name: 'CONS 02',
    serviceId: 's-1',
    number: null,
    screenName: null,
  })
  assert.deepEqual(cuerpoDeConsultorio({ activo: false }, false), { isActive: false })
})

test('Consultorio: el personal ve name aunque label traiga lo del paciente', () => {
  const [m] = modulosDesdeBackend([
    { id: 'o-1', name: 'CONS 05 - OBSTETRICIA', screenName: 'Obstetricia', number: null, effectiveNumber: null, label: 'Obstetricia', serviceId: 's-1', isActive: true },
  ])
  assert.equal(m.nombre, 'CONS 05 - OBSTETRICIA')
  assert.equal(m.nombreEnPantalla, 'Obstetricia')
  assert.equal(modulosDesdeBackend([{ id: 'o-2', name: 'CONS 06', screenName: null }])[0].nombreEnPantalla, null)
})

test('una ventanilla de admisiones llega marcada: no sale en Consultorios (SPEC-52)', () => {
  const [ventanilla, consultorio] = modulosDesdeBackend([
    { id: 'v', name: 'Ventanilla 1', isDesk: true },
    { id: 'c', name: 'CONS 05', isDesk: false },
  ])
  assert.equal(ventanilla.esVentanilla, true)
  assert.equal(consultorio.esVentanilla, undefined)
})
