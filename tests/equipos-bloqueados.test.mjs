// SPEC-20: equipos bloqueados por PIN y cierres de consultorio que no
// llegaron. Lectura tolerante de lo que manda el Backend, cuenta regresiva,
// filtro local de intentos y `pendingCloses` de "Siguiente".
import assert from 'node:assert/strict'
import test from 'node:test'

const { bloqueosDesdeBackend, historialDesdeBackend, bloqueosVigentes, cuentaRegresiva, otrasIps } = await import(
  '@/lib/seguridad/equipos-bloqueados'
)
const { filtrarIntentos, LARGO_MAXIMO_BUSQUEDA } = await import('@/lib/seguridad/filtro-de-intentos')
const { avisosDesdeBackend, pendingClosesParaElBackend, nombreDelCierre, MAXIMO_CIERRES_REPORTADOS } = await import(
  '@/lib/consultorio/cierres-sin-registrar'
)

const BLOQUEO = {
  id: 'C9fJo2B',
  gate: 'doctor',
  ip: '181.50.1.1',
  from: '2026-12-09T03:18:52.377Z',
  until: '2026-12-09T03:23:52.374Z',
  identification: 'ANA GÓMEZ',
  looksLike: 'LUIS PÉREZ',
  device: 'Windows 10 · Chrome 130',
  code: '050D36',
  network: 'probable',
  location: 'Probablemente del negocio',
}

test('los bloqueos salen del mas nuevo al mas viejo y se descarta lo que no sirve', () => {
  const viejo = { ...BLOQUEO, id: 'viejo', from: '2026-12-09T01:00:00.000Z' }
  const leidos = bloqueosDesdeBackend({ blocks: [viejo, BLOQUEO, { id: 'sin-codigo' }, null] })
  assert.deepEqual(leidos.map((b) => b.id), ['C9fJo2B', 'viejo'])
  assert.equal(leidos[0].looksLike, 'LUIS PÉREZ')
  assert.deepEqual(bloqueosDesdeBackend(null), [])
})

test('una red desconocida es "unknown" y sin location se rotula sola', () => {
  const [b] = bloqueosDesdeBackend({ blocks: [{ ...BLOQUEO, network: 'marte', location: undefined }] })
  assert.equal(b.network, 'unknown')
  assert.equal(b.location, 'No se sabe')
})

test('al vencer, el bloqueo sale de la lista sin esperar la relectura', () => {
  const [b] = bloqueosDesdeBackend({ blocks: [BLOQUEO] })
  assert.equal(bloqueosVigentes([b], Date.parse('2026-12-09T03:23:00.000Z')).length, 1)
  assert.equal(bloqueosVigentes([b], Date.parse('2026-12-09T03:23:52.374Z')).length, 0)
})

test('la cuenta regresiva es minutos:segundos y no baja de cero', () => {
  assert.equal(cuentaRegresiva('2026-12-09T03:23:52.000Z', Date.parse('2026-12-09T03:19:45.000Z')), '4:07')
  assert.equal(cuentaRegresiva('2026-12-09T03:23:52.000Z', Date.parse('2026-12-09T03:30:00.000Z')), '0:00')
})

test('el historial trae desbloqueo, quien entro despues e intentos ordenados por el ultimo', () => {
  const h = historialDesdeBackend({
    hours: 24,
    history: [{ ...BLOQUEO, unlock: { by: 'Admin S17', at: '2026-12-09T03:20:00.000Z' }, enteredAfter: { name: 'ANA GÓMEZ', at: '2026-12-09T03:21:00.000Z' }, timesBlocked: 2 }],
    attempts: [
      { ...BLOQUEO, key: 'doctor-A', ipCount: 1, failedAttempts: 4, lastAttempt: '2026-12-09T01:00:00.000Z', blockedNow: false },
      { ...BLOQUEO, key: 'doctor-B', ipCount: 3, failedAttempts: 8, firstAttempt: '2026-12-09T02:00:00.000Z', lastAttempt: '2026-12-09T03:00:00.000Z', timesBlocked: 2, blockedNow: true, enteredAfter: null, unlock: null },
    ],
  })
  assert.equal(h.hours, 24)
  assert.equal(h.history[0].unlock.by, 'Admin S17')
  assert.equal(h.history[0].enteredAfter.name, 'ANA GÓMEZ')
  assert.equal(h.history[0].timesBlocked, 2)
  assert.deepEqual(h.attempts.map((a) => a.key), ['doctor-B', 'doctor-A'])
  assert.equal(h.attempts[1].firstAttempt, '2026-12-09T01:00:00.000Z', 'sin primero, cuenta el ultimo')
  assert.equal(otrasIps(h.attempts[0].ipCount), '+2 IP')
  assert.equal(otrasIps(1), null)
})

test('un historial vacio (servidor reiniciado) no rompe nada', () => {
  assert.deepEqual(historialDesdeBackend({}), { hours: 72, history: [], attempts: [] })
})

test('el filtro de intentos busca por equipo, lugar, persona o IP, sin mayusculas ni tildes y con tope de largo', () => {
  const filas = [
    { device: 'Windows 10 · Chrome 130', location: 'Probablemente del negocio', identification: 'ANA GÓMEZ', ip: '203.0.113.5' },
    { device: 'Android · Chrome', location: 'De otra red', identification: null, ip: '198.51.100.7' },
    { device: 'iPhone · Safari', location: 'No se sabe', identification: null, ip: null },
  ]
  assert.equal(filtrarIntentos(filas, '').length, 3)
  assert.deepEqual(filtrarIntentos(filas, ' gomez ').map((f) => f.ip), ['203.0.113.5'])
  assert.deepEqual(filtrarIntentos(filas, '198.51').map((f) => f.device), ['Android · Chrome'])
  assert.deepEqual(filtrarIntentos(filas, 'iphone').map((f) => f.ip), [null])
  assert.deepEqual(filtrarIntentos(filas, 'otra red').map((f) => f.ip), ['198.51.100.7'])
  assert.deepEqual(filtrarIntentos(filas, 'ANA' + 'x'.repeat(LARGO_MAXIMO_BUSQUEDA)), [])
  assert.ok(LARGO_MAXIMO_BUSQUEDA >= 39, 'cabe una IPv6 completa')
})

test('los avisos de cierres sin ticketId o sin hora valida se descartan', () => {
  const avisos = avisosDesdeBackend({
    notices: [
      { ticketId: 't1', patientName: 'JUAN PÉREZ', type: 'attended', queuedAt: '2026-12-09T14:02:11.000Z', professional: 'ANA GÓMEZ', office: 'CONS 01' },
      { ticketId: 't2', code: 'C-008', type: 'absent', queuedAt: 'ayer' },
      { code: 'C-009', type: 'absent', queuedAt: '2026-12-09T14:02:11.000Z' },
    ],
  })
  assert.equal(avisos.length, 1)
  assert.equal(avisos[0].office, 'CONS 01')
  assert.equal(avisos[0].patientName, 'JUAN PÉREZ')
  assert.equal(nombreDelCierre('attended'), 'atendido')
  assert.equal(nombreDelCierre('absent'), 'no se presentó')
})

test('pendingCloses: en ingles, sin codigo ni paciente, maximo 50 y sin cola se omite', () => {
  assert.equal(pendingClosesParaElBackend([]), undefined)
  const [uno] = pendingClosesParaElBackend([{ turnoId: 't1', tipo: 'ausente', encoladoEn: '2026-12-09T14:02:11.000Z' }])
  assert.deepEqual(uno, { ticketId: 't1', type: 'absent', queuedAt: '2026-12-09T14:02:11.000Z' })
  const muchos = Array.from({ length: 60 }, (_, i) => ({ turnoId: `t${i}`, tipo: 'atendido', encoladoEn: '2026-12-09T14:02:11.000Z' }))
  assert.equal(pendingClosesParaElBackend(muchos).length, MAXIMO_CIERRES_REPORTADOS)
})
