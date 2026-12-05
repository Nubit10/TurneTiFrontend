// El bloqueo del desplazamiento de la pagina mientras hay ventanas abiertas:
// varias a la vez, cerradas en cualquier orden, nunca dejan la pagina trabada.
import assert from 'node:assert/strict'
import test from 'node:test'

const { crearBloqueoDeDesplazamiento } = await import('@/lib/ui/bloqueo-de-desplazamiento')

function cuerpoFalso(overflow = '') {
  return { style: { overflow } }
}

function bloqueoSobre(cuerpo) {
  return crearBloqueoDeDesplazamiento(() => cuerpo)
}

test('una ventana bloquea y al cerrarla la pagina vuelve a desplazarse', () => {
  const cuerpo = cuerpoFalso()
  const bloqueo = bloqueoSobre(cuerpo)
  const liberar = bloqueo.bloquear()
  assert.equal(cuerpo.style.overflow, 'hidden')
  liberar()
  assert.equal(cuerpo.style.overflow, '')
})

test('dos ventanas cerradas en orden inverso dejan la pagina libre', () => {
  const cuerpo = cuerpoFalso()
  const bloqueo = bloqueoSobre(cuerpo)
  const liberarDetalle = bloqueo.bloquear()
  const liberarConfirmacion = bloqueo.bloquear()
  liberarConfirmacion()
  assert.equal(cuerpo.style.overflow, 'hidden')
  liberarDetalle()
  assert.equal(cuerpo.style.overflow, '')
})

test('dos ventanas cerradas en el mismo orden en que se abrieron dejan la pagina libre', () => {
  const cuerpo = cuerpoFalso()
  const bloqueo = bloqueoSobre(cuerpo)
  const liberarDetalle = bloqueo.bloquear()
  const liberarConfirmacion = bloqueo.bloquear()
  liberarDetalle()
  assert.equal(cuerpo.style.overflow, 'hidden')
  liberarConfirmacion()
  assert.equal(cuerpo.style.overflow, '')
})

test('liberar dos veces la misma ventana no suelta el bloqueo de otra', () => {
  const cuerpo = cuerpoFalso()
  const bloqueo = bloqueoSobre(cuerpo)
  const liberarMenu = bloqueo.bloquear()
  const liberarVentana = bloqueo.bloquear()
  liberarVentana()
  liberarVentana()
  assert.equal(cuerpo.style.overflow, 'hidden')
  liberarMenu()
  assert.equal(cuerpo.style.overflow, '')
})

test('al soltar el ultimo devuelve el overflow que el cuerpo tenia antes', () => {
  const cuerpo = cuerpoFalso('clip')
  const bloqueo = bloqueoSobre(cuerpo)
  bloqueo.bloquear()()
  assert.equal(cuerpo.style.overflow, 'clip')
})

test('sin ventanas abiertas, un bloqueo huerfano se limpia', () => {
  const cuerpo = cuerpoFalso('hidden')
  const bloqueo = bloqueoSobre(cuerpo)
  bloqueo.limpiarSiQuedoTrabado()
  assert.equal(cuerpo.style.overflow, '')
})

test('con una ventana abierta, la limpieza no toca el bloqueo legitimo', () => {
  const cuerpo = cuerpoFalso()
  const bloqueo = bloqueoSobre(cuerpo)
  bloqueo.bloquear()
  bloqueo.limpiarSiQuedoTrabado()
  assert.equal(cuerpo.style.overflow, 'hidden')
})

test('sin documento (render en servidor) no falla y no bloquea nada', () => {
  const bloqueo = crearBloqueoDeDesplazamiento(() => null)
  const liberar = bloqueo.bloquear()
  liberar()
  bloqueo.limpiarSiQuedoTrabado()
})
