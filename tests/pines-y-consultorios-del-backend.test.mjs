// PIN de medicos (`/api/professional-pins`) y Consultorios (`/api/offices`)
// contra el Backend en ingles.
import assert from 'node:assert/strict'
import test from 'node:test'

const { pinesDesdeBackend, pinSorteadoDesdeBackend, rutaPinDelMedico, RUTA_PINES_DE_MEDICOS } = await import(
  '@/lib/consultorio/pines-del-backend'
)
const { cuerpoDeConsultorio, idDelConsultorioCreado } = await import('@/lib/citas/backend')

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

test('Consultorio: el alta no lleva number y la edicion si', () => {
  assert.deepEqual(cuerpoDeConsultorio({ nombre: 'CONS 01', servicioId: null, numero: 1, activo: true }, true), {
    name: 'CONS 01',
    serviceId: null,
    isActive: true,
  })
  assert.deepEqual(cuerpoDeConsultorio({ nombre: 'CONS 02', servicioId: 's-1', numero: null }, false), {
    name: 'CONS 02',
    serviceId: 's-1',
    number: null,
  })
  assert.deepEqual(cuerpoDeConsultorio({ activo: false }, false), { isActive: false })
  assert.equal(idDelConsultorioCreado({ id: 'o-1' }), 'o-1')
  assert.equal(idDelConsultorioCreado({ office: { id: 'o-2' } }), 'o-2')
})
