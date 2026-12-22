// LA PANTALLA QUE TOMA LA VOZ DICE LO QUE QUEDO SIN DECIR, PERO SOLO LO QUE
// ELLA MISMA RECIBIO EN VIVO Y CALLO porque no tenia la voz. Lo que trae la
// foto al cargar o al recargar nunca se dice: la voz suena UNA vez por llamado
// y nunca al recargar o reconectar (decision del 2026-11-05).
import assert from 'node:assert/strict'
import test from 'node:test'

const { LlamadosAnunciados, LlamadosSinDecir, decidirElLlamado, MS_PENDIENTE_RECIENTE } = await import('@/lib/turnos/llamados-anunciados')
const { identidadDelLlamado } = await import('@/lib/turnos/voz-del-llamado')
const { elegirPortavoz } = await import('@/lib/turnos/portavoz')

const AHORA = Date.parse('2026-11-07T15:00:00.000Z')
const hace = (ms) => new Date(AHORA - ms).toISOString()

function almacen() {
  let guardado = null
  return { leer: () => guardado, escribir: (v) => (guardado = v) }
}

const casilla = (moduloId, turnoId, horaLlamado) => ({
  moduloId, moduloNombre: 'CONS 01', moduloNumero: 1, servicioId: 's', servicioNombre: 'CONSULTA EXTERNA',
  turnoId, vecesLlamado: 1, horaLlamado,
})

/** Lo que hace la pantalla sin la voz: decide `callar` y apunta lo que llego. */
function recibirSinLaVoz(sinDecir, anunciados, origen, c) {
  const decision = decidirElLlamado({ origen, casilla: c, anunciados, hablaEstaPantalla: false, vozActiva: true })
  assert.equal(decision.tipo, 'callar')
  sinDecir.apuntarCallado(origen, c)
}

test('dice lo que callo en vivo, del mas viejo al mas nuevo, una sola vez', () => {
  const anunciados = new LlamadosAnunciados(almacen(), () => '2026-11-07')
  const sinDecir = new LlamadosSinDecir()
  const casillas = [casilla('m1', 'C-2', hace(3000)), casilla('m2', 'C-1', hace(9000)), casilla('m3', null, null)]
  recibirSinLaVoz(sinDecir, anunciados, 'en-vivo', casillas[0])
  recibirSinLaVoz(sinDecir, anunciados, 'en-vivo', casillas[1])
  const primera = sinDecir.tomar({ casillas, anunciados, ahora: AHORA })
  assert.deepEqual(primera.map((p) => p.casilla.turnoId), ['C-1', 'C-2'])
  assert.equal(sinDecir.tomar({ casillas, anunciados, ahora: AHORA }).length, 0)
})

test('recargar y tomar la voz no habla: la foto del arranque no deja pendientes', () => {
  const anunciados = new LlamadosAnunciados(almacen(), () => '2026-11-07')
  const recienCargada = new LlamadosSinDecir()
  const casillas = [casilla('m1', 'C-1', hace(2000)), casilla('m2', 'C-2', hace(500))]
  assert.deepEqual(recienCargada.tomar({ casillas, anunciados, ahora: AHORA }), [])
})

test('lo que llega por foto o reenvio sin la voz no queda pendiente', () => {
  const anunciados = new LlamadosAnunciados(almacen(), () => '2026-11-07')
  const sinDecir = new LlamadosSinDecir()
  const deLaFoto = casilla('m1', 'C-1', hace(1000))
  const reenviado = casilla('m2', 'C-2', hace(1000))
  recibirSinLaVoz(sinDecir, anunciados, 'foto', deLaFoto)
  recibirSinLaVoz(sinDecir, anunciados, 'reenvio', reenviado)
  assert.deepEqual(sinDecir.tomar({ casillas: [deLaFoto, reenviado], anunciados, ahora: AHORA }), [])
})

test('no repite lo que ya dijo otra pestaña, ni lo viejo, ni lo que ya no esta en pantalla', () => {
  const compartido = almacen()
  const otra = new LlamadosAnunciados(compartido, () => '2026-11-07')
  const esta = new LlamadosAnunciados(compartido, () => '2026-11-07')
  const sinDecir = new LlamadosSinDecir()
  const dicha = casilla('m1', 'C-1', hace(1000))
  const vieja = casilla('m2', 'C-9', hace(MS_PENDIENTE_RECIENTE + 1))
  const reemplazada = casilla('m3', 'C-5', hace(1000))
  for (const c of [dicha, vieja, reemplazada]) recibirSinLaVoz(sinDecir, esta, 'en-vivo', c)
  otra.anotarSiEsNuevo(identidadDelLlamado(dicha))
  const enPantalla = [dicha, vieja, casilla('m3', 'C-6', hace(500))]
  assert.equal(sinDecir.tomar({ casillas: enPantalla, anunciados: esta, ahora: AHORA }).length, 0)
})

test('el portavoz avisa al tomar la voz', async () => {
  let avisos = 0
  const cerrojos = { request: (_n, _o, retener) => retener() }
  const portavoz = elegirPortavoz({ id: 'a', cerrojos, ahora: () => 0, programar: () => () => {}, alTomarLaVoz: () => avisos++ })
  await new Promise((r) => setImmediate(r))
  assert.equal(portavoz.esQuienHabla(), true)
  assert.equal(avisos, 1)
  portavoz.soltar()
})
