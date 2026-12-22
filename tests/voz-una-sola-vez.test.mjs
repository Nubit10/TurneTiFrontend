// La voz dice cada llamado UNA sola vez: ni al recargar, ni al reconectar, ni
// por la foto de un corte, ni por Retroceder. Repetir si vuelve a sonar.
import assert from 'node:assert/strict'
import test from 'node:test'

const { LlamadosAnunciados, identidadParaHablar, MAX_ANUNCIADOS } = await import('@/lib/turnos/llamados-anunciados')
const { identidadDelLlamado } = await import('@/lib/turnos/voz-del-llamado')

function almacenEnMemoria() {
  let guardado = null
  return {
    leer: () => guardado,
    escribir: (v) => {
      guardado = v
    },
  }
}

const casilla = (extra = {}) => ({
  moduloId: 'm1',
  moduloNombre: 'CONS 01',
  servicioId: 's',
  servicioNombre: 'MEDICINA',
  turnoId: 'C-001',
  nombrePaciente: 'ANA PEREZ',
  vecesLlamado: 1,
  horaLlamado: '2026-11-05T13:00:00.000Z',
  ...extra,
})

const anunciadosDe = (almacen = almacenEnMemoria(), hoy = '2026-11-05') => new LlamadosAnunciados(almacen, () => hoy)

test('un llamado en vivo nuevo habla una sola vez', () => {
  const anunciados = anunciadosDe()
  assert.equal(identidadParaHablar('en-vivo', casilla(), anunciados), identidadDelLlamado(casilla()))
  assert.equal(identidadParaHablar('en-vivo', casilla(), anunciados), null)
})

test('Repetir (vecesLlamado sube) vuelve a hablar', () => {
  const anunciados = anunciadosDe()
  identidadParaHablar('en-vivo', casilla(), anunciados)
  assert.ok(identidadParaHablar('en-vivo', casilla({ vecesLlamado: 2 }), anunciados))
})

test('al recargar no se repite: lo que SONO sobrevive en el almacen', () => {
  const almacen = almacenEnMemoria()
  const antes = anunciadosDe(almacen)
  antes.confirmarDicho(identidadParaHablar('en-vivo', casilla(), antes))
  assert.equal(identidadParaHablar('en-vivo', casilla(), anunciadosDe(almacen)), null)
})

test('lo que se intento pero nunca sono no queda dicho: tras recargar se puede decir', () => {
  const almacen = almacenEnMemoria()
  assert.ok(identidadParaHablar('en-vivo', casilla(), anunciadosDe(almacen)))
  assert.ok(identidadParaHablar('en-vivo', casilla(), anunciadosDe(almacen)))
})

test('el reenvio al reconectar no habla, y deja anotado', () => {
  const anunciados = anunciadosDe()
  assert.equal(identidadParaHablar('reenvio', casilla(), anunciados), null)
  assert.equal(identidadParaHablar('en-vivo', casilla(), anunciados), null)
})

test('la foto tras un corte (aplicarFoto) no habla, y deja anotado', () => {
  const anunciados = anunciadosDe()
  assert.equal(identidadParaHablar('foto', casilla(), anunciados), null)
  assert.equal(identidadParaHablar('en-vivo', casilla(), anunciados), null)
})

test('al cambiar de dia se olvida lo anunciado', () => {
  const almacen = almacenEnMemoria()
  identidadParaHablar('en-vivo', casilla(), anunciadosDe(almacen, '2026-11-05'))
  assert.ok(identidadParaHablar('en-vivo', casilla(), anunciadosDe(almacen, '2026-11-06')))
})

test('tiene tope: guarda como mucho MAX_ANUNCIADOS, olvidando los mas viejos', () => {
  const almacen = almacenEnMemoria()
  const anunciados = anunciadosDe(almacen)
  for (let i = 0; i < MAX_ANUNCIADOS + 20; i++) anunciados.anotarSiEsNuevo(`id-${i}`)
  assert.equal(JSON.parse(almacen.leer()).ids.length, MAX_ANUNCIADOS)
  assert.equal(anunciados.anotarSiEsNuevo(`id-${MAX_ANUNCIADOS + 19}`), false)
  assert.equal(anunciados.anotarSiEsNuevo('id-0'), true)
})

test('almacen bloqueado o lleno: no tumba la pantalla y recuerda en memoria', () => {
  const roto = {
    leer: () => {
      throw new Error('bloqueado')
    },
    escribir: () => {
      throw new Error('lleno')
    },
  }
  const anunciados = new LlamadosAnunciados(roto, () => '2026-11-05')
  assert.equal(anunciados.anotarSiEsNuevo('x'), true)
  assert.equal(anunciados.anotarSiEsNuevo('x'), false)
})

test('basura en el almacen se ignora', () => {
  const almacen = { leer: () => '{no es json', escribir: () => {} }
  assert.equal(new LlamadosAnunciados(almacen, () => '2026-11-05').anotarSiEsNuevo('x'), true)
})

test('dos pantallas sobre el mismo almacen: la segunda no repite lo que anoto la primera', () => {
  const almacen = almacenEnMemoria()
  const primera = anunciadosDe(almacen)
  const segunda = anunciadosDe(almacen)
  segunda.anotarSiEsNuevo('otro-llamado')
  assert.equal(primera.anotarSiEsNuevo('llamado-x'), true)
  assert.equal(segunda.anotarSiEsNuevo('llamado-x'), false)
})

test('al anotar no se pisa lo que otra pantalla escribio entretanto', () => {
  const almacen = almacenEnMemoria()
  const primera = anunciadosDe(almacen)
  const segunda = anunciadosDe(almacen)
  primera.anotarSiEsNuevo('a')
  segunda.anotarSiEsNuevo('b')
  assert.deepEqual(JSON.parse(almacen.leer()).ids.sort(), ['a', 'b'])
})
