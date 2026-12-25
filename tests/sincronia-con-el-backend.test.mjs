// Las pantallas que pasaron del monolito al Backend en SPEC-49.
import assert from 'node:assert/strict'
import test from 'node:test'

const { seccionesDelMenu, puedeVerSeccion, primeraRutaPermitida, seccionesRepartibles } = await import('@/lib/permissions/rutas')
const { rutaInicialPorRol } = await import('@/lib/auth-routing')
const { cuerpoDeUsuario, usuarioDesdeBackend } = await import('@/lib/usuarios/backend')
const { destinosDesdeBackend } = await import('@/lib/citas/backend')
const { turnosDelDiaDesdeElBackend } = await import('@/lib/informes/backend')
const { actividadDeHoy, actividadPorServicio, ocupantesDeHoy } = await import('@/lib/turnos/ocupacion-de-consultorios')

test('el super administrador solo ve lo suyo, y nadie mas lo ve', () => {
  assert.deepEqual(seccionesDelMenu('PLATAFORMA', null).map((s) => s.href), [
    '/plataforma', '/plataforma/clientes', '/plataforma/pagos', '/plataforma/planes', '/plataforma/usuarios', '/plataforma/soporte',
  ])
  assert.equal(primeraRutaPermitida('PLATAFORMA', null), '/plataforma')
  assert.equal(rutaInicialPorRol('PLATAFORMA', null), '/plataforma')
  assert.equal(puedeVerSeccion('PLATAFORMA', null, '/admin/citas'), false)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/plataforma/clientes'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/plataforma/clientes'], '/plataforma/clientes'), false)
  assert.ok(!seccionesRepartibles.some((s) => s.href === '/plataforma/clientes'))
})

test('editar a una admisionista le conserva las llegadas y la pantalla abierta', () => {
  const llaves = ['arrivals', 'open-screen', 'agenda', 'tickets', 'action:manage-pins']
  const usuario = usuarioDesdeBackend({ id: 'u1', username: 'ana', fullName: 'Ana', role: 'ADMISSIONS', sections: llaves, isActive: true })
  assert.deepEqual(usuario.secciones, ['/operador/admisiones', '/operador/pantalla', '/operador/agenda', '/admin/turnos', '/acciones/gestionar-pines'])
  const cuerpo = cuerpoDeUsuario({
    nombre: 'Ana', usuario: 'ana', rol: 'ADMISIONISTA', area: '', password: '', secciones: usuario.secciones, salaId: null,
  }, true)
  assert.deepEqual(cuerpo.sections, llaves)
})

test('los medicos a los que se puede pasar un paciente, por servicio', () => {
  assert.deepEqual(
    destinosDesdeBackend([
      { serviceId: 's1', service: 'Consulta externa', professionals: [{ id: 'p1', name: 'ANA', office: null, shift: 'MORNING' }, { name: 'SIN ID' }] },
      { serviceId: 's2', service: 'Vacio', professionals: [] },
    ]),
    [{ servicioId: 's1', servicio: 'Consulta externa', medicos: [{ id: 'p1', nombre: 'ANA', consultorio: null, jornada: 'MANANA' }] }],
  )
  assert.deepEqual(destinosDesdeBackend(null), [])
})

test('Turnos en curso lee los turnos de hoy; un estado desconocido se descarta', () => {
  const turnos = turnosDelDiaDesdeElBackend([
    { ticketId: 't1', status: 'WAITING', arrivedAt: '2026-12-21T13:00:00Z', firstCalledAt: null, professionalId: null, serviceId: 's1', officeId: null, patient: 'LUIS' },
    { ticketId: 't2', status: 'RARO' },
  ])
  assert.deepEqual(turnos, [
    { id: 't1', servicioId: 's1', estado: 'EN_ESPERA', fechaGeneracion: '2026-12-21T13:00:00Z', horaLlamado: null, moduloId: null, profesionalId: undefined, nombrePaciente: 'LUIS' },
  ])
  assert.deepEqual(turnosDelDiaDesdeElBackend(null), [])
})

test('la columna "Hoy" cuenta medicos y junta las jornadas', () => {
  assert.deepEqual(
    actividadDeHoy([{ donde: 'a', jornada: 'MANANA' }, { donde: 'a', jornada: 'TARDE' }, { donde: 'b', jornada: 'TARDE' }, { donde: 'b', jornada: 'TARDE' }]),
    { a: { medicos: 2, jornada: 'COMPLETA' }, b: { medicos: 2, jornada: 'TARDE' } },
  )
  const medicos = [
    { id: 'p1', nombre: 'Ana', servicioId: 's1', moduloId: null, activo: true },
    { id: 'p2', nombre: 'Beto', servicioId: 's1', moduloId: 'm2', activo: true, consultorioDelDia: { id: 'm9' } },
  ]
  const jornadas = [{ profesionalId: 'p1', jornada: 'MANANA' }, { profesionalId: 'p2', jornada: 'MANANA' }]
  // Por servicio cuenta tambien el que aun no tiene consultorio.
  assert.deepEqual(actividadPorServicio(medicos, jornadas), { s1: { medicos: 2, jornada: 'MANANA' } })
  // Y ocupa el consultorio de HOY, no el de su ficha.
  assert.deepEqual(ocupantesDeHoy(medicos, jornadas).map((o) => o.moduloId), ['m9'])
})
