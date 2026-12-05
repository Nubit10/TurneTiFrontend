// LA VOZ DE ANDROID DICE SI HABLO, CON QUE ID, Y AVISA CUANDO TERMINA.
//
// `TurnosTTS.hablar` devuelve el id de la locucion, o '' si el motor no esta
// listo o `speak` dio ERROR: entonces la cadena pasa al siguiente motor. Un
// APK viejo no devuelve nada (undefined): se toma como que hablo y se espera
// el tope completo, para que nunca suenen dos voces.
//
// `window.__turnosTtsFin(id)` termina la locucion SOLO si el id es el de la
// actual: un aviso atrasado de una locucion anterior no la corta. Con la marca
// de error (`id#error`) la locucion falla y la cadena sigue.
import assert from 'node:assert/strict'
import test from 'node:test'

const { hablarConElPuente, FinDeLocucion, LocucionRechazada, MARCA_DE_ERROR } = await import('@/lib/turnos/locucion-del-puente')

function relojFalso() {
  let tareas = []
  const programar = (accion, ms) => {
    const tarea = { ms, accion }
    tareas.push(tarea)
    return () => (tareas = tareas.filter((t) => t !== tarea))
  }
  const disparar = () => {
    const ahora = tareas
    tareas = []
    ahora.forEach((t) => t.accion())
  }
  return { programar, disparar, pendientes: () => tareas.length }
}

const vaciar = () => new Promise((r) => setImmediate(r))
const pedido = { texto: 'Turno C-004, consultorio 4.', velocidad: 1, volumen: 0.8 }

function preparar(respuesta) {
  const reloj = relojFalso()
  const fin = new FinDeLocucion(reloj.programar)
  let termino = false
  const hablar = typeof respuesta === 'function' ? respuesta : () => respuesta
  const locucion = hablarConElPuente({ hablar, pedido, fin, msTope: 5000 })
  locucion.then(() => (termino = true), () => {})
  return { reloj, fin, locucion, terminada: () => termino }
}

for (const [caso, respuesta] of [['vacio', ''], ['false', false]]) {
  test(`si el puente devuelve ${caso}, la locucion falla y la cadena sigue`, async () => {
    const { reloj, locucion } = preparar(respuesta)
    await assert.rejects(locucion, LocucionRechazada)
    assert.equal(reloj.pendientes(), 0)
  })
}

test('si hablar lanza (puente roto), la locucion falla', async () => {
  const { locucion } = preparar(() => {
    throw new Error('puente caido')
  })
  await assert.rejects(locucion, LocucionRechazada)
})

test('el aviso de fin con el id de la actual la termina antes del tope', async () => {
  const { reloj, fin, locucion, terminada } = preparar('turnos-3')
  await vaciar()
  assert.equal(terminada(), false)
  fin.avisar('turnos-3')
  await locucion
  assert.equal(reloj.pendientes(), 0)
})

test('un aviso atrasado de otra locucion no termina la actual', async () => {
  const { reloj, fin, locucion, terminada } = preparar('turnos-3')
  fin.avisar('turnos-2')
  await vaciar()
  assert.equal(terminada(), false)
  reloj.disparar()
  await locucion
})

test('un error del motor despues de aceptar la locucion la hace fallar', async () => {
  const { fin, locucion } = preparar('turnos-3')
  fin.avisar(`turnos-3${MARCA_DE_ERROR}`)
  await assert.rejects(locucion, LocucionRechazada)
})

test('un APK viejo (undefined) espera el tope completo: ningun aviso lo adelanta', async () => {
  const { reloj, fin, locucion, terminada } = preparar(undefined)
  fin.avisar('turnos-1')
  await vaciar()
  assert.equal(terminada(), false)
  reloj.disparar()
  await locucion
})

test('sin aviso de fin, la locucion termina al cumplirse el tope', async () => {
  const { reloj, locucion } = preparar('turnos-4')
  reloj.disparar()
  await locucion
})

test('callar corta la espera de la locucion en curso', async () => {
  const { fin, locucion } = preparar('turnos-5')
  fin.cortar()
  await locucion
})
