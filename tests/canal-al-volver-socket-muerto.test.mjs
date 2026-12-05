// Volver al frente con el canal "abierto" pero muerto.
//
// Con el equipo suspendido o la pestaña congelada, el socket SSE puede morir sin
// que el navegador se entere: al volver dice `OPEN`. Antes, en ese caso, solo
// se recargaban los datos y el canal muerto seguia puesto: las llegadas
// siguientes no entraban hasta que el vigia lo detectaba, mas de un minuto
// despues. Ahora, si el ultimo mensaje es mas viejo que un latido y su margen,
// el canal se rehace al volver. Si es reciente (el canal demostro estar vivo),
// solo se recarga: veinte televisores que vuelven del salvapantallas no se
// reconectan todos a la vez sin motivo.
import assert from 'node:assert/strict'
import test, { mock } from 'node:test'

const creados = []
class EventSourceDePrueba {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSED = 2
  constructor(url) {
    this.url = url
    this.readyState = EventSourceDePrueba.OPEN
    creados.push(this)
  }
  close() {
    this.readyState = EventSourceDePrueba.CLOSED
  }
}

function objetivoDeEventos(extra = {}) {
  const oyentes = new Map()
  return {
    ...extra,
    addEventListener: (tipo, fn) => oyentes.set(tipo, fn),
    removeEventListener: (tipo) => oyentes.delete(tipo),
    disparar: (tipo) => oyentes.get(tipo)?.(),
  }
}

globalThis.EventSource = EventSourceDePrueba
globalThis.window = objetivoDeEventos()
globalThis.document = objetivoDeEventos({ visibilityState: 'visible' })

mock.timers.enable({ apis: ['setTimeout', 'Date'] })
const { crearCanalEnVivo } = await import('@/lib/hooks')
const { MS_SILENCIO_AL_VOLVER, MS_SILENCIO_MAXIMO } = await import('@/lib/realtime/canal')

function canalAbierto() {
  creados.length = 0
  const cuenta = { conexiones: 0 }
  const canal = crearCanalEnVivo({
    alConectar: () => {
      cuenta.conexiones += 1
    },
    alPerderse: () => {},
    alCambiarLosDatos: () => {},
  })
  creados[0].onopen()
  return { canal, cuenta }
}

const volverAlFrente = () => globalThis.document.disparar('visibilitychange')

test('el umbral de volver es mas corto que el vigia: si no, no ganaria nada', () => {
  assert.ok(MS_SILENCIO_AL_VOLVER < MS_SILENCIO_MAXIMO)
})

test('volver con el socket OPEN pero mudo mas de un latido rehace el canal en el acto', () => {
  const { canal, cuenta } = canalAbierto()
  mock.timers.tick(MS_SILENCIO_AL_VOLVER + 1)
  volverAlFrente()
  assert.equal(creados.length, 2, 'canal nuevo sin esperar al vigia')
  assert.equal(creados[0].readyState, EventSourceDePrueba.CLOSED, 'el viejo se suelta')
  creados[1].onopen()
  assert.equal(cuenta.conexiones, 2, 'al abrir el nuevo, los datos se ponen al dia')
  canal.cerrar()
})

test('volver al poco rato, con el canal vivo, solo recarga: no reconecta', () => {
  const { canal, cuenta } = canalAbierto()
  mock.timers.tick(1000)
  volverAlFrente()
  assert.equal(creados.length, 1, 'sin canal nuevo')
  assert.equal(cuenta.conexiones, 2, 'pero los datos se ponen al dia')
  canal.cerrar()
})

test('cuenta el ultimo mensaje recibido, no la hora en que se abrio', () => {
  const { canal } = canalAbierto()
  mock.timers.tick(MS_SILENCIO_AL_VOLVER - 1000)
  creados[0].onmessage({ data: JSON.stringify({ tipo: 'latido' }), lastEventId: '' })
  mock.timers.tick(MS_SILENCIO_AL_VOLVER - 1000)
  volverAlFrente()
  assert.equal(creados.length, 1, 'el latido de hace poco demuestra que el canal vive')
  canal.cerrar()
})
