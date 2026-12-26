// Admisiones sin cita (SPEC-39): traduccion del Backend y reglas de las pantallas.
import assert from 'node:assert/strict'
import test from 'node:test'

const a = await import('@/lib/admisiones/backend')
const m = await import('@/lib/admisiones/modulos')
const f = await import('@/lib/admisiones/funciones')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')
const { casillaDesdeSlot } = await import('@/lib/cartelera/backend')
const { rolDelBackend, leerRespuestaDeIngreso } = await import('@/lib/backend/adaptador-ingreso')

const ticket = (extra = {}) => ({
  id: 't1',
  code: 'ADM-004',
  firstName: 'Juan',
  lastName: 'Pérez',
  name: 'Juan Pérez',
  status: 'WAITING',
  room: { id: 'r1', name: 'Laboratorio', floor: 2 },
  desk: null,
  arrivedAt: '2026-12-11T14:12:00Z',
  waitingMinutes: 7,
  position: 3,
  timesCalled: 0,
  calledAt: null,
  closedAt: null,
  registeredBy: { id: 'u1', name: 'Pedro', role: 'PORTER' },
  calledBy: null,
  ...extra,
})

test('lee un AdmissionTicket y descarta lo que no entiende', () => {
  const p = a.personaDesdeBackend(ticket())
  assert.equal(p.nombreCompleto, 'Juan Pérez')
  assert.equal(p.estado, 'esperando')
  assert.equal(p.sala.piso, 2)
  assert.equal(a.lugarEnGrande(p.sala), 'Piso 2, Laboratorio')
  assert.equal(a.lugarEnGrande(null), 'Sin sala')
  assert.equal(p.registradaPor.nombre, 'Pedro')
  assert.equal(a.personaDesdeBackend({ id: 'x', status: 'RARO' }), null)
  assert.equal(a.personasDesdeBackend({ items: [ticket(), null] }).length, 1)
})

test('el estado en palabras', () => {
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket())), 'Esperando · 3.º')
  const llamada = a.personaDesdeBackend(ticket({ status: 'CALLED', position: null, desk: { id: 'd1', name: 'Ventanilla 1', number: 1 } }))
  assert.equal(a.estadoEnPalabras(llamada), 'Llamado a Ventanilla 1')
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket({ status: 'ABSENT' }))), 'No se presentó')
  assert.equal(a.estadoEnPalabras(a.personaDesdeBackend(ticket({ status: 'CANCELLED' }))), 'Anulado')
})

test('el aviso al registrar dice a donde va y cuantos van antes', () => {
  const p = a.personaDesdeBackend(ticket())
  assert.equal(a.colaEnPalabras(3), 'Hay 3 personas antes.')
  assert.equal(a.colaEnPalabras(1), 'Hay 1 persona antes.')
  assert.equal(a.colaEnPalabras(0), 'Es la siguiente.')
})

test('el repetido trae la persona y la pregunta usa su hora de llegada en Colombia', () => {
  const p = a.repetidoDesdeError(409, { code: 'already_waiting', message: 'Ya espera', ticket: ticket() })
  assert.equal(p.id, 't1')
  assert.match(a.preguntaDeRepetido(p), /^Juan Pérez ya está esperando en Laboratorio desde las 9:12/)
  assert.doesNotMatch(a.preguntaDeRepetido(p), /\.\./)
  assert.equal(a.repetidoDesdeError(409, { code: 'stale_screen' }), null)
  assert.equal(a.repetidoDesdeError(400, { code: 'already_waiting', ticket: ticket() }), null)
})

test('nombre y apellido con las reglas del Backend', () => {
  assert.equal(a.problemaDelNombre('  ', 'nombre'), 'Escribe el nombre.')
  assert.equal(a.problemaDelNombre('', 'apellido'), 'Escribe el apellido.')
  assert.equal(a.problemaDelNombre('Juan2', 'nombre'), 'El nombre solo puede tener letras.')
  assert.equal(a.problemaDelNombre('J', 'apellido'), 'El apellido tiene que tener al menos 2 letras.')
  assert.equal(a.problemaDelNombre('x'.repeat(41), 'nombre'), 'El nombre puede tener hasta 40 letras.')
  assert.equal(a.problemaDelNombre("María José O'Neil-Núñez", 'nombre'), null)
  assert.equal(a.conMayusculaInicial('juan  pérez'), 'Juan Pérez')
  assert.equal(a.conMayusculaInicial('ÑOÑO'), 'Ñoño')
})

test('SPEC-53: a que admision va sin preguntar, y cuando se pregunta', () => {
  const salas = a.salasParaRegistrarDesdeBackend([
    { id: 'r1', name: 'Lab', floor: null, waiting: 5, desksActive: 1, desksInUse: 0, mine: false, suggested: true },
    { id: 'r2', name: 'Rayos', floor: 'Piso 1', waiting: 0, desksActive: 2, mine: true },
  ])
  assert.equal(a.salaSinPreguntar(salas), 'r2', 'la fija de la cuenta')
  const portero = salas.map((s) => ({ ...s, mia: false }))
  assert.equal(a.salaSinPreguntar(portero), null, 'la de menos espera no se elige sola')
  assert.equal(a.salaSinPreguntar([portero[0]]), 'r1')
  assert.equal(a.ocupacionDelModulo(salas[0]), '5 esperando · ninguna ventanilla atendiendo')
  assert.equal(a.ocupacionDelModulo({ esperando: 4, puestosActivos: 3, puestosAtendiendo: 2 }), '4 esperando · 2 ventanillas atendiendo')
  assert.equal(a.ocupacionDelModulo({ esperando: 0, puestosActivos: 0, puestosAtendiendo: 0 }), 'Nadie esperando · sin ventanillas')
})

const paraRegistrar = () =>
  a.salasParaRegistrarDesdeBackend([
    {
      id: 'r1', name: 'Reclamar resultados', floor: 1, waiting: 3, desksActive: 2, mine: false,
      desks: [
        { id: 'd2', name: 'Ventanilla 2', number: 2, functions: [{ id: 'f2', name: 'Agendar citas' }], waiting: 0, inUse: true, assignedTo: null },
        { id: 'd1', name: 'Ventanilla 1', number: 1, functions: [{ id: 'f1', name: 'Reclamar resultados' }], waiting: 3, inUse: false, assignedTo: null },
      ],
    },
    { id: 'r2', name: 'Citas', floor: 2, waiting: 0, desksActive: 1, mine: false, desks: [{ id: 'd3', name: 'Ventanilla 3', number: 3, functions: [], waiting: 0, inUse: false }] },
    { id: 'r3', name: 'Vacía', floor: 2, waiting: 0, desksActive: 0, mine: false, desks: [] },
  ])

test('SPEC-75: el portero elige la ventanilla; solo no pregunta si hay una posible', () => {
  const salas = paraRegistrar()
  assert.deepEqual(a.destinosDeRegistro(salas).map((d) => d.clave), ['d1', 'd2', 'd3'], 'por numero, y la sala sin ventanillas no es un destino')
  assert.equal(a.destinoSinPreguntar(salas), null)
  assert.equal(a.destinoSinPreguntar([salas[0]]), null, 'una sala con dos ventanillas tambien pregunta')
  assert.equal(a.destinoSinPreguntar([salas[1], salas[2]]).clave, 'd3', 'la unica que hay')
  assert.equal(a.destinoSinPreguntar([salas[0], { ...salas[1], mia: true }]).clave, 'd3', 'la unica de la sala de la cuenta')
  assert.equal(a.ocupacionDeLaVentanilla(salas[0].ventanillas[0]), '3 esperando · nadie atiende ahora')
  assert.equal(a.ocupacionDeLaVentanilla(salas[0].ventanillas[1]), 'Nadie esperando · atendiendo ahora')
})

test('SPEC-75: la persona lleva su ventanilla, y «cualquiera» si no tiene', () => {
  const p = a.personaDesdeBackend(ticket({ assignedDesk: { id: 'd1', name: 'Ventanilla 1', number: 1 } }))
  assert.equal(p.ventanilla.id, 'd1')
  assert.equal(p.puesto, null, 'todavia no la llaman')
  assert.equal(a.lugarYVentanilla(p), 'Piso 2, Laboratorio · Ventanilla 1')
  assert.match(a.preguntaDeRepetido(p), /en Laboratorio, Ventanilla 1 desde/)
  assert.equal(a.lugarYVentanilla(a.personaDesdeBackend(ticket())), 'Piso 2, Laboratorio')
})

test('SPEC-75: las funciones del negocio, las sugeridas y los nombres repetidos', () => {
  const lista = f.funcionesDelNegocioDesdeBackend([{ id: '2', name: 'Toma de muestras', desks: 0 }, { id: '1', name: 'Agendar citas', desks: 2 }, { id: '', name: 'x' }])
  assert.deepEqual(lista.map((x) => [x.nombre, x.ventanillas]), [['Agendar citas', 2], ['Toma de muestras', 0]])
  assert.deepEqual(f.sugeridasQueFaltan(lista), ['Reclamar resultados', 'Admisionar'])
  assert.equal(f.funcionLlamada(' agendar  CITAS ', lista).id, '1')
  assert.equal(f.problemaDeLaFuncion('agendar citas', lista), 'Ya existe «agendar citas».')
  assert.equal(f.problemaDeLaFuncion('AGENDAR CITAS', lista, '1'), null, 'la misma, con otras mayusculas')
  assert.match(f.problemaDeLaFuncion(' ', lista), /Escribe/)
  assert.match(f.problemaDeLaFuncion('x'.repeat(41), lista), /40 letras/)
  assert.equal(f.mismasFunciones(['1', '2'], ['2', '1']), true)
  assert.equal(f.mismasFunciones(['1'], []), false)
  assert.deepEqual(f.funcionesDesdeBackend(undefined), [], 'una API anterior no las manda')
  assert.deepEqual(m.cuerpoDeVentanillaNueva({ numero: '4', nombre: '', usuarioId: '', funciones: ['1'] }), { number: 4, functionIds: ['1'] })
  assert.equal('functionIds' in m.cuerpoDeVentanillaNueva({ numero: '4', nombre: '', usuarioId: '', funciones: [] }), false)
})

test('SPEC-75: con varias funciones el televisor dice solo la ventanilla', () => {
  const casilla = casillaDesdeSlot({ officeId: 'd1', officeName: 'Ventanilla 1', serviceId: 's', serviceName: '', ticketId: 't4', roomId: 'r1', patientName: 'Juan Pérez' }, true)
  assert.equal(casilla.servicioNombre, '')
  assert.equal(casilla.moduloNombre, 'Ventanilla 1')
})

test('el cuerpo del registro solo lleva confirmDuplicate si se confirma', () => {
  const [d1] = a.destinosDeRegistro(paraRegistrar())
  assert.deepEqual(a.cuerpoDeRegistro(' Juan ', 'Pérez', d1), { firstName: 'Juan', lastName: 'Pérez', deskId: 'd1' })
  const [vieja] = a.destinosDeRegistro(a.salasParaRegistrarDesdeBackend([{ id: 'r1', name: 'Lab', floor: 1, waiting: 0, desksActive: 1 }]))
  assert.deepEqual(a.cuerpoDeRegistro('Juan', 'Pérez', vieja), { firstName: 'Juan', lastName: 'Pérez', roomId: 'r1' }, 'una API anterior solo sabe de salas')
  assert.equal(a.cuerpoDeRegistro('Juan', 'Pérez', d1, true).confirmDuplicate, true)
  const r = a.registroDesdeBackend({ ticket: ticket(), ahead: 2 })
  assert.equal(r.antes, 2)
})

test('el escritorio del puesto y los errores al llamar', () => {
  const e = a.escritorioDeAdmisionDesdeBackend({
    room: { id: 'r1', name: 'Laboratorio', floor: 2 },
    desk: { id: 'd1', name: 'Ventanilla 1', number: 1 },
    open: null,
    waiting: [ticket(), ticket({ id: 't2', name: 'María Gómez', position: 4 })],
    attendedToday: 12,
    canRegister: true,
    freeOrder: false,
  })
  assert.equal(e.fila.length, 2)
  assert.equal(e.atendidasHoy, 12)
  assert.equal(a.rotuloDelPuesto(e.sala, e.puesto), 'Laboratorio · Ventanilla 1')
  const vieja = a.clasificarErrorDeAdmision(409, { code: 'stale_screen', openTicket: ticket({ status: 'CALLED' }) }, true)
  assert.equal(vieja.tipo, 'pantalla-vieja')
  assert.equal(vieja.abierta.id, 't1')
  assert.equal(a.clasificarErrorDeAdmision(404, {}, true).tipo, 'fila-vacia')
  assert.equal(a.clasificarErrorDeAdmision(409, { message: 'Esa ventanilla la está usando Ana.' }, true).tipo, 'puesto-ocupado')
  assert.equal(a.clasificarErrorDeAdmision(403, {}, false).tipo, 'otro')
  const r = a.resultadoDeAdmisionDesdeBackend({ ticket: ticket({ status: 'CALLED' }), closed: ticket({ id: 't0', name: 'Ana Ruiz', status: 'ATTENDED' }) })
  assert.equal(r.cerrada, 'Ana Ruiz')
})

test('el puesto guardado sirve si sigue existiendo y no lo usa otra persona', () => {
  const opciones = a.opcionesDeAdmisionDesdeBackend([
    { id: 'r1', name: 'Lab', floor: null, waiting: 1, mine: true, desks: [
      { id: 'd2', name: 'Ventanilla 2', number: 2, busyBy: { userId: 'u9', name: 'Ana' }, mine: false },
      { id: 'd1', name: 'Ventanilla 1', number: 1, busyBy: null, mine: false },
    ] },
  ])
  assert.deepEqual(opciones[0].puestos.map((p) => p.numero), [1, 2])
  assert.equal(opciones[0].puestos[1].ocupadoPor, 'Ana')
  const guardado = a.leerPuestoGuardado(JSON.stringify({ salaId: 'r1', puestoId: 'd1', ingreso: 7 }))
  assert.equal(guardado.ingreso, 7)
  assert.equal(a.leerPuestoGuardado(JSON.stringify({ salaId: 'r1', puestoId: 'd1' })).ingreso, null)
  assert.deepEqual(a.puestoVigente(guardado, opciones), guardado)
  assert.equal(a.puestoVigente({ salaId: 'r1', puestoId: 'd2' }, opciones), null)
  assert.equal(a.leerPuestoGuardado('{roto'), null)
})

test('SPEC-53: la ventanilla se pregunta una vez por ingreso', () => {
  const con = (...desks) => a.opcionesDeAdmisionDesdeBackend([{ id: 'r1', name: 'Lab', floor: null, waiting: 0, mine: false, desks }])
  const d1 = { id: 'd1', name: 'Ventanilla 1', number: 1, busyBy: null, openBy: null, mine: false }
  const d2 = { ...d1, id: 'd2', number: 2 }
  const guardado = { salaId: 'r1', puestoId: 'd2', ingreso: 7 }
  const en = (puestoId) => ({ salaId: 'r1', puestoId })
  assert.equal(a.puestoSinPreguntar(con(d1, d2), null, 7), null)
  assert.deepEqual(a.puestoSinPreguntar(con(d1, d2), guardado, 7), en('d2'), 'recargar no pregunta')
  assert.equal(a.puestoSinPreguntar(con(d1, d2), guardado, 8), null, 'otro ingreso, si')
  assert.deepEqual(a.puestoSinPreguntar(con({ ...d1, assigned: true }), guardado, 8), en('d1'), 'la fija manda')
  assert.deepEqual(a.puestoSinPreguntar(con({ ...d1, busyBy: { userId: 'yo', name: 'Yo' }, mine: true }, d2), null, 8), en('d1'), 'donde dejo a alguien llamado')
  assert.deepEqual(a.puestoSinPreguntar(con(d1), null, 8), en('d1'), 'la unica')
  const abierta = con({ ...d1, openBy: { userId: 'u9', name: 'Ana' } })
  assert.equal(abierta[0].puestos[0].abiertaPor, 'Ana')
  assert.equal(a.puestoSinPreguntar(abierta, null, 8), null, 'la tiene abierta otra: se avisa')
})

test('los puestos de una sala y el siguiente numero libre', () => {
  const puestos = a.puestosDeLaSalaDesdeBackend([
    { id: 'd3', name: 'Ventanilla 3', number: 3, isActive: true, busyBy: null },
    { id: 'd1', name: 'Ventanilla 1', number: 1, isActive: true, busyBy: { userId: 'u', name: 'Ana' } },
    { id: 'd2', name: 'Ventanilla 2', number: 2, isActive: false, busyBy: null },
  ])
  assert.deepEqual(puestos.map((p) => p.numero), [1, 2, 3])
  assert.equal(puestos[0].ocupadoPor, 'Ana')
  assert.equal(puestos[2].ocupadoPor, null)
  assert.equal(a.siguienteNumeroLibre(puestos), 2)
  assert.equal(a.siguienteNumeroLibre([]), 1)
})

test('con ventanilla asignada se entra directo a ella (SPEC-50)', () => {
  const opcion = (assigned) => [{ id: 'r1', name: 'Lab', desks: [{ id: 'd1', name: 'Ventanilla 1', number: 1, busyBy: null, mine: false, assigned }] }]
  assert.deepEqual(a.puestoAsignado(a.opcionesDeAdmisionDesdeBackend(opcion(true))), { salaId: 'r1', puestoId: 'd1' })
  assert.equal(a.puestoAsignado(a.opcionesDeAdmisionDesdeBackend(opcion(false))), null)
  // La API anterior no manda el campo.
  assert.equal(a.puestoAsignado(a.opcionesDeAdmisionDesdeBackend(opcion(undefined))), null)
})

test('modulos: quien atiende cada ventanilla, los numeros del negocio y el cuerpo que se manda (SPEC-50)', () => {
  const desk = (id, number, mas = {}) => ({ id, name: `Ventanilla ${number}`, number, isActive: true, busyBy: null, assignedTo: null, ...mas })
  const salas = [
    { id: 'r1', nombre: 'Lab', puestos: a.puestosDeLaSalaDesdeBackend([desk('d1', 1, { assignedTo: { userId: 'u1', name: 'Ana' } }), desk('d9', 9, { isActive: false })]) },
    { id: 'r2', nombre: 'Rayos X', puestos: a.puestosDeLaSalaDesdeBackend([desk('d2', 2)]) },
    { id: 'r3', nombre: 'Espera', puestos: [] },
  ]
  assert.equal(m.permiteAsignar(salas), true)
  assert.equal(m.permiteAsignar([]), true)
  const { assignedTo, ...deLaApiVieja } = desk('d3', 3)
  assert.equal(m.permiteAsignar([{ id: 'r4', nombre: 'Vieja', puestos: a.puestosDeLaSalaDesdeBackend([deLaApiVieja]) }]), false)

  const deAna = m.ventanillaDeCadaPersona(salas).get('u1')
  assert.deepEqual([deAna.ventanilla.nombre, deAna.sala.nombre], ['Ventanilla 1', 'Lab'])

  // Los numeros no se repiten entre modulos; el de una desactivada queda libre.
  assert.equal(m.siguienteNumeroDelNegocio(salas), 3)
  assert.equal(m.siguienteNumeroDelNegocio(salas, ['3', '']), 4)

  assert.equal(m.problemaDeLaVentanilla({ numero: '3' }, ['4']), null)
  assert.match(m.problemaDeLaVentanilla({ numero: '3' }, ['03']), /repetido/)
  for (const numero of ['', '0', '1.5', '1000']) assert.ok(m.problemaDeLaVentanilla({ numero }))
  assert.deepEqual(m.cuerpoDeVentanillaNueva({ numero: '3', nombre: ' ', usuarioId: '' }), { number: 3 })
  assert.deepEqual(m.cuerpoDeVentanillaNueva({ numero: '3', nombre: ' Caja ', usuarioId: 'u1' }), { number: 3, name: 'Caja', userId: 'u1' })
})

test('admissions.changed llega como admisiones.cambiadas y filtra por sala', () => {
  const m = interpretarMensajeDelCanal(JSON.stringify({ type: 'admissions.changed', roomIds: ['r1'] }))
  assert.equal(m.tipo, 'evento')
  assert.deepEqual(m.evento.salaIds, ['r1'])
  assert.equal(a.interesaAAdmisiones(m.evento, ['r1']), true)
  assert.equal(a.interesaAAdmisiones(m.evento, ['r2']), false)
  assert.equal(a.interesaAAdmisiones({ tipo: 'dia.cambiado' }, ['r2']), true)
  assert.equal(a.interesaAAdmisiones({ tipo: 'cartelera.cambiada' }, ['r1']), false)
})

test('la casilla de un puesto de admision trae su sala y el nombre', () => {
  const c = casillaDesdeSlot({
    officeId: 'd1', officeName: 'Ventanilla 1', serviceId: 's', serviceName: 'Admisiones', ticketId: 't4', roomId: 'r1', patientName: 'Juan Pérez',
  }, true)
  assert.equal(c.esAdmision, true)
  assert.equal(c.salaId, 'r1')
  assert.equal(c.nombrePaciente, 'Juan Pérez')
  const normal = casillaDesdeSlot({ officeId: 'o', officeName: 'Cons 1', serviceId: 's', serviceName: 'Medicina', ticketId: 't5' }, true)
  assert.equal(normal.esAdmision, undefined)
})

test('los roles nuevos del Backend', () => {
  assert.equal(rolDelBackend('ADMISSIONS'), 'ADMISIONISTA')
  assert.equal(rolDelBackend('PORTER'), 'PORTERO')
  assert.equal(rolDelBackend('OPERATOR'), 'ADMISIONISTA')
  const r = leerRespuestaDeIngreso({
    token: 'a.b.c', expiresIn: 3600,
    user: { id: 'u', username: 'portero', role: 'PORTER', sections: ['admission-register'] },
  }, 0)
  assert.equal(r.usuario.rol, 'PORTERO')
  assert.deepEqual(r.usuario.secciones, ['/operador/registrar'])
  const b = leerRespuestaDeIngreso({
    token: 'a.b.c', expiresIn: 3600,
    user: { id: 'u', username: 'ana', role: 'ADMISSIONS', sections: ['admissions', 'action:admissions-free-order'] },
  }, 0)
  assert.deepEqual(b.usuario.secciones, ['/operador/llamar', '/acciones/admisiones-en-cualquier-orden'])
})

test('el televisor deja el nombre del puesto de admision tal cual', async () => {
  const { conNombresDePantalla } = await import('@/lib/turnos/nombre-consultorio')
  const [c] = conNombresDePantalla([{ moduloNombre: 'Ventanilla 1', servicioNombre: 'Admisiones', esAdmision: true }], 'cartelera')
  assert.equal(c.moduloNombre, 'Ventanilla 1')
})

// --- Enviar a un consultorio (SPEC-47) ---

const referral = (extra = {}) => ({
  ticketId: 'c1', number: 5, label: 'Turno 5', status: 'WAITING',
  office: { id: 'o2', name: 'CONS 02', number: 2 }, professional: { id: 'm1', name: 'Dra. Ruiz' }, ...extra,
})

test('los destinos: una tarjeta por medico y los que no se pueden usar al final', () => {
  const destinos = a.destinosDesdeBackend([
    { office: { id: 'o9', name: 'CONS 09', number: 9, roomName: null, floor: null }, available: false, reason: 'Hoy no hay médico', doctors: [] },
    { office: { id: 'o2', name: 'CONS 02', number: 2, roomName: 'Sala 1', floor: 1 }, available: true, reason: null, doctors: [
      { id: 'm1', name: 'Dra. Ruiz', serviceName: 'Medicina', waiting: 3, here: true, hours: { from: '07:00', to: '12:00' } },
      { id: 'm2', name: 'Dr. Mora', serviceName: 'Pediatría', waiting: 0, here: false, hours: null },
    ] },
    { office: null },
  ])
  assert.deepEqual(destinos.map((d) => [d.clave, d.disponible, d.entroHoy]), [['o2:m1', true, true], ['o2:m2', true, false], ['o9', false, true]])
  assert.equal(destinos[0].horario, '7:00 a. m. a 12:00 p. m.')
  assert.equal(destinos[0].lugar, 'Piso 1, Sala 1')
  assert.equal(destinos[2].motivo, 'Hoy no hay médico')
  assert.deepEqual(a.filtrarDestinos(destinos, 'cons pediatria').map((d) => d.medico), ['Dr. Mora'])
  assert.deepEqual(a.destinosDesdeBackend(null), [])
})

test('SPEC-55: un solo buscador por el numero del consultorio o por el medico', () => {
  const uno = (id, name, number, medico) => ({ office: { id, name, number, roomName: 'Sala 1', floor: 1 }, available: true, reason: null, doctors: [{ id: `m-${id}`, name: medico, serviceName: 'Consulta externa', waiting: 0, here: true, hours: null }] })
  const destinos = a.destinosDesdeBackend([
    uno('a', 'CONS 01- CONSULTA EXTERNA', null, 'CARLOS RAMÓN DE LEÓN'),
    uno('b', 'CONS 01- ODONTOLOGIA', null, 'LINA MORALES'),
    uno('c', 'CONS 10', null, 'CARLOS PÉREZ'),
    uno('d', 'Obstetricia', 7, 'DIANA SALGADO'),
  ])
  const claves = (buscado) => a.filtrarDestinos(destinos, buscado).map((d) => d.consultorioId)
  assert.deepEqual(claves(' '), ['a', 'b', 'c', 'd'], 'sin buscar, todos')
  assert.deepEqual(claves('1'), ['a', 'b', 'c'], 'el 1 y los que empiezan por 1, no todo el Piso 1')
  assert.deepEqual(claves('01'), ['a', 'b'], 'con cero, solo el 1')
  assert.deepEqual(claves('0'), ['a', 'b', 'd'], 'a medio escribir no se queda vacio')
  assert.deepEqual(claves('10'), ['c'])
  assert.deepEqual(claves('7'), ['d'], 'el numero del consultorio, aunque no este en el nombre')
  assert.deepEqual(claves('odontología'), ['b'], 'tambien por el nombre, con o sin tilde')
  assert.deepEqual(claves('carlos leon'), ['a'])
  assert.deepEqual(claves('carlos 10'), ['c'], 'medico y numero a la vez')
  assert.deepEqual(claves('2'), [])
})

test('enviar: siempre con el medico, y los dos permisos juntos si se confirmaron las dos cosas', () => {
  const destino = { consultorioId: 'o2', medicoId: 'm1' }
  assert.deepEqual(a.cuerpoDeEnvio(destino), { officeId: 'o2', professionalId: 'm1' })
  assert.deepEqual(a.cuerpoDeEnvio(destino, { sinEntrar: true, repetida: true }), { officeId: 'o2', professionalId: 'm1', confirmNotHere: true, confirmDuplicate: true })
})

test('la respuesta del envio, su aviso sin numero de turno y lo que se ofrece despues', () => {
  const r = a.envioRespondido({ ticket: ticket({ status: 'ATTENDED', name: 'Ana Pérez' }), referral: referral(), alreadyApplied: true })
  assert.equal(r.envio.estado, 'en-fila')
  assert.equal(a.avisoDeEnvio(r.persona.nombreCompleto, r.envio), 'Ana Pérez va para CONS 02 con la Dra. Ruiz')
  assert.equal(a.conElMedico('Dr. Mora'), 'con el Dr. Mora')
  assert.equal(a.conElMedico('Laura Ruiz'), 'con Laura Ruiz')
  assert.equal(a.destinoEnPalabras(r.envio), 'CONS 02 · Dra. Ruiz')
  assert.equal(a.accionDeEnvio(r.persona), 'cambiar')
  assert.equal(a.accionDeEnvio(a.personaDesdeBackend(ticket())), 'enviar')
  assert.equal(a.accionDeEnvio(a.personaDesdeBackend(ticket({ referral: referral({ status: 'CALLED' }) }))), null)
})

test('los errores al enviar', () => {
  const de = (status, cuerpo) => a.clasificarErrorDeEnvio(status, cuerpo)
  assert.equal(de(409, { code: 'doctor_not_here' }).tipo, 'no-ha-entrado')
  assert.equal(de(409, { code: 'already_waiting' }).tipo, 'ya-espera')
  assert.deepEqual(de(409, { code: 'has_appointment', appointment: { id: 'c', time: '10:30' } }), { tipo: 'tiene-cita', hora: '10:30 a. m.', medico: null })
  assert.equal(de(409, { code: 'has_appointment', appointment: { id: 'c', time: '10:30', professionalName: 'Dra. Lina Gil' } }).medico, 'Dra. Lina Gil')
  assert.equal(de(409, { message: 'El médico ya la llamó.' }).tipo, 'releer')
  assert.equal(de(400, {}).tipo, 'destino-invalido')
  assert.equal(de(403, {}).tipo, 'releer')
  assert.equal(de(500, {}).tipo, 'otro')
  assert.equal(a.permisoQueFalta(de(409, { code: 'doctor_not_here' })), 'sinEntrar')
  assert.equal(a.permisoQueFalta(de(409, { code: 'has_appointment' })), 'conCita', 'lo que se ofrece es registrar la llegada de su cita')
  assert.equal(a.permisoQueFalta(de(400, {})), null)
  assert.equal(a.interesaALosDestinos({ tipo: 'fila.cambiada', servicioId: 's', profesionalId: null }), true)
  assert.equal(a.interesaALosDestinos({ tipo: 'marca.cambiada' }), false)
})

test('usuarios: los consultorios a los que envia la admisionista', async () => {
  const u = await import('@/lib/usuarios/backend')
  const leido = u.usuarioDesdeBackend({ id: 'u1', username: 'ana', role: 'ADMISSIONS', referralOffices: [{ id: 'o1', name: 'CONS 01', number: 1 }, {}] })
  assert.deepEqual(leido.consultoriosQueEnvia, [{ id: 'o1', nombre: 'CONS 01' }])
  assert.deepEqual(u.rolesDesdeBackend([{ role: 'ADMISSIONS', usesReferralOffices: true }, { role: 'PORTER' }]).map((r) => r.enviaAConsultorios), [true, false])
  const datos = { nombre: 'Ana', usuario: 'ana', rol: 'ADMISIONISTA', area: '', password: '', secciones: null, salaId: null }
  assert.equal('referralOfficeIds' in u.cuerpoDeUsuario(datos, false), false, 'sin la lista, el Backend la conserva')
  assert.deepEqual(u.cuerpoDeUsuario({ ...datos, consultorioIds: [] }, false).referralOfficeIds, [])
  assert.deepEqual(u.cuerpoDeUsuario({ ...datos, consultorioIds: ['o1', 'o1'] }, true).referralOfficeIds, ['o1'])
  assert.equal('referralOfficeIds' in u.cuerpoDeUsuario({ ...datos, rol: 'PORTERO', consultorioIds: ['o1'] }, true), false)
})

test('SPEC-53: admisiones del portero y ventanilla de la admisionista, al leer y al guardar', async () => {
  const u = await import('@/lib/usuarios/backend')
  const portero = u.usuarioDesdeBackend({ id: 'u1', username: 'pe', role: 'PORTER', admissionRooms: [{ id: 'r1', name: 'Lab', floor: 2 }, {}], desk: null })
  assert.deepEqual(portero.admisiones, [{ id: 'r1', nombre: 'Lab', piso: 2 }])
  assert.equal(portero.ventanilla, null)
  assert.deepEqual(u.usuarioDesdeBackend({ id: 'u2', username: 'ana', role: 'ADMISSIONS', desk: { id: 'd1', name: 'Ventanilla 1', number: 1 } }).ventanilla, { id: 'd1', nombre: 'Ventanilla 1' })

  const datos = { nombre: 'Ana', usuario: 'ana', rol: 'ADMISIONISTA', area: '', password: '', secciones: null, salaId: 'r1' }
  const fija = u.cuerpoDeUsuario({ ...datos, ventanillaId: 'd1' }, true)
  assert.equal(fija.deskId, 'd1')
  assert.equal('roomId' in fija, false, 'la sala la pone la ventanilla')
  const elige = u.cuerpoDeUsuario({ ...datos, ventanillaId: null }, true)
  assert.equal(elige.deskId, null)
  assert.equal(elige.roomId, 'r1')
  const igual = u.cuerpoDeUsuario(datos, false)
  assert.equal('deskId' in igual || 'roomId' in igual, false, 'sin saberlo, queda como estaba')

  const po = { ...datos, rol: 'PORTERO' }
  assert.deepEqual(u.cuerpoDeUsuario({ ...po, admisionIds: ['r1', 'r1'] }, true).admissionRoomIds, ['r1'])
  assert.deepEqual(u.cuerpoDeUsuario({ ...po, admisionIds: [] }, true).admissionRoomIds, [])
  const sin = u.cuerpoDeUsuario(po, false)
  assert.equal('admissionRoomIds' in sin || 'roomId' in sin || 'deskId' in sin, false)
})
