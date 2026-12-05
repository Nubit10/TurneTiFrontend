// INVARIANTE: UN LLAMADO = UNA LOCUCION en todo el navegador. Recorre las
// mismas piezas que `useVozDelTelevisor` (portavoz, anunciados, cadena de
// motores) con dos pantallas abiertas, el evento en vivo, el reenvio al
// reconectar, la foto de la resincronizacion y un audio del servidor que se
// corta despues de empezar.
import assert from 'node:assert/strict'
import test from 'node:test'

const { LlamadosAnunciados, decidirElLlamado } = await import('@/lib/turnos/llamados-anunciados')
const { elegirPortavoz } = await import('@/lib/turnos/portavoz')
const { hablarConLaCadena } = await import('@/lib/turnos/cadena-de-voz')

const vaciar = () => new Promise((r) => setImmediate(r))
const programar = () => () => {}

function almacenCompartido() {
  let guardado = null
  return { leer: () => guardado, escribir: (v) => (guardado = v) }
}

function cerrojosFalsos() {
  let ocupado = false
  const fila = []
  const atender = () => {
    if (ocupado || !fila.length) return
    ocupado = true
    const { retener, terminar } = fila.shift()
    void retener().then(() => {
      ocupado = false
      terminar()
      atender()
    })
  }
  return {
    request: (_n, _o, retener) =>
      new Promise((terminar) => {
        fila.push({ retener, terminar })
        queueMicrotask(atender)
      }),
  }
}

const casilla = { moduloId: 'm1', moduloNombre: 'CONS 01', servicioId: 's', servicioNombre: 'MEDICINA', codigo: 'C-001', nombrePaciente: 'ANA PEREZ', vecesLlamado: 1, horaLlamado: '2026-11-07T13:00:00.000Z' }

function pantalla({ almacen, cerrojos, esIncrustada, locuciones }) {
  const anunciados = new LlamadosAnunciados(almacen, () => '2026-11-07')
  const portavoz = elegirPortavoz({ id: String(Math.random()), ahora: Date.now, programar, cerrojos, esIncrustada })
  const servidorQueSeCorta = {
    nombre: 'servidor',
    preparar: async () => async (avisarQueSono) => {
      locuciones.push('servidor')
      avisarQueSono()
      throw new Error('se corto')
    },
  }
  const navegador = { nombre: 'navegador', preparar: async () => async () => void locuciones.push('navegador') }
  return async (origen) => {
    const decision = decidirElLlamado({ origen, casilla, anunciados, hablaEstaPantalla: portavoz.esQuienHabla(), vozActiva: true })
    if (decision.tipo === 'hablar') await hablarConLaCadena([servidorQueSeCorta, navegador], {}, programar)
    return decision.tipo
  }
}

test('dos pantallas, en vivo + reenvio + foto, y el audio cortado: se dice UNA vez', async () => {
  const almacen = almacenCompartido()
  const cerrojos = cerrojosFalsos()
  const locuciones = []
  const incrustada = pantalla({ almacen, cerrojos, esIncrustada: true, locuciones })
  const aparte = pantalla({ almacen, cerrojos, esIncrustada: true, locuciones })
  await vaciar()
  for (const origen of ['en-vivo', 'reenvio', 'foto', 'en-vivo']) {
    await incrustada(origen)
    await aparte(origen)
  }
  assert.deepEqual(locuciones, ['servidor'])
})

test('la pantalla que no habla da el llamado por atendido: ni voz ni campana', async () => {
  const almacen = almacenCompartido()
  const cerrojos = cerrojosFalsos()
  const locuciones = []
  const primera = pantalla({ almacen, cerrojos, esIncrustada: true, locuciones })
  const segunda = pantalla({ almacen, cerrojos, esIncrustada: true, locuciones })
  await vaciar()
  assert.equal(await segunda('en-vivo'), 'callar')
  assert.equal(await primera('en-vivo'), 'hablar')
})

test('voz apagada o llamado ya dicho: solo la campana de la pantalla que habla', async () => {
  const anunciados = new LlamadosAnunciados(almacenCompartido(), () => '2026-11-07')
  const entrada = { origen: 'en-vivo', casilla, anunciados, hablaEstaPantalla: true }
  assert.equal(decidirElLlamado({ ...entrada, vozActiva: false }).tipo, 'campana')
  assert.equal(decidirElLlamado({ ...entrada, vozActiva: true }).tipo, 'campana')
})
