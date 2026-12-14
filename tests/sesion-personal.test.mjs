// Sesion del personal: cierre por inactividad, tope absoluto desde el login y
// revocacion al cerrar sesion. Los computadores de ventanilla son compartidos:
// una sesion abierta y olvidada es la puerta de entrada mas facil al sistema.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  TOPE_ABSOLUTO_MS,
  inactividadDelRol,
  marcasDeInicio,
  renovarMarcas,
  veredictoDeSesion,
  vigenteHasta,
} = await import('@/lib/seguridad/sesion-personal')
const { estaRevocada, revocarSesion, crearListaDeRevocados } = await import('@/lib/seguridad/revocados')

const MINUTO = 60_000
const inicio = Date.UTC(2026, 9, 28, 7, 0, 0)
const reglas = (ahora, revocada = () => false) => ({ ahora, inactividadMs: 60 * MINUTO, estaRevocada: revocada })

test('una sesion recien abierta esta vigente', () => {
  const marcas = marcasDeInicio(inicio)
  assert.equal(veredictoDeSesion(marcas, reglas(inicio + MINUTO)), 'vigente')
})

test('pasada la inactividad permitida la sesion cae', () => {
  const marcas = marcasDeInicio(inicio)
  assert.equal(veredictoDeSesion(marcas, reglas(inicio + 61 * MINUTO)), 'inactiva')
})

test('la actividad reciente mantiene viva la sesion', () => {
  const marcas = { ...marcasDeInicio(inicio), ultimaActividad: inicio + 50 * MINUTO }
  assert.equal(veredictoDeSesion(marcas, reglas(inicio + 100 * MINUTO)), 'vigente')
})

test('aunque haya actividad, a las 12 h del login la sesion vence', () => {
  const ahora = inicio + TOPE_ABSOLUTO_MS + MINUTO
  const marcas = { ...marcasDeInicio(inicio), ultimaActividad: ahora - MINUTO }
  assert.equal(veredictoDeSesion(marcas, reglas(ahora)), 'vencida')
})

test('una sesion revocada cae aunque este activa', () => {
  const marcas = marcasDeInicio(inicio)
  assert.equal(veredictoDeSesion(marcas, reglas(inicio + MINUTO, (id) => id === marcas.sesionId)), 'revocada')
})

test('marcas ausentes o con tipo raro no cuentan como vigentes', () => {
  assert.equal(veredictoDeSesion({ sesionId: 'x', iniciada: 'ayer', ultimaActividad: inicio }, reglas(inicio)), 'vencida')
  assert.equal(veredictoDeSesion({}, reglas(inicio)), 'vencida')
})

test('cada inicio de sesion lleva un id de sesion distinto', () => {
  assert.notEqual(marcasDeInicio(inicio).sesionId, marcasDeInicio(inicio).sesionId)
})

test('vigenteHasta es lo primero que llegue: inactividad o tope', () => {
  const marcas = marcasDeInicio(inicio)
  assert.equal(vigenteHasta(marcas, 60 * MINUTO), inicio + 60 * MINUTO)
  const tarde = { ...marcas, ultimaActividad: inicio + TOPE_ABSOLUTO_MS - MINUTO }
  assert.equal(vigenteHasta(tarde, 60 * MINUTO), inicio + TOPE_ABSOLUTO_MS)
})

test('la inactividad depende del rol: 6 h el administrador, 3 h el resto y lo desconocido', () => {
  assert.equal(inactividadDelRol('ADMINISTRADOR'), 6 * 60 * MINUTO)
  assert.equal(inactividadDelRol('ADMISIONISTA'), 3 * 60 * MINUTO)
  assert.equal(inactividadDelRol(undefined), 3 * 60 * MINUTO)
  assert.equal(inactividadDelRol('otro'), 3 * 60 * MINUTO)
})

test('un operador quieto 3 h y 1 min queda fuera; un administrador igual de quieto sigue', () => {
  const marcas = marcasDeInicio(inicio)
  const ahora = inicio + 3 * 60 * MINUTO + MINUTO
  const revisar = (rol) => renovarMarcas(marcas, { ...reglas(ahora), inactividadMs: inactividadDelRol(rol), esActividad: false })
  assert.equal(revisar('ADMISIONISTA'), null)
  assert.notEqual(revisar('ADMINISTRADOR'), null)
})

test('un jti revocado tras el logout queda revocado hasta que su token venza', () => {
  revocarSesion('jti-logout', Date.now() + 60 * MINUTO)
  assert.equal(estaRevocada('jti-logout'), true)
  assert.equal(estaRevocada('jti-otro'), false)
})

test('la lista de revocados olvida lo vencido y no crece sin tope', () => {
  const lista = crearListaDeRevocados(3)
  lista.revocar('viejo', inicio + MINUTO, inicio)
  assert.equal(lista.contiene('viejo', inicio + 2 * MINUTO), false)
  for (const jti of ['a', 'b', 'c', 'd']) lista.revocar(jti, inicio + 60 * MINUTO, inicio + 2 * MINUTO)
  assert.equal(lista.tamano(), 3)
  assert.equal(lista.contiene('d', inicio), true)
})

test('la actividad del funcionario corre la ultima actividad; una peticion automatica no', () => {
  const marcas = marcasDeInicio(inicio)
  const ahora = inicio + 30 * MINUTO
  assert.equal(renovarMarcas(marcas, { ...reglas(ahora), esActividad: true }).ultimaActividad, ahora)
  assert.equal(renovarMarcas(marcas, { ...reglas(ahora), esActividad: false }).ultimaActividad, inicio)
})

test('la actividad no revive una sesion que ya cayo por inactividad', () => {
  const marcas = marcasDeInicio(inicio)
  assert.equal(renovarMarcas(marcas, { ...reglas(inicio + 61 * MINUTO), esActividad: true }), null)
})
