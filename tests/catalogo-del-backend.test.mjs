// Servicios, programas y especialidades del Backend DigiTurno (SPEC-07): el
// Backend habla en ingles; `lib/catalogo-del-medico/backend.ts` traduce.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  cuerpoDeCambiosDelElemento,
  cuerpoDeServicio,
  cuerpoNuevoElemento,
  elementosDesdeBackend,
  listaDeLaRespuesta,
  puedeEditarServicios,
  serviciosDesdeBackend,
} = await import('@/lib/catalogo-del-medico/backend')

const PROGRAMA = {
  id: 'p1',
  name: 'PYM',
  serviceId: 's1',
  isActive: false,
  createdAt: '2026-12-06T10:00:00.000Z',
  updatedAt: '2026-12-06T10:00:00.000Z',
}

test('un programa del Backend se lee con los nombres del Frontend, inactivos incluidos', () => {
  assert.deepEqual(elementosDesdeBackend([PROGRAMA]), [
    { id: 'p1', nombre: 'PYM', servicioId: 's1', activo: false, creadoEn: '2026-12-06T10:00:00.000Z' },
  ])
})

test('un elemento mal formado se descarta sin tumbar la lista', () => {
  assert.equal(elementosDesdeBackend([PROGRAMA, { id: 'x' }, null, 'basura']).length, 1)
})

test('la lista se acepta suelta o dentro de data / items; otra cosa es vacia', () => {
  assert.equal(listaDeLaRespuesta([1, 2]).length, 2)
  assert.equal(listaDeLaRespuesta({ data: [1] }).length, 1)
  assert.equal(listaDeLaRespuesta({ items: [1, 2, 3] }).length, 3)
  assert.deepEqual(listaDeLaRespuesta({ message: 'no' }), [])
  assert.deepEqual(listaDeLaRespuesta(null), [])
})

test('crear manda name y serviceId, con el nombre sin espacios de sobra', () => {
  assert.deepEqual(cuerpoNuevoElemento('  PYM  ', 's1'), { name: 'PYM', serviceId: 's1' })
})

test('el PATCH nunca lleva serviceId (el Backend responde 400)', () => {
  assert.deepEqual(cuerpoDeCambiosDelElemento({ nombre: ' PYM adultos ' }), { name: 'PYM adultos' })
  assert.deepEqual(cuerpoDeCambiosDelElemento({ activo: false }), { isActive: false })
  assert.equal('serviceId' in cuerpoDeCambiosDelElemento({ nombre: 'a', activo: true }), false)
})

test('un servicio del Backend se traduce, con su modo de fila', () => {
  const [compartido, porProfesional] = serviciosDesdeBackend([
    { id: 's1', name: 'Admisiones', prefix: 'A', queueMode: 'SHARED', isActive: true },
    { id: 's2', name: 'Odontología', prefix: 'O', queueMode: 'BY_PROFESSIONAL', isActive: false },
  ])
  assert.deepEqual(compartido, { id: 's1', nombre: 'Admisiones', modoFila: 'COMPARTIDA', activo: true })
  assert.equal(porProfesional.modoFila, 'POR_PROFESIONAL')
  assert.equal(porProfesional.activo, false)
})

test('el cuerpo de un servicio solo lleva lo que cambia, en ingles', () => {
  assert.deepEqual(cuerpoDeServicio({ activo: false }), { isActive: false })
  assert.deepEqual(cuerpoDeServicio({ nombre: ' Odontología ', modoFila: 'POR_PROFESIONAL', activo: true }), {
    name: 'Odontología',
    queueMode: 'BY_PROFESSIONAL',
    isActive: true,
  })
})

test('editar pide la seccion services; el administrador sin lista propia puede', () => {
  assert.equal(puedeEditarServicios({ rol: 'ADMINISTRADOR', secciones: null }), true)
  assert.equal(puedeEditarServicios({ rol: 'ADMISIONISTA', secciones: null }), false)
  assert.equal(puedeEditarServicios({ rol: 'ADMISIONISTA', secciones: ['professionals'] }), false)
  assert.equal(puedeEditarServicios({ rol: 'ADMISIONISTA', secciones: ['services'] }), true)
  assert.equal(puedeEditarServicios({ rol: 'ADMINISTRADOR', secciones: ['offices'] }), false)
})

test('el servicio de Admisiones llega marcado: se maneja en Admisiones (SPEC-52)', () => {
  const [admisiones, caja] = serviciosDesdeBackend([
    { id: 's1', name: 'Admisiones', queueMode: 'SHARED', isActive: true, isAdmissions: true },
    { id: 's2', name: 'Caja', queueMode: 'SHARED', isActive: true, isAdmissions: false },
  ])
  assert.equal(admisiones.esAdmisiones, true)
  assert.equal(caja.esAdmisiones, undefined)
})
