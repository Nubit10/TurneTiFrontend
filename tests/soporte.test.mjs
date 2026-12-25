// SPEC-66: soporte tecnico con tickets. Textos del horario, archivos y el aviso del canal.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { archivosDe, conPunto, cuandoFue, cuandoSeAtiende, diaDeLaConversacion, horaDe, institucionDe, lugarDe, porDia, revisarAdjuntos, sedeDe, tamanoDe, textoDelArchivoBorrado, textoDelHorario } = await import('@/lib/soporte/textos')
const { interpretarMensajeDelCanal: leerMensaje } = await import('@/lib/tiempo-real/mensajes')

const { esIphoneOIpad, llaveEnBytes, nombreDelEquipo, sePuedeAvisar } = await import('@/lib/soporte/avisos-del-equipo')
const { RUTA_SOPORTE, RUTA_SOPORTE_DE_LA_PLATAFORMA, RUTA_SOPORTE_DEL_MEDICO } = await import('@/lib/contratos/soporte')

const HORAS = 'De lunes a viernes, de 8:00 a. m. a 12:00 p. m. y de 2:00 p. m. a 6:00 p. m., salvo festivos'
// Jueves 24 de diciembre de 2026, 7:30 p. m. en Colombia (ya es viernes en UTC).
const JUEVES = new Date('2026-12-25T00:30:00Z')
const horario = (cambios) => ({ attending: false, receiving: false, until: null, opensAt: '2026-12-28T13:00:00Z', holiday: false, closure: null, hours: HORAS, upcoming: null, ...cambios })

test('el horario dice si hay alguien y, si no, cuando vuelve', () => {
  assert.deepEqual(textoDelHorario(horario({ attending: true, until: '2026-12-24T17:00:00Z', opensAt: null }), new Date('2026-12-24T14:00:00Z')), {
    titulo: 'Estamos atendiendo',
    detalle: 'Hoy hasta las 12:00 p. m.',
  })
  assert.deepEqual(textoDelHorario(horario({}), JUEVES), {
    titulo: 'No estamos en servicio',
    detalle: 'Volvemos el lunes 28 de diciembre a las 8:00 a. m.',
  })
  assert.equal(textoDelHorario(horario({ holiday: true }), JUEVES).titulo, 'No estamos en servicio (hoy es festivo)')
})

test('un cierre del dueño dice el motivo y cuando se vuelve', () => {
  const cerrado = (note) => textoDelHorario(horario({ closure: { note } }), JUEVES)
  assert.deepEqual(cerrado('Vacaciones'), { titulo: 'No estamos en servicio (Vacaciones)', detalle: 'Volvemos el lunes 28 de diciembre a las 8:00 a. m.' })
  assert.equal(cerrado(null).titulo, 'No estamos en servicio')
  assert.deepEqual(textoDelHorario(horario({ opensAt: null }), JUEVES), { titulo: 'No estamos en servicio', detalle: HORAS })
})

test('los dias se cuentan con el calendario de Colombia, no con el del equipo', () => {
  assert.equal(cuandoSeAtiende('2026-12-24T19:00:00Z', new Date('2026-12-24T17:10:00Z')), 'hoy a las 2:00 p. m.')
  assert.equal(cuandoSeAtiende('2026-12-25T13:00:00Z', JUEVES), 'mañana a las 8:00 a. m.')
  assert.equal(diaDeLaConversacion('2026-12-24T23:59:00Z', JUEVES), 'Hoy')
  assert.equal(diaDeLaConversacion('2026-12-24T04:30:00Z', JUEVES), 'Ayer')
  assert.equal(diaDeLaConversacion('2026-12-21T15:00:00Z', JUEVES), 'Lunes 21 de diciembre')
  assert.equal(cuandoFue('2026-12-24T21:05:00Z', JUEVES), '4:05 p. m.')
  assert.equal(horaDe('2026-12-24T17:00:00Z'), '12:00 p. m.')
  assert.equal(conPunto('Volvemos hoy a las 2:00 p. m.'), 'Volvemos hoy a las 2:00 p. m.')
  assert.equal(conPunto('Escríbenos'), 'Escríbenos.')
})

test('el lugar sale con lo que haya', () => {
  assert.equal(lugarDe({ city: 'Chinú', department: 'Córdoba' }), 'Chinú, Córdoba')
  assert.equal(lugarDe({ city: 'Chinú', department: null }), 'Chinú')
  assert.equal(lugarDe({ city: null, department: null }), null)
})

test('un ticket dice de que institucion es, y la sede solo si se llama distinto (SPEC-72)', () => {
  const sede = { id: '1', name: 'Sede Cereté', institution: 'IPS Salud del Sinú', city: 'Cereté', department: 'Córdoba' }
  assert.equal(institucionDe(sede), 'IPS Salud del Sinú')
  assert.equal(sedeDe(sede), 'Sede Cereté · Cereté, Córdoba')
  const unica = { ...sede, name: 'ESE Hospital San Rafael de Chinú', institution: 'ESE Hospital San Rafael de Chinú' }
  assert.equal(sedeDe(unica), 'Cereté, Córdoba')
  assert.equal(sedeDe({ ...unica, city: null, department: null }), null)
  // Con un Backend anterior no llega la institucion: queda el nombre de la sede.
  assert.equal(institucionDe({ ...sede, institution: undefined }), 'Sede Cereté')
})

test('los adjuntos que no caben se dicen antes de subirlos', () => {
  const limites = { fileBytes: 1000, filesPerTicket: 3 }
  const archivo = (name, size) => ({ name, size })
  assert.deepEqual(revisarAdjuntos([archivo('a', 10)], 0, 0, limites), { aceptados: [archivo('a', 10)], aviso: null })
  const grande = revisarAdjuntos([archivo('a', 10), archivo('video.mp4', 5000)], 0, 0, limites)
  assert.equal(grande.aceptados.length, 1)
  assert.match(grande.aviso, /«video\.mp4» pesa más de/)
  assert.match(revisarAdjuntos([archivo('vacio.txt', 0)], 0, 0, limites).aviso, /está vacío/)
  const muchos = revisarAdjuntos([archivo('a', 1), archivo('b', 1)], 1, 1, limites)
  assert.equal(muchos.aceptados.length, 1)
  assert.match(muchos.aviso, /hasta 3 archivos/)
})

test('tamaños y archivos borrados se leen bien', () => {
  assert.equal(tamanoDe(300), '1 KB')
  assert.equal(tamanoDe(50 * 1024 * 1024), '50 MB')
  assert.equal(tamanoDe(2.5 * 1024 * 1024), '2,5 MB')
  assert.equal(textoDelArchivoBorrado('image'), 'Foto eliminada al cerrar el ticket')
  assert.equal(textoDelArchivoBorrado('video'), 'Video eliminado al cerrar el ticket')
})

test('la conversacion se parte por dias', () => {
  const mensaje = (id, createdAt, file = null) => ({ id, createdAt, file, fromSupport: false, authorName: 'Ana', text: 'x' })
  const mensajes = [mensaje('1', '2026-12-23T15:00:00Z'), mensaje('2', '2026-12-24T15:00:00Z', { name: 'a.png' }), mensaje('3', '2026-12-24T16:00:00Z')]
  assert.deepEqual(porDia(mensajes, JUEVES).map((g) => [g.dia, g.mensajes.length]), [['Ayer', 1], ['Hoy', 2]])
  assert.equal(archivosDe(mensajes), 1)
})

test('support.changed no es un evento de turnos: va por su propio aviso', () => {
  assert.deepEqual(leerMensaje('{"type":"support.changed","ticketId":"t1","change":"answered","userId":"u1","professionalId":null}'), {
    tipo: 'soporte',
    aviso: { ticketId: 't1', cambio: 'answered' },
  })
  assert.deepEqual(leerMensaje('{"type":"support.changed","change":"otra-cosa"}'), { tipo: 'soporte', aviso: { ticketId: null, cambio: null } })
})

test('escribiendo y en linea van aparte: no cambian ningun ticket ni llegan a los turnos (SPEC-71)', () => {
  assert.deepEqual(leerMensaje('{"type":"support.typing","ticketId":"t1","person":"user:u1"}'), { tipo: 'soporte-ahora', senal: { tipo: 'escribiendo', ticketId: 't1' } })
  assert.deepEqual(leerMensaje('{"type":"support.presence","person":"support","online":true}'), { tipo: 'soporte-ahora', senal: { tipo: 'presencia', persona: 'support', enLinea: true } })
  assert.equal(leerMensaje('{"type":"support.typing"}'), null)
  assert.equal(leerMensaje('{"type":"support.presence","person":"support"}'), null)
})

test('los tres lados del soporte existen en el Backend con las mismas partes', () => {
  const rutas = new Set(JSON.parse(readFileSync(new URL('./datos/rutas-del-backend.json', import.meta.url), 'utf8')))
  const comunes = ['GET /summary', 'GET /tickets', 'GET /tickets/*', 'POST /tickets/*/messages', 'POST /tickets/*/read', 'POST /tickets/*/typing', 'GET /files/*']
  const deQuienPide = [...comunes, 'POST /tickets']
  const deLaPlataforma = [...comunes, 'PATCH /tickets/*', 'POST /tickets/*/close', 'GET /stream', 'GET /hours', 'PUT /hours']
  const faltan = [
    [RUTA_SOPORTE, deQuienPide],
    [RUTA_SOPORTE_DEL_MEDICO, deQuienPide],
    [RUTA_SOPORTE_DE_LA_PLATAFORMA, deLaPlataforma],
  ].flatMap(([base, partes]) => partes.map((p) => p.replace(' ', ` ${base}`)).filter((ruta) => !rutas.has(ruta)))
  assert.deepEqual(faltan, [])
})

test('los avisos: que falta en cada equipo y como se llama', () => {
  const equipo = { seguro: true, conServiceWorker: true, conPush: true, esIphone: false, instalada: false, permiso: 'default' }
  assert.equal(sePuedeAvisar(equipo), 'si')
  assert.equal(sePuedeAvisar({ ...equipo, seguro: false }), 'sin-https')
  assert.equal(sePuedeAvisar({ ...equipo, permiso: 'denied' }), 'bloqueado')
  assert.equal(sePuedeAvisar({ ...equipo, conPush: false }), 'no-compatible')
  assert.equal(sePuedeAvisar({ ...equipo, esIphone: true, conPush: false }), 'falta-instalar')
  assert.equal(sePuedeAvisar({ ...equipo, esIphone: true, instalada: true }), 'si')
  assert.equal(nombreDelEquipo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36 Edg/140.0'), 'Edge en Windows')
  assert.equal(nombreDelEquipo('Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36'), 'Chrome en Android')
  assert.equal(nombreDelEquipo('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1'), 'Safari en iPhone')
  assert.equal(esIphoneOIpad('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', 5), true)
  assert.deepEqual([...llaveEnBytes('-_8B')], [251, 255, 1])
})
