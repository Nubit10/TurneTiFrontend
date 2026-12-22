// Entregar turno y Ventanilla contra el Backend (SPEC-32).
import assert from 'node:assert/strict'
import test from 'node:test'

const v = await import('@/lib/ventanilla/backend')
const { RUTA_DE_LA_LLAVE } = await import('@/lib/ajustes-del-negocio/backend')
const { puedeVerSeccion } = await import('@/lib/permissions/rutas')
const { rutaDelEscritorio, rutaDeAccion } = await import('@/lib/contratos/ventanilla')

test('servicios de entrega y turno entregado con su comprobante', () => {
  assert.deepEqual(v.serviciosDeEntregaDesdeBackend([{ id: 's1', name: 'Caja', prefix: 'CAJ', waiting: 3 }, { id: 'x' }]), [
    { id: 's1', nombre: 'Caja', esperando: 3 },
  ])
  const t = v.turnoEntregadoDesdeBackend({
    ticket: { id: 't4', code: 'CAJ-004', status: 'WAITING' },
    receipt: { code: 'CAJ-004', service: 'Caja', professional: null, office: null, officeNumber: null, appointmentTime: null, patientName: 'Ana Pérez', ahead: 3 },
  })
  assert.equal(t.turnoId, 't4')
  assert.equal(t.comprobante.paciente, 'Ana Pérez')
  assert.equal(t.comprobante.profesional, null)
  assert.equal(t.comprobante.horaCita, null)
  assert.equal(t.comprobante.antes, 3)
  assert.equal(v.turnoEntregadoDesdeBackend({}), null)
})

test('opciones y escritorio de la ventanilla', () => {
  const o = v.opcionesDeVentanillaDesdeBackend([
    { id: 's1', name: 'Caja', prefix: 'CAJ', waiting: 2, offices: [{ id: 'o1', name: 'Ventanilla 1', number: 1, generic: false }, { id: 'o9', name: 'Comodín', number: null, generic: true }] },
  ])
  assert.equal(o[0].ventanillas.length, 2)
  assert.equal(o[0].ventanillas[1].generica, true)

  const e = v.escritorioDesdeBackend({
    service: { id: 's1', name: 'Caja', prefix: 'CAJ' },
    office: { id: 'o1', name: 'Ventanilla 1', number: 1 },
    waiting: [{ id: 't2', patientName: 'Luis Gómez', arrivedAt: '2026-12-10T13:00:00Z', waitingMinutes: 7 }],
    open: { id: 't1', code: 'CAJ-001', patientName: 'Ana Pérez', timesCalled: 2, calledAt: '2026-12-10T13:05:00Z' },
  })
  assert.equal(e.fila[0].minutosEsperando, 7)
  assert.equal(e.fila[0].nombre, 'Luis Gómez')
  assert.equal(e.abierto.nombre, 'Ana Pérez')
  assert.equal(e.abierto.vecesLlamado, 2)
  assert.equal(v.escritorioDesdeBackend({ service: {} }), null)
  assert.equal(v.resultadoDesdeBackend({ ticket: { id: 't2', code: 'CAJ-002', timesCalled: 1 }, closed: { id: 't1', patientName: 'Ana Pérez' } }).cerrado.nombre, 'Ana Pérez')
  assert.equal(v.resultadoDesdeBackend({ ticket: { id: 't2', code: 'CAJ-002' }, alreadyApplied: true }).yaHecho, true)
})

test('errores: fila vacia, pantalla vieja, ventanilla ocupada', () => {
  assert.deepEqual(v.clasificarErrorDeVentanilla(404, { message: 'No hay pacientes en espera.' }, true), { tipo: 'fila-vacia' })
  const vieja = v.clasificarErrorDeVentanilla(409, { code: 'stale_screen', openTicket: { id: 't3', patientName: 'Rosa Díaz' } }, true)
  assert.equal(vieja.tipo, 'pantalla-vieja')
  assert.equal(vieja.abierto.nombre, 'Rosa Díaz')
  assert.deepEqual(v.clasificarErrorDeVentanilla(409, { code: 'stale_screen', openTicket: null }, false), { tipo: 'pantalla-vieja', abierto: null })
  assert.deepEqual(v.clasificarErrorDeVentanilla(409, { message: 'Ventanilla 1 lo está usando Ana' }, true), { tipo: 'ventanilla-ocupada' })
  assert.deepEqual(v.clasificarErrorDeVentanilla(409, { message: 'ya cerrado' }, false), { tipo: 'otro' })
  assert.deepEqual(v.clasificarErrorDeVentanilla(404, {}, false), { tipo: 'otro' })
})

test('que eventos releen la ventanilla', () => {
  assert.equal(v.interesaALaVentanilla({ tipo: 'fila.cambiada', servicioId: 's1', profesionalId: null }, 's1'), true)
  assert.equal(v.interesaALaVentanilla({ tipo: 'fila.cambiada', servicioId: 's2', profesionalId: null }, 's1'), false)
  assert.equal(v.interesaALaVentanilla({ tipo: 'fila.cambiada', servicioId: 's1', profesionalId: 'p1' }, 's1'), false)
  assert.equal(v.interesaALaVentanilla({ tipo: 'dia.cambiado' }, 's1'), true)
  assert.equal(v.interesaALaVentanilla({ tipo: 'modulo.liberado', moduloId: 'o1' }, 's1'), true)
  assert.equal(v.interesaALaVentanilla({ tipo: 'cartelera.cambiada' }, 's1'), false)
})

test('la ventanilla guardada vale solo si sigue entre las opciones', () => {
  const guardada = v.leerVentanillaGuardada(JSON.stringify({ servicioId: 's1', ventanillaId: 'o1' }))
  const opciones = [{ id: 's1', nombre: 'Caja', esperando: 0, ventanillas: [{ id: 'o1', nombre: 'Ventanilla 1', numero: 1, generica: false }] }]
  assert.deepEqual(v.eleccionVigente(guardada, opciones), { servicioId: 's1', ventanillaId: 'o1' })
  assert.equal(v.eleccionVigente({ servicioId: 's1', ventanillaId: 'o2' }, opciones), null)
  assert.equal(v.leerVentanillaGuardada('{roto'), null)
  assert.equal(v.rotuloDeVentanilla({ nombre: 'Ventanilla 1', numero: 1 }), 'Ventanilla 1')
  assert.equal(v.rotuloDeVentanilla({ nombre: 'Caja rápida', numero: 2 }), 'Ventanilla 2 · Caja rápida')
  assert.equal(v.minutosLegibles(65), '1 h 05 min')
})

test('rutas y llaves walk-in y counter', () => {
  assert.equal(rutaDelEscritorio('s 1', 'o1'), '/api/counter?serviceId=s%201&officeId=o1')
  assert.equal(rutaDeAccion('t1', 'repeat'), '/api/counter/tickets/t1/repeat')
  assert.equal(RUTA_DE_LA_LLAVE['walk-in'], '/operador/entregar-turno')
  assert.equal(RUTA_DE_LA_LLAVE.counter, '/operador/ventanilla')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/operador/ventanilla'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador/ventanilla'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/operador/admisiones'], '/operador/ventanilla'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/operador/ventanilla'], '/operador/ventanilla'), true)
})
