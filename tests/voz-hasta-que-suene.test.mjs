// CADA LLAMADO TIENE QUE SONAR. Antes la identidad se anotaba como "dicha"
// ANTES de hablar: si el audio del servidor tardaba mas del corte y el
// televisor no tenia voz en español, no sonaba nada y el llamado ya no se
// reintentaba nunca (el medico tenia que darle Repetir). Ahora:
//   - visto no es dicho: solo queda dicho cuando un motor confirma que sono;
//   - si no sono, se reintenta (servidor primero) mientras siga en pantalla;
//   - un llamado de hace segundos que nunca sono habla aunque llegue por la
//     foto de la reconexion o por el reenvio; lo viejo sigue callado;
//   - la cola tiene vigilante: un motor colgado no la traba.
import assert from 'node:assert/strict'
import test from 'node:test'

const { LlamadosAnunciados, decidirElLlamado, MS_RECIENTE_PARA_HABLAR } = await import('@/lib/turnos/llamados-anunciados')
const { dejarDicho, motoresDelIntento, MAX_INTENTOS_DE_VOZ, msTopeDeLaLocucion } = await import('@/lib/turnos/reintento-de-voz')
const { ColaDeVoz } = await import('@/lib/turnos/cola-de-voz')
const { llamadosRecientesSinAnunciar, origenDelLlamadoDeLaFoto } = await import('@/lib/turnos/mezcla-pantalla')
const { identidadDelLlamado } = await import('@/lib/turnos/voz-del-llamado')
const { claveDeCasilla } = await import('@/lib/turnos/casillas')

const AHORA = Date.parse('2026-11-09T15:00:00.000Z')
const vaciar = () => new Promise((r) => setImmediate(r))

function relojFalso() {
  let ahora = 0
  let tareas = []
  const programar = (accion, ms) => {
    const tarea = { en: ahora + ms, accion }
    tareas.push(tarea)
    return () => {
      tareas = tareas.filter((t) => t !== tarea)
    }
  }
  async function avanzar(ms) {
    const hasta = ahora + ms
    for (;;) {
      await vaciar()
      const siguiente = tareas.filter((t) => t.en <= hasta).sort((a, b) => a.en - b.en)[0]
      if (!siguiente) break
      tareas = tareas.filter((t) => t !== siguiente)
      ahora = siguiente.en
      siguiente.accion()
    }
    ahora = hasta
    await vaciar()
  }
  return { programar, avanzar, ahora: () => ahora }
}

function anunciadosNuevos() {
  let guardado = null
  return new LlamadosAnunciados({ leer: () => guardado, escribir: (v) => (guardado = v) }, () => '2026-11-09')
}

const casilla = (msAntes, extra = {}) => ({
  moduloId: 'm1',
  moduloNombre: 'CONS 01',
  moduloNumero: 1,
  servicioId: 's',
  servicioNombre: 'CONSULTA EXTERNA',
  puesto: 'm1~p1',
  turnoId: 'C-001',
  vecesLlamado: 1,
  horaLlamado: new Date(AHORA - msAntes).toISOString(),
  ...extra,
})

const decidir = (anunciados, origen, c) => decidirElLlamado({ origen, casilla: c, anunciados, hablaEstaPantalla: true, vozActiva: true, ahoraMs: AHORA })

test('la cadena falla en todos los intentos: el llamado NO queda dicho y se reintento', async () => {
  const reloj = relojFalso()
  const anunciados = anunciadosNuevos()
  const decision = decidir(anunciados, 'en-vivo', casilla(500))
  assert.equal(decision.tipo, 'hablar')
  let intentos = 0
  const resultado = dejarDicho({
    identidad: decision.identidad,
    anunciados,
    intentar: async () => (intentos++, null),
    sigueVigente: () => true,
    programar: reloj.programar,
  })
  await reloj.avanzar(30_000)
  assert.equal(await resultado, null)
  assert.equal(intentos, MAX_INTENTOS_DE_VOZ)
  assert.equal(anunciados.yaSeDijo(decision.identidad), false, 'visto no es dicho')
  assert.equal(decidir(anunciados, 'en-vivo', casilla(500)).tipo, 'hablar', 'otro aviso del mismo llamado puede volver a intentarlo')
})

test('el reintento que suena deja el llamado dicho UNA vez', async () => {
  const reloj = relojFalso()
  const anunciados = anunciadosNuevos()
  const decision = decidir(anunciados, 'en-vivo', casilla(500))
  const motores = []
  const resultado = dejarDicho({
    identidad: decision.identidad,
    anunciados,
    intentar: async (intento) => (motores.push(intento), intento === 0 ? null : 'servidor'),
    sigueVigente: () => true,
    programar: reloj.programar,
  })
  assert.equal(decidir(anunciados, 'en-vivo', casilla(500)).tipo, 'campana', 'mientras se intenta, el mismo llamado no se encola otra vez')
  await reloj.avanzar(30_000)
  assert.equal(await resultado, 'servidor')
  assert.deepEqual(motores, [0, 1])
  assert.equal(anunciados.yaSeDijo(decision.identidad), true)
  for (const origen of ['en-vivo', 'reenvio', 'foto']) assert.equal(decidir(anunciados, origen, casilla(500)).tipo, 'campana')
})

test('no se reintenta si el llamado ya no esta en pantalla', async () => {
  const reloj = relojFalso()
  const anunciados = anunciadosNuevos()
  let intentos = 0
  let vigente = true
  const resultado = dejarDicho({
    identidad: 'x',
    anunciados,
    intentar: async () => {
      intentos++
      vigente = false
      return null
    },
    sigueVigente: () => vigente,
    programar: reloj.programar,
  })
  await reloj.avanzar(30_000)
  assert.equal(await resultado, null)
  assert.equal(intentos, 1)
})

test('los intentos previos priorizan la voz; la campana de respaldo solo en el ultimo', () => {
  const estado = { campanaYaSono: false, sonidoDeAviso: true }
  assert.equal(motoresDelIntento(0, estado)[0], 'servidor')
  assert.ok(!motoresDelIntento(0, estado).includes('campana'))
  assert.ok(motoresDelIntento(MAX_INTENTOS_DE_VOZ - 1, estado).includes('campana'))
  assert.ok(!motoresDelIntento(MAX_INTENTOS_DE_VOZ - 1, { campanaYaSono: false, sonidoDeAviso: false }).includes('campana'))
})

test('un llamado de hace segundos que nunca sono habla aunque llegue por la foto de la reconexion', () => {
  const anunciados = anunciadosNuevos()
  const reciente = casilla(4000)
  const origen = origenDelLlamadoDeLaFoto(reciente, { ahoraMs: AHORA, canalAlDia: false, motivo: 'reconexion' })
  assert.equal(decidir(anunciados, origen, reciente).tipo, 'hablar')
})

test('el reenvio reciente nunca dicho habla; el reenvio viejo calla', () => {
  assert.equal(decidir(anunciadosNuevos(), 'reenvio', casilla(3000)).tipo, 'hablar')
  assert.equal(decidir(anunciadosNuevos(), 'reenvio', casilla(MS_RECIENTE_PARA_HABLAR + 1000)).tipo, 'campana')
})

test('un llamado viejo por la reconexion queda callado, y no habla despues', () => {
  const anunciados = anunciadosNuevos()
  const viejo = casilla(60_000)
  const origen = origenDelLlamadoDeLaFoto(viejo, { ahoraMs: AHORA, canalAlDia: false, motivo: 'reconexion' })
  assert.equal(decidir(anunciados, origen, viejo).tipo, 'campana')
  assert.equal(decidir(anunciados, 'reenvio', viejo).tipo, 'campana')
})

test('la foto del arranque entrega a la voz los llamados recientes que no anuncio la mezcla', () => {
  const reciente = casilla(2000)
  const viejo = casilla(60_000, { moduloId: 'm2', puesto: 'm2~p1', turnoId: 'C-002' })
  const yaAnunciado = casilla(1000, { moduloId: 'm3', puesto: 'm3~p1', turnoId: 'C-003' })
  const libre = { ...casilla(0, { moduloId: 'm4', puesto: undefined }), turnoId: null, horaLlamado: null }
  const recientes = llamadosRecientesSinAnunciar([reciente, viejo, yaAnunciado, libre], [claveDeCasilla(yaAnunciado)], AHORA)
  assert.deepEqual(recientes.map((c) => c.turnoId), ['C-001'])
})

test('el llamado que nunca sono al recargar habla si es reciente; el que sono, no', () => {
  let guardado = null
  const almacen = { leer: () => guardado, escribir: (v) => (guardado = v) }
  const antes = new LlamadosAnunciados(almacen, () => '2026-11-09')
  const sonado = casilla(1000)
  antes.confirmarDicho(identidadDelLlamado(sonado))
  const despues = new LlamadosAnunciados(almacen, () => '2026-11-09')
  assert.equal(decidir(despues, 'foto', sonado).tipo, 'campana')
  assert.equal(decidir(despues, 'foto', casilla(1000, { vecesLlamado: 2 })).tipo, 'hablar')
})

test('cola con un motor colgado: el vigilante la libera y sigue con la siguiente', async () => {
  const reloj = relojFalso()
  const dichas = []
  const senales = []
  let detenciones = 0
  const cola = new ColaDeVoz({
    reproducir: (l, senal) => {
      dichas.push(l.identidad)
      senales.push(senal)
      return l.identidad === 'colgada' ? new Promise(() => {}) : new Promise((r) => reloj.programar(r, 100))
    },
    detener: () => detenciones++,
    sigueEnPantalla: () => true,
    msTope: () => 1000,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  cola.encolar({ identidad: 'colgada', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'siguiente', llegoEn: 0, campanaAntes: false })
  await reloj.avanzar(999)
  assert.deepEqual(dichas, ['colgada'])
  await reloj.avanzar(1)
  assert.deepEqual(dichas, ['colgada', 'siguiente'])
  assert.equal(senales[0].aborted, true, 'la colgada se da por no sonada: sus reintentos se cortan')
  assert.equal(detenciones, 1)
  await reloj.avanzar(200)
  assert.equal(cola.hablando, false)
})

test('el tope de la locucion cubre todos los intentos', () => {
  assert.ok(msTopeDeLaLocucion(10_000) > MAX_INTENTOS_DE_VOZ * 10_000)
})
