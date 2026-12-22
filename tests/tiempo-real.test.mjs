// SPEC-21: el canal en vivo del Backend (lector SSE, traduccion y canal sobre fetch).
import assert from 'node:assert/strict'
import test from 'node:test'

const { crearLectorSse } = await import('@/lib/tiempo-real/lector-sse')
const { interpretarMensajeDelCanal, interesaAlMedico, esperaTrasCanalLleno } = await import('@/lib/tiempo-real/mensajes')
const { crearCanalDelBackend } = await import('@/lib/api/canal-en-vivo')

test('lector SSE: junta trozos, recuerda el id, lee retry y salta comentarios', () => {
  const mensajes = []
  const reintentos = []
  const lector = crearLectorSse((m) => mensajes.push(m), (ms) => reintentos.push(ms))
  lector.leer('retry: 1000\nid: a.1\nda')
  lector.leer('ta: {"type":"heartbeat"}\r')
  lector.leer('\n\r\n: comentario\n\ndata: uno\ndata: dos\n\n')
  assert.deepEqual(reintentos, [1000])
  assert.deepEqual(mensajes, [
    { id: 'a.1', datos: '{"type":"heartbeat"}' },
    { id: 'a.1', datos: 'uno\ndos' },
  ])
})

const slot = {
  officeId: 'o1',
  officeName: 'Consultorio 3',
  officeNumber: 3,
  seat: 'o1:p1',
  serviceId: 's1',
  serviceName: 'Medicina general',
  professionalId: 'p1',
  professionalName: 'Dra. Ana',
  ticketId: 't7',
  patientName: 'Ana Pérez',
  calledAt: '2026-12-08T14:00:00.000Z',
  timesCalled: 2,
}

test('traduce los eventos del Backend al formato interno', () => {
  const llamado = interpretarMensajeDelCanal(JSON.stringify({ type: 'ticket.called', slot, repeated: true }))
  assert.equal(llamado.tipo, 'evento')
  assert.equal(llamado.evento.tipo, 'turno.llamado')
  assert.equal(llamado.evento.repetido, true)
  assert.equal(llamado.evento.casilla.moduloId, 'o1')
  assert.equal(llamado.evento.casilla.turnoId, 't7')
  assert.equal(llamado.evento.casilla.nombrePaciente, 'Ana Pérez')

  assert.deepEqual(interpretarMensajeDelCanal('{"type":"queue.changed","serviceId":"s1","professionalId":null}'), {
    tipo: 'evento',
    evento: { tipo: 'fila.cambiada', servicioId: 's1', profesionalId: null },
  })
  assert.deepEqual(interpretarMensajeDelCanal('{"type":"office.freed","officeId":"o1","seat":"o1:p1"}').evento, {
    tipo: 'modulo.liberado',
    moduloId: 'o1',
    puesto: 'o1:p1',
  })
  assert.equal(interpretarMensajeDelCanal('{"type":"settings.changed"}').evento.tipo, 'configuracion.cambiada')
  assert.equal(interpretarMensajeDelCanal('{"type":"day.changed"}').evento.tipo, 'dia.cambiado')
  assert.equal(interpretarMensajeDelCanal('{"type":"board.changed"}').evento.tipo, 'cartelera.cambiada')
})

test('control: listo, latido y sesion cerrada; lo desconocido o roto se ignora', () => {
  assert.deepEqual(interpretarMensajeDelCanal('{"type":"channel.ready","upToDate":false}'), { tipo: 'listo', alDia: false })
  assert.deepEqual(interpretarMensajeDelCanal('{"type":"heartbeat"}'), { tipo: 'latido' })
  assert.deepEqual(interpretarMensajeDelCanal('{"type":"session.closed"}'), { tipo: 'sesion-cerrada' })
  assert.deepEqual(interpretarMensajeDelCanal('{"type":"screen.unlinked"}'), { tipo: 'sesion-cerrada' })
  assert.equal(interpretarMensajeDelCanal('{"type":"algo.nuevo"}'), null)
  assert.equal(interpretarMensajeDelCanal('{"type":"ticket.called","slot":{}}'), null)
  assert.equal(interpretarMensajeDelCanal('no es json'), null)
})

test('el medico solo relee con lo de su consultorio, su fila, el catalogo o el dia', () => {
  const medico = { consultorioId: 'o1', profesionalId: 'p1' }
  const de = (texto) => interpretarMensajeDelCanal(texto).evento
  assert.equal(interesaAlMedico(de(JSON.stringify({ type: 'ticket.called', slot, repeated: false })), medico), true)
  assert.equal(interesaAlMedico(de(JSON.stringify({ type: 'ticket.called', slot: { ...slot, officeId: 'o2' }, repeated: false })), medico), false)
  assert.equal(interesaAlMedico(de('{"type":"office.freed","officeId":"o2","seat":"o2:p9"}'), medico), false)
  assert.equal(interesaAlMedico(de('{"type":"queue.changed","serviceId":"s1","professionalId":"p1"}'), medico), true)
  assert.equal(interesaAlMedico(de('{"type":"queue.changed","serviceId":"s1","professionalId":"p2"}'), medico), false)
  assert.equal(interesaAlMedico(de('{"type":"board.changed"}'), medico), false)
  assert.equal(interesaAlMedico(de('{"type":"settings.changed"}'), medico), true)
  assert.equal(interesaAlMedico(de('{"type":"day.changed"}'), medico), true)
})

test('503: espera el Retry-After, o 15 s', () => {
  assert.equal(esperaTrasCanalLleno('15'), 15_000)
  assert.equal(esperaTrasCanalLleno(null), 15_000)
})

/** Un fetch de prueba: cada llamada responde con lo que diga `respuestas` en orden. */
function servidorDePrueba(respuestas) {
  const peticiones = []
  const pedir = async (url, init) => {
    peticiones.push({ url, cabeceras: init.headers })
    const siguiente = respuestas.shift()
    if (!siguiente) return new Promise(() => {})
    if (siguiente.status) return new Response(siguiente.cuerpo ?? null, { status: siguiente.status, headers: siguiente.cabeceras })
    return new Response(siguiente.flujo, { status: 200, headers: { 'content-type': 'text/event-stream' } })
  }
  return { pedir, peticiones }
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

test('canal: al cerrarse el servidor reabre con Last-Event-ID y sin el token en la URL', async () => {
  const listos = []
  const eventos = []
  const { pedir, peticiones } = servidorDePrueba([
    { flujo: 'retry: 5\nid: m.1\ndata: {"type":"channel.ready","upToDate":false}\n\nid: m.2\ndata: {"type":"queue.changed","serviceId":"s1","professionalId":null}\n\n' },
    { flujo: 'id: m.3\ndata: {"type":"channel.ready","upToDate":true}\n\n' },
  ])
  const canal = crearCanalDelBackend({
    ruta: '/api/realtime/stream',
    pedirAlServidor: pedir,
    alListo: (alDia) => listos.push(alDia),
    alEvento: (e) => eventos.push(e.tipo),
    alCaer: () => {},
    alNoAutorizado: () => assert.fail('no debia haber 401'),
  })
  await esperar(60)
  canal.cerrar()
  assert.deepEqual(listos, [false, true])
  assert.deepEqual(eventos, ['fila.cambiada'])
  assert.equal(peticiones[0].cabeceras['last-event-id'], undefined)
  assert.equal(peticiones[1].cabeceras['last-event-id'], 'm.2')
  assert.ok(peticiones.every((p) => p.url === '/api/realtime/stream'))
})

test('canal: 401 avisa una vez y no reintenta', async () => {
  let noAutorizado = 0
  const { pedir, peticiones } = servidorDePrueba([{ status: 401 }])
  crearCanalDelBackend({
    ruta: '/api/doctor/stream',
    pedirAlServidor: pedir,
    alListo: () => {},
    alEvento: () => {},
    alCaer: () => {},
    alNoAutorizado: () => noAutorizado++,
  })
  await esperar(30)
  assert.equal(noAutorizado, 1)
  assert.equal(peticiones.length, 1)
})

test('canal: session.closed vuelve al PIN y no reconecta', async () => {
  let cerradas = 0
  const { pedir, peticiones } = servidorDePrueba([
    { flujo: 'retry: 1\nid: d.1\ndata: {"type":"channel.ready","upToDate":true}\n\nid: d.2\ndata: {"type":"session.closed"}\n\n' },
    { flujo: '' },
  ])
  crearCanalDelBackend({
    ruta: '/api/doctor/stream',
    pedirAlServidor: pedir,
    alListo: () => {},
    alEvento: () => {},
    alCaer: () => {},
    alNoAutorizado: () => {},
    alSesionCerrada: () => cerradas++,
  })
  await esperar(30)
  assert.equal(cerradas, 1)
  assert.equal(peticiones.length, 1)
})

test('canal: 503 respeta el Retry-After antes de reabrir', async () => {
  const { pedir, peticiones } = servidorDePrueba([{ status: 503, cabeceras: { 'retry-after': '0' } }, { flujo: '' }])
  let caidas = 0
  const canal = crearCanalDelBackend({
    ruta: '/api/realtime/stream',
    pedirAlServidor: pedir,
    alListo: () => {},
    alEvento: () => {},
    alCaer: () => caidas++,
    alNoAutorizado: () => {},
  })
  await esperar(30)
  canal.cerrar()
  assert.ok(caidas >= 1)
  assert.ok(peticiones.length >= 2)
})
