// SPEC-74: los pisos con sus salas y sus televisores contra el Backend. `GET /rooms`,
// aparatos, diseño, contenido, la foto del televisor y el vinculo. Lo que
// muestra cada uno, en `que-muestra.test.mjs`.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  agruparPorServicio,
  aparatoRespondido,
  contenidoHaciaElBackend,
  disenoDesdeElBackend,
  disenoHaciaElBackend,
  pantallaDelTelevisorDesdeElBackend,
  textoDeAparatos,
  pisosDesdeElBackend,
  televisorDesdeElBackend,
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
  floor: 1,
  name: 'TV pasillo',
  position: 1,
  pin: null,
  roomIds: ['r1', 'r3', ''],
  devices: [
    { id: 'd1', name: 'Pared norte', voice: true, linkedAt: '2026-12-10T21:05:00.000Z', connected: false, lastConnectionAt: '2026-12-10T21:05:02.000Z', appVersion: '1.4.0', agent: 'Chrome', ip: '190.1.2.3' },
    { id: 'd2', name: '', voice: false, linkedAt: '2026-12-10T21:06:00.000Z', connected: true, lastConnectionAt: '2026-12-11T08:00:00.000Z', appVersion: null, agent: null, ip: null },
    { name: 'sin id' },
  ],
  connectedDevices: 1,
  layout: LAYOUT,
  media: { videoIds: ['v1'], imageIds: null, slideSeconds: 10, videoMuted: false },
  createdAt: '2026-12-10T21:01:00.000Z',
}

const ROOMS = {
  rooms: [
    { id: 'r2', name: 'Laboratorio', floor: 2, position: 0, createdAt: 'x' },
    { id: 'r3', name: 'Resultados', floor: 1, position: 2 },
    {
      id: 'r1',
      name: 'Consulta externa',
      floor: 1,
      position: 1,
      createdAt: '2026-12-10T21:00:00.000Z',
      offices: [{ id: 'c10', name: 'Consultorio 10', number: 10 }, { id: 'c2', name: 'Consultorio 2', number: 2 }, { id: 'x' }],
      desks: [{ id: 'p1', name: 'Ventanilla 1', number: 1, isActive: true }],
      admissionsWaiting: 4,
      shownIn: ['TV entrada', 'TV pasillo'],
    },
    { name: 'sin id', floor: 1 },
    { id: 'r9', name: 'piso escrito a mano', floor: 'Piso 1' },
  ],
  screens: [
    { id: 't9', name: 'TV laboratorio', floor: 2, position: 0, roomIds: ['r2'] },
    TV,
    { id: 't1', name: 'TV entrada', floor: 1, position: 0, pin: '482', roomIds: [], devices: [], layout: null, media: null },
  ],
  withoutRoom: [{ id: 'c7', name: 'Consultorio 7', number: 7 }],
}

test('GET /rooms: salas y televisores por piso y en su orden, en español', () => {
  const { salas, televisores, sinSala } = pisosDesdeElBackend(ROOMS)
  assert.deepEqual(salas.map((s) => [s.piso, s.id]), [[1, 'r1'], [1, 'r3'], [2, 'r2']], 'sin id o sin piso, se descartan')
  const [sala] = salas
  assert.deepEqual(sala.consultorios.map((c) => c.id), ['c2', 'c10'], 'por numero')
  assert.deepEqual(sala.puestos.map((p) => p.id), ['p1'])
  assert.equal(sala.admisionesEsperando, 4)
  assert.deepEqual(sala.seVeEn, ['TV entrada', 'TV pasillo'])
  assert.deepEqual(sinSala, [{ id: 'c7', nombre: 'Consultorio 7', numero: 7 }])
  assert.deepEqual(televisores.map((t) => t.id), ['t1', 't2', 't9'])
  const [entrada, pasillo] = televisores
  assert.equal(entrada.pin, '482')
  assert.equal(entrada.piso, 1)
  assert.deepEqual(entrada.salaIds, [])
  assert.equal(entrada.vinculado, false)
  assert.equal(textoDeAparatos(entrada), 'Sin dispositivos')
  assert.deepEqual(entrada.diseno, DISENO_DE_FABRICA, 'sin layout, el de fabrica')
  assert.deepEqual(entrada.contenido, { videoIds: null, imagenIds: null, segundosPorImagen: 8, videoSinSonido: true })
  assert.equal(pasillo.pin, null)
  assert.deepEqual(pasillo.salaIds, ['r1', 'r3'])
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
  assert.deepEqual(pasillo.diseno.turnos, { visible: true, x: 0, y: 0, w: 12, h: 8 })
  assert.deepEqual(pasillo.diseno.imagenes, { visible: false, x: 6, y: 8, w: 6, h: 4 })
  assert.deepEqual(pasillo.contenido, { videoIds: ['v1'], imagenIds: null, segundosPorImagen: 10, videoSinSonido: false })
  assert.deepEqual(salasDesdeElBackend(null), [])
  assert.deepEqual(pisosDesdeElBackend(null), { salas: [], televisores: [], sinSala: [] })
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

test('grupos por servicio, sin servicio al final', () => {
  const grupos = agruparPorServicio([
    { id: 'b', nombre: 'Cons 2', numero: 2, servicio: 'Odontología' },
    { id: 'c', nombre: 'Caja', numero: null, servicio: null },
    { id: 'a', nombre: 'Cons 1', numero: 1, servicio: 'Consulta externa' },
  ])
  assert.deepEqual(grupos.map((g) => g.servicio), ['Consulta externa', 'Odontología', 'Sin servicio'])
})

test('respuestas de una sala, un televisor y un aparato', () => {
  assert.equal(salaRespondida({ room: ROOMS.rooms[2] })?.consultorios.length, 2)
  const creado = televisorRespondido({ screen: { ...TV, pin: '731' }, pin: '731' })
  assert.equal(creado.pin, '731')
  assert.equal(creado.televisor?.id, 't2')
  const cambiado = aparatoRespondido({ device: { id: 'd1', name: 'Sala B', voice: false }, screen: TV })
  assert.equal(cambiado.aparato?.nombre, 'Sala B')
  assert.equal(cambiado.aparato?.conVoz, false)
  assert.equal(cambiado.televisor?.id, 't2')
})

test('screen de la foto: diseño, videos e imagenes de https', () => {
  const pantalla = pantallaDelTelevisorDesdeElBackend({
    id: 't1',
    name: 'TV entrada',
    roomName: 'Sala de espera',
    floor: 1,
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
  assert.equal(pantalla?.piso, 1)
  assert.deepEqual(pantalla?.videos.map((v) => v.id), ['v1'])
  assert.equal(pantalla?.videos[0].miniatura, 'https://res.cloudinary.com/x/v.jpg')
  assert.equal(pantalla?.segundosPorImagen, 5)
  assert.equal(pantalla?.diseno.video.y, 8)
  assert.equal(pantallaDelTelevisorDesdeElBackend(undefined), null)
})

test('el 201 del vinculo dice el televisor, la sala y el piso', () => {
  assert.deepEqual(vinculoDesdeElBackend({ token: 'x', screenId: 't1', name: 'TV entrada', roomName: 'Sala de espera', floor: 2 }), {
    nombre: 'TV entrada',
    sala: 'Sala de espera',
    piso: 2,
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
  const tv = televisorDesdeElBackend({ id: 't1', floor: 1, name: 'Entrada', layout: soloVideo, adsOnly: true })
  assert.equal(tv.publicidad, true)
  assert.equal(tv.diseno.encabezado, false)
  // Sin `adsOnly` (Backend viejo): se deduce de Turnos.
  assert.equal(televisorDesdeElBackend({ id: 't2', floor: 1, name: 'B', layout: soloVideo }).publicidad, true)
  assert.equal(televisorDesdeElBackend({ id: 't3', floor: 1, name: 'C', layout: LAYOUT }).publicidad, false)
  const pantalla = pantallaDelTelevisorDesdeElBackend({ id: 't1', name: 'Entrada', layout: soloVideo, adsOnly: true, media: {} })
  assert.equal(pantalla.publicidad, true)
  assert.equal(pantalla.diseno.turnos.visible, false)
})
