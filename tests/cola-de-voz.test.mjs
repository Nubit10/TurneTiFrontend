// La cola de la voz del televisor: UNA locucion a la vez, en orden (FIFO), sin
// perder llamados. Solo se descarta lo que espero mas del corte (45 s) Y cuya
// casilla ya no muestra ese llamado.
import assert from 'node:assert/strict'
import test from 'node:test'

const { ColaDeVoz, MS_ESPERA_MAXIMA_VOZ } = await import('@/lib/turnos/cola-de-voz')
const { MS_CAMPANA } = await import('@/lib/turnos/anuncio')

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

function armar({ enPantalla = () => true } = {}) {
  const reloj = relojFalso()
  const dichas = []
  const terminar = []
  let detenidas = 0
  const cola = new ColaDeVoz({
    reproducir: (l) => {
      dichas.push(l.identidad)
      return new Promise((r) => terminar.push(r))
    },
    detener: () => {
      detenidas++
    },
    sigueEnPantalla: enPantalla,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  const terminarActual = async () => {
    terminar.shift()?.()
    await vaciar()
  }
  const locucion = (identidad, extra = {}) => ({ identidad, llegoEn: reloj.ahora(), campanaAntes: false, ...extra })
  return { cola, reloj, dichas, terminarActual, locucion, detenidas: () => detenidas }
}

test('reproduce en orden y de a una', async () => {
  const { cola, dichas, terminarActual, locucion } = armar()
  cola.encolar(locucion('a'))
  cola.encolar(locucion('b'))
  await vaciar()
  assert.deepEqual(dichas, ['a'])
  assert.equal(cola.hablando, true)
  await terminarActual()
  assert.deepEqual(dichas, ['a', 'b'])
  await terminarActual()
  assert.equal(cola.hablando, false)
})

test('descarta lo que espero mas del corte y ya no esta en pantalla', async () => {
  const { cola, reloj, dichas, terminarActual, locucion } = armar({ enPantalla: (l) => l.identidad !== 'vieja' })
  cola.encolar(locucion('a'))
  cola.encolar(locucion('vieja'))
  await reloj.avanzar(MS_ESPERA_MAXIMA_VOZ + 1)
  cola.encolar(locucion('nueva'))
  await terminarActual()
  assert.deepEqual(dichas, ['a', 'nueva'])
})

test('lo que cambio en pantalla pero llego hace poco se dice igual, en orden', async () => {
  const { cola, dichas, terminarActual, locucion } = armar({ enPantalla: (l) => l.identidad !== 'cambiada' })
  cola.encolar(locucion('a'))
  cola.encolar(locucion('cambiada'))
  cola.encolar(locucion('c'))
  await terminarActual()
  await terminarActual()
  assert.deepEqual(dichas, ['a', 'cambiada', 'c'])
})

test('con campana antes, la voz espera a que termine la campana', async () => {
  const { cola, reloj, dichas, locucion } = armar()
  cola.encolar(locucion('a', { campanaAntes: true }))
  await vaciar()
  assert.deepEqual(dichas, [])
  await reloj.avanzar(MS_CAMPANA - 1)
  assert.deepEqual(dichas, [])
  await reloj.avanzar(1)
  assert.deepEqual(dichas, ['a'])
})

test('si la casilla cambia mientras suena la campana, la voz sale igual: no se pierde', async () => {
  let enPantalla = true
  const { cola, reloj, dichas, locucion } = armar({ enPantalla: () => enPantalla })
  cola.encolar(locucion('a', { campanaAntes: true }))
  enPantalla = false
  await reloj.avanzar(MS_CAMPANA)
  assert.deepEqual(dichas, ['a'])
})

test('reiniciar vacia la cola, detiene lo que suena y no deja seguir', async () => {
  const { cola, dichas, terminarActual, locucion, detenidas } = armar()
  cola.encolar(locucion('a'))
  cola.encolar(locucion('b'))
  await vaciar()
  cola.reiniciar()
  assert.equal(detenidas(), 1)
  await terminarActual()
  assert.deepEqual(dichas, ['a'])
  assert.equal(cola.hablando, false)
})

test('un fallo al reproducir no traba la cola', async () => {
  const reloj = relojFalso()
  const dichas = []
  const cola = new ColaDeVoz({
    reproducir: async (l) => {
      dichas.push(l.identidad)
      throw new Error('sin audio')
    },
    detener: () => {},
    sigueEnPantalla: () => true,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  cola.encolar({ identidad: 'a', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'b', llegoEn: 0, campanaAntes: false })
  await vaciar()
  await vaciar()
  assert.deepEqual(dichas, ['a', 'b'])
})
