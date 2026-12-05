// UNA SOLA PANTALLA HABLA POR NAVEGADOR. La Simulacion incrusta la pantalla y
// ademas puede abrirla aparte: si las dos hablan, el llamado se oye dos veces.
import assert from 'node:assert/strict'
import test from 'node:test'

const { elegirPortavoz, portavozSegunElSonido, MS_SIN_PORTAVOZ, MS_LATIDO } = await import('@/lib/turnos/portavoz')

const vaciar = () => new Promise((r) => setImmediate(r))

function relojFalso() {
  let ahora = 0
  let tareas = []
  const programar = (accion, ms) => {
    const tarea = { vence: ahora + ms, accion }
    tareas.push(tarea)
    return () => {
      tareas = tareas.filter((t) => t !== tarea)
    }
  }
  const avanzar = (ms) => {
    const hasta = ahora + ms
    for (;;) {
      const proxima = tareas.filter((t) => t.vence <= hasta).sort((a, b) => a.vence - b.vence)[0]
      if (!proxima) break
      tareas = tareas.filter((t) => t !== proxima)
      ahora = proxima.vence
      proxima.accion()
    }
    ahora = hasta
  }
  return { programar, avanzar, ahora: () => ahora }
}

/** Como `navigator.locks`: uno a la vez, el resto espera en fila; `steal` se lo quita al que lo tiene. */
function cerrojosFalsos() {
  const fila = []
  let actual = null
  const conceder = (pedido) => {
    actual = pedido
    void pedido.retener().then(() => {
      if (actual !== pedido) return
      actual = null
      pedido.terminar()
      atender()
    })
  }
  const atender = () => {
    if (actual || fila.length === 0) return
    conceder(fila.shift())
  }
  const robar = (pedido) => {
    const robado = actual
    actual = null
    robado?.rechazar(new Error('AbortError'))
    conceder(pedido)
  }
  return {
    request(_nombre, { signal, steal }, retener) {
      return new Promise((terminar, rechazar) => {
        const pedido = { retener, terminar, rechazar }
        if (steal) return queueMicrotask(() => robar(pedido))
        fila.push(pedido)
        signal.addEventListener('abort', () => {
          const posicion = fila.indexOf(pedido)
          if (posicion < 0) return
          fila.splice(posicion, 1)
          rechazar(new Error('AbortError'))
        })
        queueMicrotask(atender)
      })
    },
  }
}

/** Como `BroadcastChannel`: lo publicado llega a las otras pestañas, no a la misma. */
function busFalso() {
  const oyentes = new Set()
  return () => {
    let propio = () => {}
    return {
      publicar: (aviso) => {
        for (const oyente of oyentes) if (oyente !== propio) oyente(aviso)
      },
      alRecibir: (oyente) => {
        propio = oyente
        oyentes.add(oyente)
      },
      cerrar: () => oyentes.delete(propio),
    }
  }
}

test('sin cerrojos ni canal (navegador viejo) la pantalla habla, como siempre', () => {
  const reloj = relojFalso()
  assert.equal(elegirPortavoz({ id: 'a', ahora: reloj.ahora, programar: reloj.programar }).esQuienHabla(), true)
})

test('con cerrojos: entre dos principales habla la ultima abierta; al cerrarla vuelve a la anterior', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const primera = elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar })
  await vaciar()
  const segunda = elegirPortavoz({ id: 'b', cerrojos, ahora: reloj.ahora, programar: reloj.programar })
  await vaciar()
  assert.equal(primera.esQuienHabla(), false)
  assert.equal(segunda.esQuienHabla(), true)
  segunda.soltar()
  await vaciar()
  assert.equal(segunda.esQuienHabla(), false)
  assert.equal(primera.esQuienHabla(), true)
})

test('con cerrojos: dos incrustadas, habla la primera; la segunda espera su turno', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const primera = elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  const segunda = elegirPortavoz({ id: 'b', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  await vaciar()
  assert.equal(primera.esQuienHabla(), true)
  assert.equal(segunda.esQuienHabla(), false)
  primera.soltar()
  await vaciar()
  assert.equal(segunda.esQuienHabla(), true)
})

test('con cerrojos: la que se cierra esperando no se queda con la voz', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const primera = elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  const segunda = elegirPortavoz({ id: 'b', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  await vaciar()
  segunda.soltar()
  primera.soltar()
  await vaciar()
  assert.equal(segunda.esQuienHabla(), false)
})

test('con canal de difusion: tras el arranque habla una sola', () => {
  const reloj = relojFalso()
  const canal = busFalso()
  const pantallas = ['b', 'a', 'c'].map((id) => elegirPortavoz({ id, canal: canal(), ahora: reloj.ahora, programar: reloj.programar }))
  reloj.avanzar(MS_SIN_PORTAVOZ + MS_LATIDO * 3)
  assert.equal(pantallas.filter((p) => p.esQuienHabla()).length, 1)
})

test('con canal de difusion: si la que habla se cierra, otra toma la voz', () => {
  const reloj = relojFalso()
  const canal = busFalso()
  const primera = elegirPortavoz({ id: 'a', canal: canal(), ahora: reloj.ahora, programar: reloj.programar })
  reloj.avanzar(MS_SIN_PORTAVOZ + MS_LATIDO)
  const segunda = elegirPortavoz({ id: 'b', canal: canal(), ahora: reloj.ahora, programar: reloj.programar })
  reloj.avanzar(MS_SIN_PORTAVOZ * 2)
  assert.equal(primera.esQuienHabla(), true)
  assert.equal(segunda.esQuienHabla(), false)
  primera.soltar()
  reloj.avanzar(MS_LATIDO * 2)
  assert.equal(segunda.esQuienHabla(), true)
})

test('con canal de difusion: si la que habla se cuelga sin despedirse, otra toma la voz', () => {
  const reloj = relojFalso()
  const canal = busFalso()
  const canalDeLaPrimera = canal()
  const primera = elegirPortavoz({ id: 'a', canal: canalDeLaPrimera, ahora: reloj.ahora, programar: reloj.programar })
  reloj.avanzar(MS_SIN_PORTAVOZ + MS_LATIDO)
  const segunda = elegirPortavoz({ id: 'b', canal: canal(), ahora: reloj.ahora, programar: reloj.programar })
  reloj.avanzar(MS_SIN_PORTAVOZ)
  canalDeLaPrimera.cerrar()
  canalDeLaPrimera.publicar = () => {}
  reloj.avanzar(MS_SIN_PORTAVOZ + MS_LATIDO * 2)
  assert.equal(segunda.esQuienHabla(), true)
})

test('con cerrojos: la pantalla abierta aparte le quita la voz a la incrustada, y al cerrarse se la devuelve', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const incrustada = elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  await vaciar()
  assert.equal(incrustada.esQuienHabla(), true)
  const aparte = elegirPortavoz({ id: 'b', cerrojos, ahora: reloj.ahora, programar: reloj.programar })
  await vaciar()
  assert.equal(aparte.esQuienHabla(), true)
  assert.equal(incrustada.esQuienHabla(), false)
  aparte.soltar()
  await vaciar()
  assert.equal(incrustada.esQuienHabla(), true)
})

test('con cerrojos: una incrustada nueva no le quita la voz a la que ya habla', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const principal = elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar })
  await vaciar()
  const incrustada = elegirPortavoz({ id: 'b', cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  await vaciar()
  assert.equal(principal.esQuienHabla(), true)
  assert.equal(incrustada.esQuienHabla(), false)
})

test('con canal de difusion: la principal gana a la incrustada aunque llegue despues', () => {
  const reloj = relojFalso()
  const canal = busFalso()
  const incrustada = elegirPortavoz({ id: 'a', canal: canal(), ahora: reloj.ahora, programar: reloj.programar, esIncrustada: true })
  reloj.avanzar(MS_SIN_PORTAVOZ + MS_LATIDO)
  const principal = elegirPortavoz({ id: 'z', canal: canal(), ahora: reloj.ahora, programar: reloj.programar })
  reloj.avanzar(MS_SIN_PORTAVOZ * 3)
  assert.equal(principal.esQuienHabla(), true)
  assert.equal(incrustada.esQuienHabla(), false)
})

// Una pantalla que no puede sonar (audio bloqueado sin gesto, en mudo o con el
// audio del hospital apagado) no pide la voz: si la tomara, la sala quedaria muda.
test('la principal sin audio no le quita la voz a la incrustada; al poder sonar si, y al callar la devuelve', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  const crear = (id, esIncrustada) => () => elegirPortavoz({ id, cerrojos, ahora: reloj.ahora, programar: reloj.programar, esIncrustada })
  const incrustada = portavozSegunElSonido(crear('a', true))
  incrustada.permitir(true)
  await vaciar()
  const principal = portavozSegunElSonido(crear('b', false))
  principal.permitir(false)
  await vaciar()
  assert.equal(incrustada.esQuienHabla(), true)
  assert.equal(principal.esQuienHabla(), false)
  principal.permitir(true)
  await vaciar()
  assert.equal(principal.esQuienHabla(), true)
  assert.equal(incrustada.esQuienHabla(), false)
  principal.permitir(false)
  await vaciar()
  assert.equal(incrustada.esQuienHabla(), true)
})

test('pedir permiso dos veces no abre dos pedidos de voz', async () => {
  const reloj = relojFalso()
  const cerrojos = cerrojosFalsos()
  let creados = 0
  const pantalla = portavozSegunElSonido(() => {
    creados++
    return elegirPortavoz({ id: 'a', cerrojos, ahora: reloj.ahora, programar: reloj.programar })
  })
  pantalla.permitir(true)
  pantalla.permitir(true)
  await vaciar()
  assert.equal(creados, 1)
  pantalla.soltar()
  assert.equal(pantalla.esQuienHabla(), false)
})
