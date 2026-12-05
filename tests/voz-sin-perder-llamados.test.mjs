// VOZ SIN PERDER LLAMADOS: todos se dicen, en orden de llegada (FIFO).
//
// Escenario de la Simulacion medido por QA: 10 consultorios llaman en oleadas
// de 2 con 8 s de pausa. Cada locucion dura 4 s y el audio del servidor tarda
// 1.5 s en prepararse; si se pidio por adelantado mientras sonaba la anterior,
// ya esta listo. Con el corte de 10 s se perdia el 40 %.
import assert from 'node:assert/strict'
import test from 'node:test'

const { ColaDeVoz, MS_ESPERA_MAXIMA_VOZ } = await import('@/lib/turnos/cola-de-voz')

const vaciar = () => new Promise((r) => setImmediate(r))
const MS_LOCUCION = 4000
const MS_PREPARAR = 1500
const CONSULTORIOS = 10
const OLEADA = 2
const MS_PAUSA = 8000
const VUELTAS = 3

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

function armarSala() {
  const reloj = relojFalso()
  const pantalla = new Map()
  const precargadas = new Map()
  const dichas = []
  let descartadas = 0
  const msHastaListo = (identidad) => {
    const desde = precargadas.get(identidad)
    return desde === undefined ? MS_PREPARAR : Math.max(0, desde + MS_PREPARAR - reloj.ahora())
  }
  const cola = new ColaDeVoz({
    reproducir: (l) => {
      dichas.push(l.identidad)
      return new Promise((r) => reloj.programar(r, msHastaListo(l.identidad) + MS_LOCUCION))
    },
    precargar: (l) => {
      if (!precargadas.has(l.identidad)) precargadas.set(l.identidad, reloj.ahora())
    },
    detener: () => {},
    sigueEnPantalla: (l) => pantalla.get(l.consultorio) === l.identidad,
    alDescartar: () => descartadas++,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  const llamar = (consultorio, vuelta) => {
    const identidad = `c${consultorio}-v${vuelta}`
    pantalla.set(consultorio, identidad)
    cola.encolar({ identidad, consultorio, llegoEn: reloj.ahora(), campanaAntes: false })
    return identidad
  }
  return { reloj, cola, dichas, llamar, descartadas: () => descartadas }
}

test('10 consultorios, oleadas de 2, pausa 8 s: 30 dichos, 0 perdidos, en orden', async () => {
  const { reloj, dichas, llamar, descartadas } = armarSala()
  const llamados = []
  for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
    for (let desde = 0; desde < CONSULTORIOS; desde += OLEADA) {
      for (let c = desde; c < desde + OLEADA; c++) llamados.push(llamar(c, vuelta))
      await reloj.avanzar(MS_PAUSA)
    }
  }
  await reloj.avanzar(120_000)
  assert.equal(dichas.length, 30)
  assert.equal(descartadas(), 0)
  assert.deepEqual(dichas, llamados)
})

test('el corte sube a 45 s', () => {
  assert.equal(MS_ESPERA_MAXIMA_VOZ, 45_000)
})

test('lo que sigue en pantalla se dice aunque haya esperado mas del corte', async () => {
  const { reloj, cola, dichas } = armarSala()
  const lenta = { identidad: 'larga', consultorio: 99, llegoEn: 0, campanaAntes: false }
  let terminar = () => {}
  const colaLenta = new ColaDeVoz({
    reproducir: (l) => {
      dichas.push(l.identidad)
      return l.identidad === 'larga' ? new Promise((r) => (terminar = r)) : Promise.resolve()
    },
    detener: () => {},
    sigueEnPantalla: () => true,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  colaLenta.encolar(lenta)
  colaLenta.encolar({ identidad: 'espera', consultorio: 1, llegoEn: 0, campanaAntes: false })
  await reloj.avanzar(MS_ESPERA_MAXIMA_VOZ + 5000)
  terminar()
  await vaciar()
  assert.deepEqual(dichas, ['larga', 'espera'])
  void cola
})

test('se descarta solo lo que ya no esta en pantalla y paso el corte, y se cuenta', async () => {
  const reloj = relojFalso()
  const dichas = []
  let descartadas = 0
  let terminar = () => {}
  const cola = new ColaDeVoz({
    reproducir: (l) => {
      dichas.push(l.identidad)
      return l.identidad === 'a' ? new Promise((r) => (terminar = r)) : Promise.resolve()
    },
    detener: () => {},
    sigueEnPantalla: (l) => l.identidad !== 'cambiada',
    alDescartar: () => descartadas++,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  cola.encolar({ identidad: 'a', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'cambiada', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'c', llegoEn: 0, campanaAntes: false })
  await reloj.avanzar(MS_ESPERA_MAXIMA_VOZ + 1)
  terminar()
  await vaciar()
  await vaciar()
  assert.deepEqual(dichas, ['a', 'c'])
  assert.equal(descartadas, 1)
})

test('mientras suena una locucion, se precarga la siguiente', async () => {
  const reloj = relojFalso()
  const precargadas = []
  const cola = new ColaDeVoz({
    reproducir: () => new Promise(() => {}),
    precargar: (l) => precargadas.push(l.identidad),
    detener: () => {},
    sigueEnPantalla: () => true,
    ahora: reloj.ahora,
    programar: reloj.programar,
  })
  cola.encolar({ identidad: 'a', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'b', llegoEn: 0, campanaAntes: false })
  cola.encolar({ identidad: 'c', llegoEn: 0, campanaAntes: false })
  await vaciar()
  assert.deepEqual(precargadas, ['b'], 'solo la que sigue, no toda la fila')
})
