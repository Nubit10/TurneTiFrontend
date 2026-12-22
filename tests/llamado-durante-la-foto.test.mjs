// UN LLAMADO EN VIVO MIENTRAS LA FOTO DE RESINCRONIZACION VIAJA.
//
// Al preparar la simulacion se publica `datos.reiniciados` y la pantalla pide
// la foto. Si el primer `turno.llamado` cae en ese viaje hay dos carreras:
//   - el evento llega ANTES que la foto: la foto es vieja para ese consultorio
//     y no debe borrarlo ni volver a anunciarlo;
//   - la foto (pedida despues de guardarse el llamado) llega ANTES que el
//     evento: la foto lo trae como "no visto". Antes se anunciaba como foto
//     (solo campana, sin voz) y el evento, al llegar, era "el mismo llamado" y
//     callaba: el paciente #1 salia en pantalla y nadie lo nombraba.
// En los dos casos: se muestra, se dice UNA vez y en orden.
import assert from 'node:assert/strict'
import test from 'node:test'

const { mezclarFotoDePantalla, decidirLlamadoEnVivo, origenDelLlamadoDeLaFoto } = await import('@/lib/turnos/mezcla-pantalla')
const { LlamadosAnunciados, decidirElLlamado } = await import('@/lib/turnos/llamados-anunciados')
const { claveDeCasilla } = await import('@/lib/turnos/casillas')

const AHORA = Date.parse('2026-11-07T15:00:00.000Z')

function casilla(moduloId, turnoId, msAntes) {
  return {
    moduloId,
    moduloNombre: `Consultorio ${moduloId}`,
    moduloNumero: 1,
    esVentanilla: false,
    servicioId: 's1',
    servicioNombre: 'Consulta externa',
    puesto: turnoId ? `${moduloId}~p1` : undefined,
    turnoId,
    horaLlamado: turnoId ? new Date(AHORA - msAntes).toISOString() : null,
    vecesLlamado: turnoId ? 1 : 0,
  }
}

function anunciados() {
  let guardado = null
  return new LlamadosAnunciados({ leer: () => guardado, escribir: (v) => (guardado = v) }, () => '2026-11-07')
}

/** Lo que la pantalla dice: la voz habla o suena la campana. */
function televisor() {
  const dichos = []
  const memoria = anunciados()
  const anunciar = (c, origen) => {
    const decision = decidirElLlamado({ origen, casilla: c, anunciados: memoria, hablaEstaPantalla: true, vozActiva: true, ahoraMs: AHORA })
    if (decision.tipo === 'hablar') dichos.push(c.turnoId)
  }
  return { dichos, anunciar }
}

const antesDelReinicio = [casilla('m1', 'C-009', 600_000), casilla('m2', null, 0)]

test('la foto llega ANTES que el evento: el llamado se dice una vez, no queda solo en campana', () => {
  const tv = televisor()
  const llamado = casilla('m1', 'C-001', 300)
  const foto = [llamado, casilla('m2', null, 0)]

  const mezcla = mezclarFotoDePantalla(antesDelReinicio, foto, new Set(), AHORA)
  for (const clave of mezcla.llamadosNuevos) {
    const c = mezcla.casillas.find((x) => claveDeCasilla(x) === clave)
    tv.anunciar(c, origenDelLlamadoDeLaFoto(c, { ahoraMs: AHORA, canalAlDia: true, motivo: 'resincronizacion' }))
  }
  const pintada = mezcla.casillas.find((c) => claveDeCasilla(c) === claveDeCasilla(llamado))
  if (decidirLlamadoEnVivo(pintada, llamado) === 'anunciar') tv.anunciar(llamado, 'en-vivo')

  assert.ok(mezcla.casillas.some((c) => c.turnoId === 'C-001'), 'se muestra')
  assert.deepEqual(tv.dichos, ['C-001'], 'se dice una sola vez')
})

test('el evento llega ANTES que la foto: la foto vieja no lo borra ni lo repite', () => {
  const tv = televisor()
  const llamado = casilla('m1', 'C-001', 300)
  const pintadas = [llamado, casilla('m2', null, 0)]
  tv.anunciar(llamado, 'en-vivo')

  const fotoVieja = antesDelReinicio
  const mezcla = mezclarFotoDePantalla(pintadas, fotoVieja, new Set([claveDeCasilla(llamado)]), AHORA)
  for (const clave of mezcla.llamadosNuevos) {
    const c = mezcla.casillas.find((x) => claveDeCasilla(x) === clave)
    tv.anunciar(c, origenDelLlamadoDeLaFoto(c, { ahoraMs: AHORA, canalAlDia: true, motivo: 'resincronizacion' }))
  }

  assert.ok(mezcla.casillas.some((c) => c.turnoId === 'C-001'))
  assert.ok(!mezcla.casillas.some((c) => c.turnoId === 'C-009'))
  assert.deepEqual(tv.dichos, ['C-001'])
})

test('dos llamados en la misma foto se dicen en orden de llamado', () => {
  const tv = televisor()
  const primero = casilla('m1', 'C-001', 2000)
  const segundo = casilla('m2', 'C-002', 500)
  const mezcla = mezclarFotoDePantalla(antesDelReinicio, [segundo, primero], new Set(), AHORA)
  for (const clave of mezcla.llamadosNuevos) {
    const c = mezcla.casillas.find((x) => claveDeCasilla(x) === clave)
    tv.anunciar(c, origenDelLlamadoDeLaFoto(c, { ahoraMs: AHORA, canalAlDia: true, motivo: 'resincronizacion' }))
  }
  assert.deepEqual(tv.dichos, ['C-001', 'C-002'])
})

test('lo que la foto trae de un corte (canal no al dia, o de hace rato) sigue sin voz', () => {
  const reciente = casilla('m1', 'C-001', 300)
  const deHaceRato = casilla('m1', 'C-001', 60_000)
  assert.equal(origenDelLlamadoDeLaFoto(reciente, { ahoraMs: AHORA, canalAlDia: false, motivo: 'resincronizacion' }), 'foto')
  assert.equal(origenDelLlamadoDeLaFoto(deHaceRato, { ahoraMs: AHORA, canalAlDia: true, motivo: 'resincronizacion' }), 'foto')
  assert.equal(origenDelLlamadoDeLaFoto(reciente, { ahoraMs: AHORA, canalAlDia: true, motivo: 'resincronizacion' }), 'en-vivo')
})

test('reconectar SI habla un llamado de hace segundos que nunca sono (cada llamado tiene que sonar)', () => {
  const tv = televisor()
  const perdido = casilla('m1', 'C-001', 4000)
  const mezcla = mezclarFotoDePantalla(antesDelReinicio, [perdido, casilla('m2', null, 0)], new Set(), AHORA)
  assert.equal(mezcla.llamadosNuevos.length, 1, 'la foto lo trae como no visto')
  for (const clave of mezcla.llamadosNuevos) {
    const c = mezcla.casillas.find((x) => claveDeCasilla(x) === clave)
    tv.anunciar(c, origenDelLlamadoDeLaFoto(c, { ahoraMs: AHORA, canalAlDia: true, motivo: 'reconexion' }))
  }
  assert.deepEqual(tv.dichos, ['C-001'])
})

test('reconectar no habla un llamado perdido en el corte de hace rato', () => {
  const tv = televisor()
  const perdido = casilla('m1', 'C-001', 60_000)
  const mezcla = mezclarFotoDePantalla(antesDelReinicio, [perdido, casilla('m2', null, 0)], new Set(), AHORA)
  for (const clave of mezcla.llamadosNuevos) {
    const c = mezcla.casillas.find((x) => claveDeCasilla(x) === clave)
    tv.anunciar(c, origenDelLlamadoDeLaFoto(c, { ahoraMs: AHORA, canalAlDia: true, motivo: 'reconexion' }))
  }
  assert.deepEqual(tv.dichos, [])
})

test('la foto del arranque (recarga) nunca habla, aunque haya cartelera guardada', () => {
  const reciente = casilla('m1', 'C-001', 300)
  assert.equal(origenDelLlamadoDeLaFoto(reciente, { ahoraMs: AHORA, canalAlDia: true, motivo: 'arranque' }), 'foto')
})
