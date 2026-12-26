// Turnos por servicio (la ventanilla) contra el Backend (SPEC-32).
import assert from 'node:assert/strict'
import test from 'node:test'

const v = await import('@/lib/ventanilla/backend')
const { RUTA_DE_LA_LLAVE } = await import('@/lib/ajustes-del-negocio/backend')
const { puedeVerSeccion } = await import('@/lib/permissions/rutas')
const { secciones: seccionesDesdeLlaves } = await import('@/lib/backend/adaptador-ingreso')
const { rutaDelEscritorio, rutaDeAccion } = await import('@/lib/contratos/ventanilla')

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
  assert.equal(v.rotuloDeVentanilla({ nombre: 'Caja rápida', numero: 2 }), 'Caja rápida · N.º 2')
  assert.equal(v.rotuloDeVentanilla({ nombre: 'Farmacia 1', numero: 1 }), 'Farmacia 1')
  assert.equal(v.rotuloDeVentanilla({ nombre: 'Farmacia 12', numero: 1 }), 'Farmacia 12 · N.º 1')
  assert.equal(v.minutosLegibles(65), '1 h 05 min')
})

test('rutas y llave counter; Entregar turno ya no existe (SPEC-50)', () => {
  assert.equal(rutaDelEscritorio('s 1', 'o1'), '/api/counter?serviceId=s%201&officeId=o1')
  assert.equal(rutaDeAccion('t1', 'repeat'), '/api/counter/tickets/t1/repeat')
  assert.equal(RUTA_DE_LA_LLAVE['walk-in'], undefined)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/operador/entregar-turno'), false)
  // La cuenta que tenia la llave la pierde al leerla y conserva las demas.
  assert.deepEqual(seccionesDesdeLlaves(['walk-in', 'counter']), ['/operador/turnos-por-servicio'])
  assert.equal(RUTA_DE_LA_LLAVE.counter, '/operador/turnos-por-servicio')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/operador/turnos-por-servicio'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador/turnos-por-servicio'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/operador/llegada'], '/operador/turnos-por-servicio'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/operador/turnos-por-servicio'], '/operador/turnos-por-servicio'), true)
})
