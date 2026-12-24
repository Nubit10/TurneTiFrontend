/**
 * SPEC-65: en el televisor, un diente en odontologia y un fonendoscopio en las
 * demas consultas; una ventanilla no lleva dibujo.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { iconoDelLugar, iconoDesdeElBackend } = await import('@/lib/turnos/icono-del-lugar')
const { casillaDesdeSlot } = await import('@/lib/cartelera/backend')

const casilla = (servicioNombre, moduloNombre = 'Consultorio 1', extra = {}) => ({ servicioNombre, moduloNombre, ...extra })

test('dos «Consultorio 1» se distinguen por su dibujo', () => {
  assert.equal(iconoDelLugar(casilla('Consulta externa')), 'fonendoscopio')
  assert.equal(iconoDelLugar(casilla('Odontología')), 'diente')
})

test('se deduce por el servicio, el consultorio o el programa, con o sin tildes', () => {
  assert.equal(iconoDelLugar(casilla('ODONTOLOGÍA')), 'diente')
  assert.equal(iconoDelLugar(casilla('Consulta externa', 'CONS 03 - ODONTOLOGIA')), 'diente')
  assert.equal(iconoDelLugar(casilla('Consulta externa', 'Consultorio 2', { programa: 'Higiene oral' })), 'diente')
  assert.equal(iconoDelLugar(casilla('Pediatría')), 'fonendoscopio')
})

test('una ventanilla no lleva dibujo', () => {
  assert.equal(iconoDelLugar(casilla('Admisiones', 'Ventanilla 1', { esAdmision: true })), null)
  assert.equal(iconoDelLugar(casilla('Caja', 'Ventanilla 2')), null)
})

test('manda lo que diga el Backend; si no lo manda, se deduce', () => {
  assert.equal(iconoDesdeElBackend('tooth'), 'diente')
  assert.equal(iconoDesdeElBackend('stethoscope'), 'fonendoscopio')
  assert.equal(iconoDesdeElBackend(null), null)
  assert.equal(iconoDesdeElBackend('nuevo'), null)
  const slot = { officeId: 'o', officeName: 'Toma de muestras', officeNumber: null, serviceId: 's', serviceName: 'Laboratorio', ticketId: null }
  assert.equal(iconoDelLugar(casillaDesdeSlot({ ...slot, icon: null })), null)
  assert.equal(iconoDelLugar(casillaDesdeSlot({ ...slot, icon: 'tooth' })), 'diente')
  assert.equal(iconoDelLugar(casillaDesdeSlot(slot)), 'fonendoscopio')
})
