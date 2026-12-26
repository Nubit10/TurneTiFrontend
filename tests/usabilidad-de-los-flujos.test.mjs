// SPEC-54: lo que confundia al recorrer los flujos por rol.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { aLaHora } = await import('@/lib/turnos/tiempo')
const { horarioParaAgendar } = await import('@/lib/citas/horario-para-agendar')
const { conQuienEsLaCita } = await import('@/lib/citas/llegada')
const { cuerpoDeEnvio } = await import('@/lib/admisiones/backend')
const { destinosDesdeBackend } = await import('@/lib/citas/backend')
const { resumirCatalogo } = await import('@/lib/turnos/resumen-catalogo')
const { equipoLegible, ipLegible } = await import('@/lib/pantallas/nombre-del-equipo')
const { formasDeAbrirLaCartelera, textoDelAparato } = await import('@/lib/pantallas/vinculacion')
const { faltaParaAtender, pasoQueSigue, primerosPasos } = await import('@/lib/turnos/primeros-pasos')

const AGENDA = {
  fecha: '2026-12-22',
  jornadas: [
    { jornada: 'MANANA', etiqueta: 'Mañana', desde: '07:00', hasta: '12:00', franjas: ['07:00', '07:20'] },
    { jornada: 'TARDE', etiqueta: 'Tarde', desde: '13:00', hasta: '17:00', franjas: ['13:00', '13:20'] },
  ],
}
const medico = (id, datos = {}) => ({ id, nombre: `Dr. ${id}`, consultorio: 'CONS 1', jornada: 'COMPLETA', ...datos })
const columnas = (horario, i) => horario.bloques[i].columnas.map((c) => c.profesionalId)

test('a un medico sin ninguna cita se le puede dar la primera', () => {
  const horario = horarioParaAgendar(AGENDA, [{ servicio: 'Medicina general', medicos: [medico('nuevo')] }], [])
  assert.deepEqual(columnas(horario, 0), ['nuevo'])
  assert.deepEqual(columnas(horario, 1), ['nuevo'])
  assert.deepEqual(horario.bloques[1].filas, [{ hora: '13:00', agendable: true }, { hora: '13:20', agendable: true }])
})

test('cada medico sale solo en las jornadas donde el servidor deja agendarlo; sin el dato, en la suya', () => {
  const grupos = [{ servicio: 'Medicina general', medicos: [medico('tarde', { agendable: ['TARDE'] }), medico('manana', { jornada: 'MANANA' }), medico('lleno', { agendable: [] })] }]
  const horario = horarioParaAgendar(AGENDA, grupos, [])
  assert.deepEqual(columnas(horario, 0), ['manana'])
  assert.deepEqual(columnas(horario, 1), ['tarde'])
})

test('las citas que ya tiene ocupan su hora, tambien las de fuera de las franjas', () => {
  const cita = (id, hora) => ({ id, hora, profesionalId: 'a' })
  const horario = horarioParaAgendar(AGENDA, [{ servicio: 'S', medicos: [medico('a')] }], [cita('1', '06:50'), cita('2', '13:20')])
  assert.equal(horario.bloques[0].columnas[0].citas, 1, 'la de las 6:50 cuenta en la mañana')
  assert.deepEqual(horario.bloques[0].filas[0], { hora: '06:50', agendable: false })
  assert.equal(horario.bloques[1].citas['a|13:20'].length, 1)
})

test('los destinos traen en que jornadas se puede agendar', () => {
  const [grupo] = destinosDesdeBackend([{ serviceId: 's', service: 'S', professionals: [{ id: 'p', name: 'P', shift: 'FULL_DAY', bookable: ['AFTERNOON'], office: null }] }])
  assert.deepEqual(grupo.medicos[0].agendable, ['TARDE'])
})

test('al registrar la llegada se dice con quien es la cita', () => {
  assert.equal(conQuienEsLaCita({ profesionalNombre: 'Dr. Mario Paz', consultorio: 'CONS 101', servicio: 'Medicina general' }), 'Dr. Mario Paz · CONS 101 · Medicina general')
  assert.equal(conQuienEsLaCita({ profesionalNombre: 'Dr. Mario Paz', consultorio: null, servicio: null }), 'Dr. Mario Paz')
  assert.equal(conQuienEsLaCita({ profesionalNombre: '', consultorio: null, servicio: null }), null)
})

test('enviar a quien tiene cita hoy: registra su llegada, o va sin cita si se confirma', () => {
  const destino = { consultorioId: 'c', medicoId: 'm' }
  assert.deepEqual(cuerpoDeEnvio(destino, { conCita: true }), { officeId: 'c', professionalId: 'm', withAppointment: true })
  assert.deepEqual(cuerpoDeEnvio(destino, { repetida: true }), { officeId: 'c', professionalId: 'm', confirmDuplicate: true })
})

test('lo que va por orden de llegada no cuenta como "sin agenda"', () => {
  const catalogo = [{ activo: true, citas: true }, { activo: true, citas: false }]
  assert.equal(resumirCatalogo(catalogo, () => false).sinAgenda, 2)
  assert.equal(resumirCatalogo(catalogo, () => false, (s) => s.citas).sinAgenda, 1)
})

test('el dispositivo de un televisor se dice con palabras', () => {
  const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
  assert.equal(equipoLegible(windows), 'Chrome en Windows')
  assert.equal(equipoLegible(`${windows} Edg/140.0.0.0`), 'Edge en Windows')
  assert.equal(equipoLegible('Mozilla/5.0 (Linux; Android 12; BRAVIA 4K) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36 TurnosTV/1.4'), 'App Turnetix TV')
  assert.equal(equipoLegible('Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 SamsungBrowser/2.2 Safari/537.36'), 'Navegador de Samsung en un televisor Samsung')
  assert.equal(equipoLegible('Chrome en Android TV'), 'Chrome en Android TV', 'lo que ya se lee, tal cual')
  assert.equal(equipoLegible('curl/8.1'), null)
  assert.equal(equipoLegible(null), null)
  assert.equal(ipLegible('::1'), null)
  assert.equal(ipLegible('::ffff:192.168.1.7'), '192.168.1.7')
  assert.equal(textoDelAparato({ agente: windows, ip: '::1' }), 'Chrome en Windows')
})

const NADA = { servicios: [], consultorios: [], profesionales: [], medicosConPin: 0, ventanillas: 0, cuentasDeAdmisiones: 0, televisoresVinculados: 0 }

test('un negocio nuevo ve que hacer y en que orden', () => {
  const pasos = primerosPasos(NADA)
  assert.deepEqual(pasos.map((p) => p.clave), ['servicio', 'consultorio', 'medico', 'pin', 'admision', 'cuentas', 'televisor'])
  assert.equal(pasoQueSigue(pasos), 'servicio')
  assert.equal(faltaParaAtender(pasos), true)
})

test('el servicio de Admisiones y sus ventanillas no cuentan como servicio ni consultorio', () => {
  const pasos = primerosPasos({ ...NADA, servicios: [{ activo: true, esAdmisiones: true }], consultorios: [{ activo: true, esVentanilla: true }], ventanillas: 1 })
  assert.equal(pasoQueSigue(pasos), 'servicio')
  assert.equal(pasos.find((p) => p.clave === 'consultorio').hecho, false)
  assert.equal(pasos.find((p) => p.clave === 'admision').hecho, true)
})

test('con lo necesario para atender, la lista deja de salir aunque falte lo opcional', () => {
  const pasos = primerosPasos({ ...NADA, servicios: [{ activo: true }], consultorios: [{ activo: true }], profesionales: [{ activo: true }], medicosConPin: 1 })
  assert.equal(faltaParaAtender(pasos), false)
  assert.equal(pasoQueSigue(pasos), 'admision')
})

test('al vincular un televisor se dice la direccion exacta que hay que abrir', () => {
  const [primera, segunda] = formasDeAbrirLaCartelera('turnos.ejemplo.co')
  assert.match(`${primera.titulo}. ${primera.texto}`, /TV Box con Google TV.*app Turnetix TV/, 'primero la app (SPEC-61)')
  assert.match(segunda.texto, /Abre turnos\.ejemplo\.co\/tv y pulsa OK .* para activar el sonido/)
})

test('cancelar una cita no ofrece dos botones que empiezan por «Cancelar»', () => {
  const codigo = readFileSync(new URL('../components/citas/AgendaCitasClient.tsx', import.meta.url), 'utf8')
  assert.match(codigo, /confirmLabel="Cancelar cita"\s+cancelLabel="Volver"/)
})

test('«ventanilla» es solo de Admisiones: la pantalla por orden de llegada dice «punto de atención»', () => {
  for (const archivo of ['VentanillaClient.tsx', 'PiezasDeLaVentanilla.tsx']) {
    const codigo = readFileSync(new URL(`../app/operador/turnos-por-servicio/${archivo}`, import.meta.url), 'utf8')
    assert.doesNotMatch(codigo, /(title|description|aria-label)="[^"]*[Vv]entanilla/, archivo)
    assert.doesNotMatch(codigo, />[^<{}]*\b[Vv]entanillas?\b[^<{}]*<\//, archivo)
  }
})

test('la hora se dice «a la 1» y «a las 2», y siempre en 12 horas', () => {
  assert.equal(aLaHora('13:05'), 'a la 1:05 p. m.')
  assert.equal(aLaHora('14:20'), 'a las 2:20 p. m.')
  assert.equal(aLaHora('11:00'), 'a las 11:00 a. m.')
})
