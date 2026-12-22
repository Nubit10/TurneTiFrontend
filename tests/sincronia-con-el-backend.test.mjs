// Las pantallas que pasaron del monolito al Backend en SPEC-49.
import assert from 'node:assert/strict'
import test from 'node:test'

const { seccionesDelMenu, puedeVerSeccion, primeraRutaPermitida, seccionesRepartibles, tieneMiCuenta } = await import('@/lib/permissions/rutas')
const { rutaInicialPorRol } = await import('@/lib/auth-routing')
const { cuerpoDeUsuario, usuarioDesdeBackend } = await import('@/lib/usuarios/backend')
const { destinosDesdeBackend } = await import('@/lib/citas/backend')
const { turnosDelDiaDesdeElBackend } = await import('@/lib/informes/backend')
const { actividadDeHoy, actividadPorServicio, ocupantesDeHoy } = await import('@/lib/turnos/ocupacion-de-consultorios')
const { codigoSugerido, cuerpoDelNegocioNuevo, filtrarNegocios, negociosDesdeBackend } = await import('@/lib/plataforma/negocios')

test('el super administrador solo ve Negocios, y nadie mas lo ve', () => {
  assert.deepEqual(seccionesDelMenu('PLATAFORMA', null).map((s) => s.href), ['/plataforma/negocios'])
  assert.equal(primeraRutaPermitida('PLATAFORMA', null), '/plataforma/negocios')
  assert.equal(rutaInicialPorRol('PLATAFORMA', null), '/plataforma/negocios')
  assert.equal(puedeVerSeccion('PLATAFORMA', null, '/admin/citas'), false)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/plataforma/negocios'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/plataforma/negocios'], '/plataforma/negocios'), false)
  assert.ok(!seccionesRepartibles.some((s) => s.href === '/plataforma/negocios'))
  assert.equal(tieneMiCuenta('PLATAFORMA'), true)
})

test('editar a una admisionista le conserva las llegadas y la pantalla abierta', () => {
  const llaves = ['arrivals', 'open-screen', 'agenda', 'tickets', 'action:manage-pins']
  const usuario = usuarioDesdeBackend({ id: 'u1', username: 'ana', fullName: 'Ana', role: 'ADMISSIONS', sections: llaves, isActive: true })
  assert.deepEqual(usuario.secciones, ['/operador/admisiones', '/operador/pantalla', '/operador/agenda', '/admin/turnos', '/acciones/gestionar-pines'])
  const cuerpo = cuerpoDeUsuario({
    nombre: 'Ana', usuario: 'ana', rol: 'ADMISIONISTA', area: '', password: '', secciones: usuario.secciones, salaId: null, entraCon: 'LOCAL', usuarioExterno: '',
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

test('Turnos en curso lee las filas del reporte; un estado desconocido se descarta', () => {
  const turnos = turnosDelDiaDesdeElBackend({
    rows: [
      { ticketId: 't1', status: 'WAITING', arrivedAt: '2026-12-21T13:00:00Z', firstCalledAt: null, professionalId: null, serviceId: 's1', officeId: null, patient: 'LUIS' },
      { ticketId: 't2', status: 'RARO' },
    ],
  })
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

test('negocios: lectura, codigo sugerido, cuerpo y busqueda', () => {
  const negocios = negociosDesdeBackend([
    { id: 'b1', name: 'Clínica San José', code: 'clinica-san-jose', isActive: false, createdAt: '2026-12-01T00:00:00Z' },
    { name: 'sin id' },
  ])
  assert.deepEqual(negocios, [{ id: 'b1', nombre: 'Clínica San José', codigo: 'clinica-san-jose', activo: false, creadoEn: '2026-12-01T00:00:00Z' }])
  assert.equal(codigoSugerido('  Clínica San José '), 'clinica-san-jose')
  assert.match(codigoSugerido('ñ '.repeat(60)), /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/)
  assert.deepEqual(
    cuerpoDelNegocioNuevo({ nombre: ' Norte ', codigo: 'NORTE', administrador: { nombre: ' Ana ', usuario: ' Ana.N ', password: ' con espacios ' } }),
    { name: 'Norte', code: 'norte', admin: { fullName: 'Ana', username: 'ana.n', password: ' con espacios ' } },
  )
  assert.equal(filtrarNegocios(negocios, 'san jos').length, 1)
  assert.equal(filtrarNegocios(negocios, 'otro').length, 0)
  assert.equal(filtrarNegocios(negocios, ' ').length, 1)
})
