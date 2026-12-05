// La cadena de motores del televisor: servidor (Piper), voz de Android, voz
// del navegador y, si nada habla, la campana. Nunca dos voces: lo que llega
// tarde de un intento abandonado no suena.
import assert from 'node:assert/strict'
import test from 'node:test'

const { hablarConLaCadena, motoresEnOrden, MS_CORTE_SERVIDOR } = await import('@/lib/turnos/cadena-de-voz')

const vaciar = () => new Promise((r) => setImmediate(r))

function relojFalso() {
  let tareas = []
  const programar = (accion, ms) => {
    const tarea = { ms, accion }
    tareas.push(tarea)
    return () => {
      tareas = tareas.filter((t) => t !== tarea)
    }
  }
  const disparar = (ms) => {
    for (const t of tareas.filter((x) => x.ms <= ms)) {
      tareas = tareas.filter((x) => x !== t)
      t.accion()
    }
  }
  return { programar, disparar }
}

function motor(nombre, { preparar, corteMs } = {}) {
  const sonados = []
  return {
    sonados,
    motor: {
      nombre,
      corteMs,
      preparar:
        preparar ??
        (async () => async () => {
          sonados.push(nombre)
        }),
    },
  }
}

const nada = async () => null

test('el servidor habla cuando responde a tiempo', async () => {
  const servidor = motor('servidor', { corteMs: MS_CORTE_SERVIDOR })
  const android = motor('android')
  const usado = await hablarConLaCadena([servidor.motor, android.motor], {}, relojFalso().programar)
  assert.equal(usado, 'servidor')
  assert.deepEqual(servidor.sonados, ['servidor'])
  assert.deepEqual(android.sonados, [])
})

test('servidor lento: se corta, pasa al siguiente y su audio tardio no suena', async () => {
  const reloj = relojFalso()
  let entregarTarde = () => {}
  const sonadosDelServidor = []
  const servidor = motor('servidor', {
    corteMs: MS_CORTE_SERVIDOR,
    preparar: () =>
      new Promise((r) => {
        entregarTarde = () =>
          r(async () => {
            sonadosDelServidor.push('servidor')
          })
      }),
  })
  const android = motor('android')
  const enCurso = hablarConLaCadena([servidor.motor, android.motor], {}, reloj.programar)
  await vaciar()
  reloj.disparar(MS_CORTE_SERVIDOR)
  assert.equal(await enCurso, 'android')
  entregarTarde()
  await vaciar()
  assert.deepEqual(sonadosDelServidor, [])
  assert.deepEqual(android.sonados, ['android'])
})

test('el corte avisa al motor por su senal, para que cancele la descarga', async () => {
  const reloj = relojFalso()
  let senalVista
  const servidor = motor('servidor', {
    corteMs: MS_CORTE_SERVIDOR,
    preparar: (_p, senal) => {
      senalVista = senal
      return new Promise(() => {})
    },
  })
  const enCurso = hablarConLaCadena([servidor.motor, motor('android').motor], {}, reloj.programar)
  await vaciar()
  reloj.disparar(MS_CORTE_SERVIDOR)
  await enCurso
  assert.equal(senalVista.aborted, true)
})

test('servidor 503 (no prepara audio): pasa al siguiente sin esperar el corte', async () => {
  const servidor = motor('servidor', { corteMs: MS_CORTE_SERVIDOR, preparar: nada })
  const android = motor('android')
  assert.equal(await hablarConLaCadena([servidor.motor, android.motor], {}, relojFalso().programar), 'android')
})

test('sin TurnosTTS cae a la voz del navegador', async () => {
  const navegador = motor('navegador')
  const usado = await hablarConLaCadena(
    [motor('servidor', { preparar: nada }).motor, motor('android', { preparar: nada }).motor, navegador.motor],
    {},
    relojFalso().programar,
  )
  assert.equal(usado, 'navegador')
  assert.deepEqual(navegador.sonados, ['navegador'])
})

test('sin voces en ningun lado suena la campana', async () => {
  const campana = motor('campana')
  const sinVozEs = async () => {
    throw new Error('sin voz es')
  }
  const usado = await hablarConLaCadena(
    [motor('servidor', { preparar: nada }).motor, motor('android', { preparar: nada }).motor, motor('navegador', { preparar: sinVozEs }).motor, campana.motor],
    {},
    relojFalso().programar,
  )
  assert.equal(usado, 'campana')
  assert.deepEqual(campana.sonados, ['campana'])
})

test('una reproduccion que falla al empezar pasa al siguiente', async () => {
  const servidor = motor('servidor', {
    preparar: async () => async () => {
      throw new Error('autoplay')
    },
  })
  const android = motor('android')
  assert.equal(await hablarConLaCadena([servidor.motor, android.motor], {}, relojFalso().programar), 'android')
})

test('sin ningun motor que hable devuelve null', async () => {
  assert.equal(await hablarConLaCadena([motor('servidor', { preparar: nada }).motor], {}, relojFalso().programar), null)
})

test('el orden: servidor, android, navegador, y la campana solo con aviso encendido y si no sono antes', () => {
  assert.deepEqual(motoresEnOrden({ campanaYaSono: false, sonidoDeAviso: true }), ['servidor', 'android', 'navegador', 'campana'])
  assert.deepEqual(motoresEnOrden({ campanaYaSono: true, sonidoDeAviso: true }), ['servidor', 'android', 'navegador'])
  assert.deepEqual(motoresEnOrden({ campanaYaSono: false, sonidoDeAviso: false }), ['servidor', 'android', 'navegador'])
})

test('el corte del servidor da margen a Piper (modelo high, varios consultorios) sin pasar de su plazo de 10 s', () => {
  assert.ok(MS_CORTE_SERVIDOR >= 8000 && MS_CORTE_SERVIDOR < 10_000)
})

test('si el audio ya empezo a sonar y falla despues, cuenta como dicho: el respaldo no lo repite', async () => {
  const servidor = motor('servidor', {
    preparar: async () => async (avisarQueSono) => {
      avisarQueSono()
      throw new Error('se corto a la mitad')
    },
  })
  const android = motor('android')
  assert.equal(await hablarConLaCadena([servidor.motor, android.motor], {}, relojFalso().programar), 'servidor')
  assert.deepEqual(android.sonados, [])
})

test('la duracion estimada de una locucion crece con el texto y baja con la velocidad', async () => {
  const { msEstimadosDeLocucion } = await import('@/lib/turnos/cadena-de-voz')
  const corta = msEstimadosDeLocucion('Turno C 1.', 1)
  const larga = msEstimadosDeLocucion('Paciente Maria Fernanda Lopez Diaz, consultorio número 3.', 1)
  assert.ok(larga > corta)
  assert.ok(msEstimadosDeLocucion('Paciente Maria Lopez.', 1.5) < msEstimadosDeLocucion('Paciente Maria Lopez.', 1))
})
