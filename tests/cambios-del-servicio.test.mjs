// Al guardar un servicio solo se manda lo que cambio: renombrar no debe anotar
// "activado/desactivado" en la auditoria ni pisar el estado que otro
// administrador acaba de cambiar.
import assert from 'node:assert/strict'
import test from 'node:test'

const { cambiosDelServicio } = await import('@/lib/turnos/cambios-del-servicio')

const CARGADO = { nombre: 'Admisiones', prefijo: 'A', modoFila: 'COMPARTIDA', activo: true }

test('solo renombrar manda solo el nombre, sin activo', () => {
  assert.deepEqual(cambiosDelServicio(CARGADO, { ...CARGADO, nombre: 'Admision central' }), { nombre: 'Admision central' })
})

test('desactivar manda solo activo', () => {
  assert.deepEqual(cambiosDelServicio(CARGADO, { ...CARGADO, activo: false }), { activo: false })
})

test('cada campo que cambio va, y ninguno que no cambio', () => {
  const cambiado = { nombre: 'Caja', prefijo: 'C', modoFila: 'POR_PROFESIONAL', activo: true }
  assert.deepEqual(cambiosDelServicio(CARGADO, cambiado), { nombre: 'Caja', prefijo: 'C', modoFila: 'POR_PROFESIONAL' })
})

test('sin cambios el cuerpo queda vacio', () => {
  assert.deepEqual(cambiosDelServicio(CARGADO, { ...CARGADO }), {})
})
