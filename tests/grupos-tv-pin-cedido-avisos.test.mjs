// Los avisos del PIN general cedido a un grupo, puros: al cambiar el PIN del
// grupo que lo tiene se avisa que ese numero deja de servir; el panel solo dice
// "paso al grupo X" mientras el grupo lo conserve; y al ceder se avisa que el
// PIN actual del grupo deja de servir para televisores nuevos.
import assert from 'node:assert/strict'
import test from 'node:test'

const panel = await import('@/lib/pantallas/grupos/panel')

const CEDIDO_EN_USO = { pin: '266', cedidoAGrupo: 'Sala A', cedidoEnUso: true }
const CEDIDO_YA_CAMBIADO = { pin: '266', cedidoAGrupo: 'Sala A', cedidoEnUso: false }

test('cambiar el PIN del grupo que tiene el PIN general cedido avisa que ese numero deja de servir', () => {
  const { descripcion } = panel.confirmacionDeCambiarPinDeGrupo({ nombre: 'Sala A', pin: '266' }, CEDIDO_EN_USO)
  assert.match(descripcion, /El PIN 266 \(el que usaban los televisores nuevos\) dejará de servir\. Los televisores ya vinculados siguen igual\./)
})

test('cambiar el PIN de un grupo sin la cesion dice lo de siempre, sin nombrar el PIN general', () => {
  const otro = panel.confirmacionDeCambiarPinDeGrupo({ nombre: 'Sala B', pin: '481' }, CEDIDO_EN_USO)
  const sinGeneral = panel.confirmacionDeCambiarPinDeGrupo({ nombre: 'Sala B', pin: '481' }, null)
  for (const { titulo, descripcion } of [otro, sinGeneral]) {
    assert.equal(titulo, 'Cambiar el PIN de Sala B')
    assert.doesNotMatch(descripcion, /266/)
    assert.match(descripcion, /Los que ya estan vinculados siguen funcionando/)
  }
})

test('el aviso "paso al grupo X" sale solo mientras el grupo conserva ese PIN', () => {
  assert.match(panel.avisoDePinCedido(CEDIDO_EN_USO), /El PIN 266 paso al grupo Sala A/)
})

test('si el grupo ya cambio el PIN, el aviso dice que el PIN general fue cedido y ya no esta en uso', () => {
  const aviso = panel.avisoDePinCedido(CEDIDO_YA_CAMBIADO)
  assert.doesNotMatch(aviso, /paso al grupo/)
  assert.match(aviso, /El PIN general 266 fue cedido y ya no está en uso/)
  assert.match(aviso, /Crea un PIN general nuevo/)
})

test('sin cesion no hay aviso', () => {
  assert.equal(panel.avisoDePinCedido({ pin: '266', cedidoAGrupo: null }), null)
})

test('al ceder, la confirmacion avisa que el PIN actual del grupo deja de servir para televisores nuevos', () => {
  const { descripcion } = panel.confirmacionDeCederPin('266', { nombre: 'Sala A', pin: '481' })
  assert.match(descripcion, /El PIN actual del grupo \(481\) deja de servir para televisores nuevos/)
  assert.match(descripcion, /Los televisores nuevos que usen el PIN 266 entraran a este grupo/)
})
