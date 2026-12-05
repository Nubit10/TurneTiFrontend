// Que casillas salen en un televisor de GRUPO (los televisores sin grupo no
// pasan por aqui: muestran todo). El programa es del medico; el consultorio
// no se asigna a mano: la casilla sale donde el medico atienda.
import assert from 'node:assert/strict'
import test from 'node:test'

const { prepararCobertura, casillaVisibleEnGrupo, idsVigentes } = await import(
  '@/lib/pantallas/grupos/visibilidad'
)

const CE = 'srv-ce'
const ODONTO = 'srv-odonto'
const casilla = (servicioId, profesionalId) => ({ servicioId, puesto: profesionalId ? `mod-1~${profesionalId}` : 'mod-1' })
const vigentes = idsVigentes({ programas: { 'pro-pym': [{ id: 'pym' }], 'pro-ambos': [{ id: 'pym' }, { id: 'cronicos' }] } })

const soloPym = prepararCobertura([{ servicioId: CE, todo: false, sinPrograma: false, programaIds: ['pym'], especialidadIds: [] }])
const soloCronicos = prepararCobertura([{ servicioId: CE, todo: false, sinPrograma: false, programaIds: ['cronicos'], especialidadIds: [] }])
const generalDeCe = prepararCobertura([{ servicioId: CE, todo: false, sinPrograma: true, programaIds: [], especialidadIds: [] }])
const odontoEntero = prepararCobertura([{ servicioId: ODONTO, todo: true, sinPrograma: false, programaIds: [], especialidadIds: [] }])

test('un grupo que no cubre el servicio de la casilla no la muestra', () => {
  assert.equal(casillaVisibleEnGrupo(odontoEntero, casilla(CE, 'pro-pym'), vigentes), false)
})

test('un grupo que cubre el servicio entero muestra cualquier medico, con o sin programa', () => {
  assert.equal(casillaVisibleEnGrupo(odontoEntero, casilla(ODONTO, 'pro-sin'), vigentes), true)
  assert.equal(casillaVisibleEnGrupo(odontoEntero, casilla(ODONTO, null), vigentes), true)
})

test('el medico con un programa cubierto sale; el de otro programa no', () => {
  assert.equal(casillaVisibleEnGrupo(soloPym, casilla(CE, 'pro-pym'), vigentes), true)
  assert.equal(casillaVisibleEnGrupo(soloCronicos, casilla(CE, 'pro-pym'), vigentes), false)
})

test('un medico con varios programas sale en todo grupo que cubra cualquiera', () => {
  assert.equal(casillaVisibleEnGrupo(soloPym, casilla(CE, 'pro-ambos'), vigentes), true)
  assert.equal(casillaVisibleEnGrupo(soloCronicos, casilla(CE, 'pro-ambos'), vigentes), true)
})

test('el medico sin programa vigente, o la casilla sin medico, sale solo si el grupo cubre "sin programa"', () => {
  assert.equal(casillaVisibleEnGrupo(generalDeCe, casilla(CE, 'pro-sin'), vigentes), true)
  assert.equal(casillaVisibleEnGrupo(generalDeCe, casilla(CE, null), vigentes), true)
  assert.equal(casillaVisibleEnGrupo(soloPym, casilla(CE, 'pro-sin'), vigentes), false)
  assert.equal(casillaVisibleEnGrupo(generalDeCe, casilla(CE, 'pro-pym'), vigentes), false)
})
