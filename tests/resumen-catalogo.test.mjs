// Las cuatro cifras de la cabecera de Profesionales, Consultorios y Servicios.
//
// Se cuentan sobre el catalogo COMPLETO y con la agenda de hoy al lado: "con
// agenda" es quien tiene citas hoy, "sin agenda" es quien esta activo y hoy no
// tiene ni una, y los inactivos van aparte. Si estas cifras se equivocan, la
// administracion cree que un consultorio trabaja hoy cuando no, o al reves.
import assert from 'node:assert/strict'
import test from 'node:test'

const { resumirCatalogo } = await import('@/lib/turnos/resumen-catalogo')

const elemento = (id, activo) => ({ id, activo })
const conAgendaHoy = (...ids) => (e) => ids.includes(e.id)

test('un catalogo vacio da cuatro ceros', () => {
  assert.deepEqual(resumirCatalogo([], () => false), {
    total: 0,
    conAgenda: 0,
    sinAgenda: 0,
    inactivos: 0,
  })
})

test('separa a los activos que atienden hoy de los que no tienen citas', () => {
  const catalogo = [elemento('a', true), elemento('b', true), elemento('c', true)]
  const resumen = resumirCatalogo(catalogo, conAgendaHoy('a'))
  assert.equal(resumen.total, 3)
  assert.equal(resumen.conAgenda, 1)
  assert.equal(resumen.sinAgenda, 2)
  assert.equal(resumen.inactivos, 0)
})

test('un inactivo sin citas cuenta como inactivo y no como sin agenda', () => {
  const resumen = resumirCatalogo([elemento('a', false)], () => false)
  assert.equal(resumen.inactivos, 1)
  assert.equal(resumen.sinAgenda, 0)
})

test('un inactivo que aun tiene citas hoy sale en con agenda y en inactivos', () => {
  // Las citas ya estaban cargadas cuando se apago: siguen siendo de hoy y la
  // tarjeta no puede esconderlas.
  const resumen = resumirCatalogo([elemento('a', false)], conAgendaHoy('a'))
  assert.equal(resumen.conAgenda, 1)
  assert.equal(resumen.inactivos, 1)
  assert.equal(resumen.sinAgenda, 0)
})
