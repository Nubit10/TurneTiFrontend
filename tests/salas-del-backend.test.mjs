// SPEC-34 y SPEC-43: las salas y sus televisores contra el Backend. `GET /rooms`,
// lo que muestra, aparatos, consultorios de la sala, columna "Servicio", diseño, contenido, la foto del televisor y
// el vinculo.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  agruparPorServicio,
  aparatoRespondido,
  avisoDesdeElBackend,
  contenidoHaciaElBackend,
  cuerpoDeLoQueMuestra,
  disenoDesdeElBackend,
  copiarLoQueMuestra,
  disenoHaciaElBackend,
  consultoriosQueMuestra,
  loQueTiene,
  loQueMuestraEnPalabras,
  pantallaDelTelevisorDesdeElBackend,
  problemaDeLoQueMuestra,
  salaDeCadaConsultorio,
  textoDeAparatos,
  televisorDeLaSalaDesdeElBackend,
  presentacionDesdeElBackend,
  presentacionHaciaElBackend,
  salaRespondida,
  salasDesdeElBackend,
  televisorRespondido,
  vinculoDesdeElBackend,
} = await import('@/lib/pantallas/salas-del-backend')
const { DISENO_DE_FABRICA } = await import('@/lib/pantallas/diseno-del-televisor')

const LAYOUT = {
  queue: { visible: true, x: 0, y: 0, w: 12, h: 8 },
  video: { visible: true, x: 0, y: 8, w: 6, h: 4 },
  images: { visible: false, x: 6, y: 8, w: 6, h: 4 },
  showHeader: true,
}

const TV = {
  id: 't2',
  roomId: 'r1',
  name: 'TV pasillo',
  position: 1,
  pin: null,
  show: 'offices',
  officeIds: ['o1', 'o3', ''],
  devices: [
    { id: 'd1', name: 'Pared norte', voice: true, linkedAt: '2026-12-10T21:05:00.000Z', connected: false, lastConnectionAt: '2026-12-10T21:05:02.000Z', appVersion: '1.4.0', agent: 'Chrome', ip: '190.1.2.3' },
    { id: 'd2', name: '', voice: false, linkedAt: '2026-12-10T21:06:00.000Z', connected: true, lastConnectionAt: '2026-12-11T08:00:00.000Z', appVersion: null, agent: null, ip: null },
    { name: 'sin id' },
  ],
  connectedDevices: 1,
  presentation: { show: 'specialty' },
  layout: LAYOUT,
  media: { videoIds: ['v1'], imageIds: null, slideSeconds: 10, videoMuted: false },
  createdAt: '2026-12-10T21:01:00.000Z',
}

const ROOMS = {
  rooms: [
    { id: 'r2', name: 'Laboratorio', floor: 'Piso 2', position: 1, createdAt: 'x', screens: [] },
    {
      id: 'r1',
      name: 'Sala de espera',
      floor: ' Piso 1 ',
      position: 0,
      createdAt: '2026-12-10T21:00:00.000Z',
      screens: [TV, { id: 't1', name: 'TV entrada', position: 0, pin: '482', show: 'room', officeIds: ['o9'], devices: [], layout: null, media: null }],
      offices: [
        { id: 'o3', name: 'Consultorio 3', number: 3, serviceId: 's1', serviceName: 'Consulta externa', isActive: true },
        { id: 'o1', name: 'Consultorio 1', number: 1, serviceId: 's1', serviceName: 'Consulta externa', isActive: false },
      ],
      desks: [{ id: 'p1', name: 'Ventanilla 1', number: 1, isActive: true }],
    },
    { name: 'sin id' },
  ],
}

test('GET /rooms: salas y televisores en su orden, en español', () => {
  const salas = salasDesdeElBackend(ROOMS)
  assert.deepEqual(salas.map((s) => s.id), ['r1', 'r2'])
  const [sala] = salas
  assert.equal(sala.piso, 'Piso 1')
  assert.deepEqual(sala.televisores.map((t) => t.id), ['t1', 't2'])
  const [entrada, pasillo] = sala.televisores
  assert.equal(entrada.pin, '482')
  assert.equal(entrada.salaId, 'r1')
  assert.equal(entrada.muestra, 'sala')
  assert.deepEqual(entrada.consultorioIds, [], 'sin "Elegir consultorios", los ids no cuentan')
  assert.equal(entrada.vinculado, false)
  assert.equal(textoDeAparatos(entrada), 'Sin dispositivos')
  assert.deepEqual(entrada.diseno, DISENO_DE_FABRICA, 'sin layout, el de fabrica')
  assert.deepEqual(entrada.contenido, { videoIds: null, imagenIds: null, segundosPorImagen: 8, videoSinSonido: true })
  assert.equal(pasillo.pin, null)
  assert.equal(pasillo.muestra, 'consultorios')
  assert.deepEqual(pasillo.consultorioIds, ['o1', 'o3'])
  assert.equal(pasillo.vinculado, true)
  assert.equal(pasillo.enLinea, true, 'uno de sus aparatos esta conectado')
  assert.equal(pasillo.ultimaConexion, '2026-12-11T08:00:00.000Z', 'la mas reciente de sus aparatos')
  assert.deepEqual(
    pasillo.aparatos.map((a) => [a.id, a.nombre, a.conVoz, a.enLinea, a.versionApp]),
    [
      ['d1', 'Pared norte', true, false, '1.4.0'],
      ['d2', 'Dispositivo 2', false, true, null],
    ],
  )
  assert.equal(textoDeAparatos(pasillo), '2 dispositivos · 1 conectado')
  assert.deepEqual(sala.consultorios.map((c) => [c.id, c.numero, c.activo]), [['o1', 1, false], ['o3', 3, true]], 'por numero')
  assert.deepEqual(salas[1].consultorios, [], 'sin `offices`, ninguno')
  assert.deepEqual(pasillo.presentacion, { muestra: 'especialidad' })
  assert.deepEqual(pasillo.diseno.turnos, { visible: true, x: 0, y: 0, w: 12, h: 8 })
  assert.deepEqual(pasillo.diseno.imagenes, { visible: false, x: 6, y: 8, w: 6, h: 4 })
  assert.deepEqual(pasillo.contenido, { videoIds: ['v1'], imagenIds: null, segundosPorImagen: 10, videoSinSonido: false })
  assert.deepEqual(salasDesdeElBackend(null), [])
})

test('diseño y contenido vuelven al Backend con las tres secciones', () => {
  const diseno = disenoDesdeElBackend(LAYOUT)
  assert.deepEqual(disenoHaciaElBackend(diseno), LAYOUT)
  // SPEC-38: Turnos escondido se acepta; sin `showHeader`, con encabezado.
  assert.equal(disenoDesdeElBackend({ ...LAYOUT, queue: { ...LAYOUT.queue, visible: false } }).turnos.visible, false)
  const { showHeader: _, ...sinEncabezado } = LAYOUT
  assert.equal(disenoDesdeElBackend(sinEncabezado).encabezado, true)
  assert.equal(disenoHaciaElBackend(disenoDesdeElBackend({ ...LAYOUT, showHeader: false })).showHeader, false)
  // Las tres escondidas (no deberia llegar): Turnos se ve.
  const vacio = { ...LAYOUT, queue: { ...LAYOUT.queue, visible: false }, video: { ...LAYOUT.video, visible: false } }
  assert.equal(disenoDesdeElBackend(vacio).turnos.visible, true)
  assert.deepEqual(contenidoHaciaElBackend({ videoIds: [], imagenIds: null, segundosPorImagen: 5, videoSinSonido: true }), {
    videoIds: [],
    imageIds: null,
    slideSeconds: 5,
    videoMuted: true,
  })
})

test('lo que muestra y la columna "Servicio" de ida y vuelta', () => {
  assert.deepEqual(cuerpoDeLoQueMuestra('sala', ['o1']), { show: 'room', showAdmissions: true }, 'officeIds solo con Elegir consultorios')
  assert.deepEqual(cuerpoDeLoQueMuestra('todo'), { show: 'all', showAdmissions: true })
  assert.deepEqual(cuerpoDeLoQueMuestra('consultorios', ['o1', 'o1', 'o2']), { show: 'offices', showAdmissions: true, officeIds: ['o1', 'o2'] })
  assert.deepEqual(cuerpoDeLoQueMuestra('ninguno'), { show: 'none', showAdmissions: true })
  assert.deepEqual(cuerpoDeLoQueMuestra('sala', [], false), { show: 'room', showAdmissions: false })
  assert.match(problemaDeLoQueMuestra('ninguno', [], false), /consultorios, admisiones o las dos/)
  assert.equal(problemaDeLoQueMuestra('ninguno', [], true), null)
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 'x', show: 'none' })?.muestra, 'ninguno')
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 'x' })?.admisiones, true, 'sin `showAdmissions`, con admisiones')
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 'x', showAdmissions: false })?.admisiones, false)
  assert.equal(problemaDeLoQueMuestra('consultorios', []) !== null, true)
  assert.equal(problemaDeLoQueMuestra('sala', []), null)
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 'x', show: 'raro' })?.muestra, 'sala', 'lo que no se entiende = de fabrica')
  const sala = { consultorios: [{}, {}, {}], puestos: [{ activo: true }] }
  const sinVentanillas = { consultorios: [{}], puestos: [{ activo: false }] }
  assert.equal(loQueMuestraEnPalabras('sala', [], sala), 'Consultorios y admisiones')
  assert.equal(loQueMuestraEnPalabras('sala', [], sala, false), 'Consultorios de la sala')
  assert.equal(loQueMuestraEnPalabras('sala', [], sinVentanillas), 'Consultorios y admisiones (la sala no tiene ventanillas)')
  assert.equal(loQueMuestraEnPalabras('sala', [], { consultorios: [], puestos: [] }), 'Consultorios y admisiones (la sala no tiene consultorios ni ventanillas)')
  assert.equal(loQueMuestraEnPalabras('sala', [], { consultorios: [], puestos: [] }, false), 'Consultorios de la sala (la sala no tiene consultorios)')
  assert.equal(loQueMuestraEnPalabras('ninguno', [], sala), 'Admisiones')
  assert.equal(loQueMuestraEnPalabras('ninguno', [], sinVentanillas), 'Admisiones (la sala no tiene ventanillas)')
  assert.equal(loQueMuestraEnPalabras('consultorios', ['a'], sala, false), '1 consultorio elegido')
  assert.equal(loQueMuestraEnPalabras('consultorios', ['a', 'b'], sala), '2 consultorios elegidos y admisiones')
  assert.equal(loQueMuestraEnPalabras('todo', [], sala, false), 'Todos los consultorios')
  assert.equal(presentacionDesdeElBackend({}), null)
  const p = presentacionDesdeElBackend({ show: 'programOrSpecialty', showByOffice: { o1: 'service', o2: 'raro' } })
  assert.deepEqual(p, { muestra: 'programaOEspecialidad', muestraPorConsultorio: { o1: 'servicio' } })
  assert.deepEqual(presentacionHaciaElBackend(p), { show: 'programOrSpecialty', showByOffice: { o1: 'service' } })
  assert.equal(presentacionHaciaElBackend(null), null)
})

test('copiar de otro televisor no agrega lo que este no tiene (SPEC-50)', () => {
  const ambos = { muestra: 'consultorios', consultorioIds: ['a'], admisiones: true }
  const soloAdmisiones = { muestra: 'ninguno', consultorioIds: [], admisiones: true }
  assert.deepEqual(copiarLoQueMuestra(ambos, loQueTiene(ambos)), ambos)
  assert.deepEqual(copiarLoQueMuestra(ambos, { consultorios: true, admisiones: false }), { ...ambos, admisiones: false })
  assert.deepEqual(copiarLoQueMuestra(ambos, loQueTiene(soloAdmisiones)), soloAdmisiones)
  assert.equal(copiarLoQueMuestra(soloAdmisiones, { consultorios: true, admisiones: false }), null)
})

test('los consultorios que salen en un televisor (SPEC-52)', () => {
  const sala = { consultorios: [{ id: 'a' }] }
  const todos = [{ id: 'a' }, { id: 'b' }]
  assert.deepEqual([...consultoriosQueMuestra('sala', ['b'], sala, todos)], ['a'])
  assert.deepEqual([...consultoriosQueMuestra('consultorios', ['b'], sala, todos)], ['b'])
  assert.deepEqual([...consultoriosQueMuestra('todo', [], null, todos)], ['a', 'b'])
  assert.deepEqual([...consultoriosQueMuestra('ninguno', ['b'], sala, todos)], [])
  assert.deepEqual([...consultoriosQueMuestra('sala', [], null, todos)], [])
})

test('consultorios: sala de cada uno y grupos por servicio', () => {
  const salas = salasDesdeElBackend(ROOMS)
  assert.deepEqual(salaDeCadaConsultorio(salas).get('o3'), { id: 'r1', nombre: 'Sala de espera' })
  const grupos = agruparPorServicio([
    { id: 'b', nombre: 'Cons 2', numero: 2, servicio: 'Odontología' },
    { id: 'c', nombre: 'Caja', numero: null, servicio: null },
    { id: 'a', nombre: 'Cons 1', numero: 1, servicio: 'Consulta externa' },
  ])
  assert.deepEqual(grupos.map((g) => g.servicio), ['Consulta externa', 'Odontología', 'Sin servicio'])
})

test('respuestas de una sala, un televisor, un aparato y el aviso de consultorios', () => {
  assert.equal(salaRespondida({ room: ROOMS.rooms[1] })?.televisores.length, 2)
  const creado = televisorRespondido({ screen: { ...TV, pin: '731' }, pin: '731' })
  assert.equal(creado.pin, '731')
  assert.equal(creado.televisor?.id, 't2')
  const cambiado = aparatoRespondido({ device: { id: 'd1', name: 'Sala B', voice: false }, screen: TV })
  assert.equal(cambiado.aparato?.nombre, 'Sala B')
  assert.equal(cambiado.aparato?.conVoz, false)
  assert.equal(cambiado.televisor?.id, 't2')
  assert.deepEqual(avisoDesdeElBackend({ applies: false, offices: [{ id: 'o', name: 'x' }] }), { aplica: false, consultorios: [] })
  assert.deepEqual(
    avisoDesdeElBackend({
      applies: true,
      offices: [
        { id: 'o5', name: 'Consultorio 5', number: 5, serviceName: 'Odontología', roomId: null, doctorToday: 'ANA PEREZ' },
        { id: 'o2', name: 'Consultorio 2', number: 2, serviceName: null, roomId: 'r1', doctorToday: null },
        { id: '' },
      ],
    }),
    {
      aplica: true,
      consultorios: [
        { id: 'o2', nombre: 'Consultorio 2', numero: 2, servicio: null, salaId: 'r1', medicoDeHoy: null },
        { id: 'o5', nombre: 'Consultorio 5', numero: 5, servicio: 'Odontología', salaId: null, medicoDeHoy: 'ANA PEREZ' },
      ],
    },
  )
})

test('screen de la foto: diseño, videos e imagenes de https', () => {
  const pantalla = pantallaDelTelevisorDesdeElBackend({
    id: 't1',
    name: 'TV entrada',
    roomName: 'Sala de espera',
    floor: 'Piso 1',
    layout: LAYOUT,
    media: {
      videos: [
        { id: 'v1', url: 'https://res.cloudinary.com/x/v.mp4', posterUrl: 'https://res.cloudinary.com/x/v.jpg', width: 1920, height: 1080, duration: 42.5, name: 'promo.mp4' },
        { id: 'v2', url: 'http://inseguro/v.mp4' },
      ],
      images: [],
      slideSeconds: 5,
      videoMuted: true,
    },
  })
  assert.equal(pantalla?.sala, 'Sala de espera')
  assert.deepEqual(pantalla?.videos.map((v) => v.id), ['v1'])
  assert.equal(pantalla?.videos[0].miniatura, 'https://res.cloudinary.com/x/v.jpg')
  assert.equal(pantalla?.segundosPorImagen, 5)
  assert.equal(pantalla?.diseno.video.y, 8)
  assert.equal(pantallaDelTelevisorDesdeElBackend(undefined), null)
})

test('el 201 del vinculo dice el televisor, la sala y el piso', () => {
  assert.deepEqual(vinculoDesdeElBackend({ token: 'x', screenId: 't1', name: 'TV entrada', roomName: 'Sala de espera', floor: null }), {
    nombre: 'TV entrada',
    sala: 'Sala de espera',
    piso: null,
  })
  assert.deepEqual(vinculoDesdeElBackend(null), { nombre: 'Televisor', sala: null, piso: null })
})

test('screen.changed llega como televisor.cambiado y pide la foto', async () => {
  const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')
  const { eventoPideResincronizar } = await import('@/lib/turnos/pantalla-tv')
  const mensaje = interpretarMensajeDelCanal(JSON.stringify({ type: 'screen.changed', screenIds: ['t1', 3, 't2'] }))
  assert.deepEqual(mensaje, { tipo: 'evento', evento: { tipo: 'televisor.cambiado', televisorIds: ['t1', 't2'] } })
  assert.equal(eventoPideResincronizar(mensaje.evento), true)
})

test('SPEC-38: adsOnly en la sala y en la foto del televisor', () => {
  const soloVideo = { queue: { visible: false, x: 0, y: 0, w: 8, h: 12 }, video: { visible: true, x: 0, y: 0, w: 12, h: 12 }, images: { visible: false, x: 8, y: 6, w: 4, h: 6 }, showHeader: false }
  const tv = televisorDeLaSalaDesdeElBackend({ id: 't1', name: 'Entrada', layout: soloVideo, adsOnly: true })
  assert.equal(tv.publicidad, true)
  assert.equal(tv.diseno.encabezado, false)
  // Sin `adsOnly` (Backend viejo): se deduce de Turnos.
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 't2', name: 'B', layout: soloVideo }).publicidad, true)
  assert.equal(televisorDeLaSalaDesdeElBackend({ id: 't3', name: 'C', layout: LAYOUT }).publicidad, false)
  const pantalla = pantallaDelTelevisorDesdeElBackend({ id: 't1', name: 'Entrada', layout: soloVideo, adsOnly: true, media: {} })
  assert.equal(pantalla.publicidad, true)
  assert.equal(pantalla.diseno.turnos.visible, false)
})
