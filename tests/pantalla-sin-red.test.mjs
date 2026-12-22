// La ultima cartelera guardada en el televisor para arrancar sin internet:
// nunca con datos del paciente, y si lo guardado esta roto, se descarta.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  CLAVE_PANTALLA_SIN_RED,
  columnasSinDatosPersonales,
  guardarPantallaSinRed,
  leerPantallaSinRed,
  olvidarPantallaSinRed,
} = await import('@/lib/turnos/pantalla-sin-red')
const { CONFIGURACION_INICIAL } = await import('@/lib/turnos/configuracion-inicial')

/** Un `localStorage` de mentira. */
function almacen(inicial = {}) {
  const datos = new Map(Object.entries(inicial))
  return {
    datos,
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  }
}

const CASILLA = {
  moduloId: 'mod-1',
  moduloNombre: 'Consultorio 1',
  servicioId: 'srv-consulta-externa',
  servicioNombre: 'Consulta externa',
  profesionalNombre: 'Dra. Prueba',
  turnoId: 'turno-14',
  nombrePaciente: 'Juana Paciente Privada',
  documentoParcial: '4321',
  horaLlamado: '2026-10-25T14:00:00.000Z',
  vecesLlamado: 1,
}

test('lo guardado no lleva el nombre ni el documento del paciente', () => {
  const caja = almacen()
  guardarPantallaSinRed(caja, { casillas: [CASILLA], configuracion: CONFIGURACION_INICIAL })
  const crudo = caja.datos.get(CLAVE_PANTALLA_SIN_RED)
  assert.ok(crudo)
  assert.ok(!crudo.includes('Juana'), 'el nombre no se guarda')
  assert.ok(!crudo.includes('4321'), 'ni los digitos del documento')
  assert.ok(crudo.includes('turno-14'), 'el turno (su id) si')
})

test('al arrancar sin red se lee lo guardado, con el turno y sin columnas personales', () => {
  const caja = almacen()
  guardarPantallaSinRed(caja, { casillas: [CASILLA], configuracion: CONFIGURACION_INICIAL })
  const leida = leerPantallaSinRed(caja)
  assert.equal(leida.casillas[0].turnoId, 'turno-14')
  assert.equal(leida.casillas[0].nombrePaciente, undefined)
  const activas = leida.cartelera.columnasCartelera.filter((c) => c.activa).map((c) => c.campo)
  assert.ok(activas.includes('consultorio'))
  assert.ok(!activas.includes('paciente') && !activas.includes('documento'))
})

test('las columnas personales se apagan aunque la configuracion las traiga activas', () => {
  const columnas = columnasSinDatosPersonales([
    { campo: 'paciente', titulo: 'Paciente', activa: true },
    { campo: 'documento', titulo: 'Doc', activa: true },
    { campo: 'consultorio', titulo: 'N.º', activa: true },
  ])
  const activas = columnas.filter((c) => c.activa).map((c) => c.campo)
  assert.deepEqual(activas.sort(), ['consultorio'])
})

test('lo guardado roto, viejo o manipulado se descarta sin romper la pantalla', () => {
  for (const malo of ['{no es json', JSON.stringify({ version: 2 }), JSON.stringify({ version: 1, casillas: 'x' })]) {
    const caja = almacen({ [CLAVE_PANTALLA_SIN_RED]: malo })
    assert.equal(leerPantallaSinRed(caja), null, malo)
    assert.equal(caja.datos.has(CLAVE_PANTALLA_SIN_RED), false, 'y se borra')
  }
})

test('un almacenamiento bloqueado no rompe nada', () => {
  const bloqueado = {
    getItem: () => {
      throw new Error('bloqueado')
    },
    setItem: () => {
      throw new Error('lleno')
    },
    removeItem: () => {
      throw new Error('bloqueado')
    },
  }
  assert.doesNotThrow(() => guardarPantallaSinRed(bloqueado, { casillas: [CASILLA], configuracion: CONFIGURACION_INICIAL }))
  assert.equal(leerPantallaSinRed(bloqueado), null)
  assert.doesNotThrow(() => olvidarPantallaSinRed(bloqueado))
})

test('MEDIO-3: la cartelera guardada ayer no se muestra hoy (y se borra)', () => {
  const caja = almacen()
  const ayer = new Date('2026-10-24T20:00:00-05:00')
  guardarPantallaSinRed(caja, { casillas: [CASILLA], configuracion: CONFIGURACION_INICIAL, ahora: ayer })
  assert.ok(leerPantallaSinRed(caja, new Date('2026-10-24T23:30:00-05:00')), 'el mismo dia, si')
  assert.equal(leerPantallaSinRed(caja, new Date('2026-10-25T06:00:00-05:00')), null, 'al dia siguiente, no')
  assert.equal(caja.datos.has(CLAVE_PANTALLA_SIN_RED), false)
})

test('MEDIO-3: lo leido trae la hora en que se guardo, para el aviso de la sala', () => {
  const caja = almacen()
  const cuando = new Date('2026-10-25T10:41:00-05:00')
  guardarPantallaSinRed(caja, { casillas: [CASILLA], configuracion: CONFIGURACION_INICIAL, ahora: cuando })
  assert.equal(leerPantallaSinRed(caja, new Date('2026-10-25T10:50:00-05:00')).guardadaEn, cuando.toISOString())
})
