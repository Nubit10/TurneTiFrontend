// SPEC-60: el televisor sin la app de Android. Se instala la cartelera (y no el
// panel), la pantalla no se apaga sola y el cursor no se queda encima.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { mock } from 'node:test'

const { mantenerLaPantallaEncendida } = await import('@/lib/pantallas/pantalla-encendida')
const { MS_CURSOR_EN_REPOSO, vigilarElCursor } = await import('@/lib/pantallas/cursor-en-reposo')
const { default: manifiestoDelPanel } = await import('@/app/manifest')

function conEventos(extra = {}) {
  const oyentes = new Map()
  return {
    ...extra,
    oyentes,
    addEventListener: (tipo, fn) => oyentes.set(tipo, fn),
    removeEventListener: (tipo, fn) => oyentes.get(tipo) === fn && oyentes.delete(tipo),
    disparar: (tipo, evento) => oyentes.get(tipo)?.(evento),
  }
}

/** Deja correr las promesas pendientes. */
const respirar = () => new Promise((resolver) => setImmediate(resolver))

// --- El manifiesto ---------------------------------------------------------------

const publico = (ruta) => new URL(`../public${ruta}`, import.meta.url)
const manifiesto = JSON.parse(readFileSync(publico('/televisor.webmanifest'), 'utf8'))

test('lo que se instala desde /tv abre la cartelera a pantalla completa', () => {
  assert.equal(manifiesto.start_url, '/tv')
  assert.equal(manifiesto.scope, '/tv')
  assert.equal(manifiesto.display, 'fullscreen')
  assert.equal(manifiesto.name, 'Turnetix TV')
})

test('es otra app: no reemplaza al panel, que sigue abriendo en su entrada', () => {
  const panel = manifiestoDelPanel()
  assert.equal(panel.start_url, '/auth/redirect')
  assert.notEqual(manifiesto.id, panel.id ?? panel.start_url)
})

test('el icono existe, mide lo que dice y alcanza para que Chrome deje instalar', () => {
  assert.ok(manifiesto.icons.length > 0)
  for (const icono of manifiesto.icons) {
    const png = readFileSync(publico(icono.src))
    const lados = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
    assert.equal(icono.sizes, lados)
    assert.ok(png.readUInt32BE(16) >= 144, 'Chrome pide un icono de 144 px o mas')
  }
})

test('la pagina del televisor usa su manifiesto y no el del panel', () => {
  const pagina = readFileSync(new URL('../app/tv/page.tsx', import.meta.url), 'utf8')
  assert.match(pagina, /manifest: '\/televisor\.webmanifest'/)
})

// --- La pantalla encendida -----------------------------------------------------------

function retenedor() {
  const pedidas = []
  return {
    pedidas,
    request: async (tipo) => {
      const retenida = { tipo, suelta: false, release: async () => void (retenida.suelta = true) }
      pedidas.push(retenida)
      return retenida
    },
  }
}

test('pide que la pantalla no se apague al abrir y cada vez que vuelve a la vista', async () => {
  const documento = conEventos({ visibilityState: 'visible' })
  const wakeLock = retenedor()
  const dejar = mantenerLaPantallaEncendida(documento, wakeLock)
  await respirar()
  assert.deepEqual(wakeLock.pedidas.map((p) => p.tipo), ['screen'])

  documento.visibilityState = 'hidden'
  documento.disparar('visibilitychange')
  await respirar()
  assert.equal(wakeLock.pedidas.length, 1, 'oculta no se pide')

  documento.visibilityState = 'visible'
  documento.disparar('visibilitychange')
  await respirar()
  assert.equal(wakeLock.pedidas.length, 2)
  assert.deepEqual(wakeLock.pedidas.map((p) => p.suelta), [true, false], 'nunca quedan dos a la vez')

  dejar()
  await respirar()
  assert.equal(wakeLock.pedidas[1].suelta, true)
  assert.equal(documento.oyentes.size, 0)
})

test('si la pagina se cierra mientras se pedia, lo que llega tarde se suelta', async () => {
  const wakeLock = retenedor()
  mantenerLaPantallaEncendida(conEventos({ visibilityState: 'visible' }), wakeLock)()
  await respirar()
  assert.equal(wakeLock.pedidas[0].suelta, true)
})

test('sin soporte o sin permiso, la cartelera sigue como si nada', async () => {
  const sinSoporte = conEventos({ visibilityState: 'visible' })
  mantenerLaPantallaEncendida(sinSoporte, undefined)()
  assert.equal(sinSoporte.oyentes.size, 0)

  const documento = conEventos({ visibilityState: 'visible' })
  let intentos = 0
  const negado = {
    request: async () => {
      intentos += 1
      throw new DOMException('denegado', 'NotAllowedError')
    },
  }
  const dejar = mantenerLaPantallaEncendida(documento, negado)
  await respirar()
  documento.disparar('visibilitychange')
  await respirar()
  assert.equal(intentos, 2, 'lo vuelve a intentar al volver a la vista')
  dejar()
})

// --- El cursor -------------------------------------------------------------------------

test('el cursor se oculta a los 3 s sin moverlo y vuelve al moverlo', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const ventana = conEventos()
    const cambios = []
    const dejar = vigilarElCursor(ventana, (oculto) => cambios.push(oculto))
    assert.equal(MS_CURSOR_EN_REPOSO, 3000)

    mock.timers.tick(2999)
    assert.deepEqual(cambios, [])
    ventana.disparar('mousemove', { screenX: 10, screenY: 10 })
    mock.timers.tick(2999)
    assert.deepEqual(cambios, [], 'moverlo vuelve a contar desde cero')
    mock.timers.tick(1)
    assert.deepEqual(cambios, [true])

    ventana.disparar('mousemove', { screenX: 11, screenY: 10 })
    assert.deepEqual(cambios, [true, false])
    mock.timers.tick(3000)
    assert.deepEqual(cambios, [true, false, true])

    dejar()
    assert.equal(ventana.oyentes.size, 0)
  } finally {
    mock.timers.reset()
  }
})

test('un llamado nuevo debajo del cursor quieto no lo vuelve a mostrar', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const ventana = conEventos()
    const cambios = []
    const dejar = vigilarElCursor(ventana, (oculto) => cambios.push(oculto))
    ventana.disparar('mousemove', { screenX: 500, screenY: 300 })
    mock.timers.tick(3000)
    ventana.disparar('mousemove', { screenX: 500, screenY: 300 })
    assert.deepEqual(cambios, [true])
    dejar()
  } finally {
    mock.timers.reset()
  }
})

test('al salir de la cartelera ya no se oculta nada', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const cambios = []
    vigilarElCursor(conEventos(), (oculto) => cambios.push(oculto))()
    mock.timers.tick(10_000)
    assert.deepEqual(cambios, [])
  } finally {
    mock.timers.reset()
  }
})
