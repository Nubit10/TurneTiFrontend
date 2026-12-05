// Lo que el panel de televisores calcula sin React: el resumen de la cobertura
// en lenguaje claro, el borrador de cobertura que se edita por casillas y lo
// que se manda al servidor, y las opciones del selector de grupo de cada
// televisor. Un televisor sin grupo muestra todo, como el PIN general.
import assert from 'node:assert/strict'
import test from 'node:test'

const panel = await import('@/lib/pantallas/grupos/panel')

const servicio = (id, nombre, activo = true) => ({ id, nombre, prefijo: 'X', modoFila: 'POR_PROFESIONAL', activo })
const programa = (id, nombre, servicioId, activo = true) => ({ id, nombre, servicioId, activo, creadoEn: '2026-11-11T00:00:00.000Z' })
const CATALOGO = {
  servicios: [servicio('ce', 'Consulta externa'), servicio('odonto', 'Odontologia'), servicio('viejo', 'Servicio viejo', false)],
  programas: [
    programa('pym', 'PYM', 'ce'),
    programa('cro', 'Cronicos', 'ce'),
    programa('rm', 'Ruta materna', 'ce'),
    programa('antiguo', 'Antiguo', 'ce', false),
  ],
}
const cobertura = (servicioId, cambios = {}) => ({ servicioId, todo: false, sinPrograma: false, programaIds: [], especialidadIds: [], ...cambios })
const grupo = (id, nombre, activo = true) => ({ id, nombre, activo, creadoEn: '', creadoPor: null, cobertura: [], televisores: 0 })

test('el resumen dice "todo el servicio" cuando se cubre entero', () => {
  assert.deepEqual(panel.resumenDeCobertura([cobertura('ce', { todo: true })], CATALOGO), ['Consulta externa: todo el servicio'])
})

test('el resumen nombra los programas y la consulta general en espanol', () => {
  const lineas = panel.resumenDeCobertura(
    [cobertura('ce', { programaIds: ['pym', 'cro'], sinPrograma: true }), cobertura('odonto', { sinPrograma: true })],
    CATALOGO,
  )
  assert.deepEqual(lineas, ['Consulta externa: PYM, Cronicos y consulta general', 'Odontologia: solo consulta general'])
})

test('el resumen de un solo programa no lleva conectores', () => {
  assert.deepEqual(panel.resumenDeCobertura([cobertura('ce', { programaIds: ['rm'] })], CATALOGO), ['Consulta externa: Ruta materna'])
})

test('un servicio o programa que ya no esta en el catalogo no rompe el resumen', () => {
  const lineas = panel.resumenDeCobertura([cobertura('borrado', { programaIds: ['nada'], sinPrograma: true })], CATALOGO)
  assert.deepEqual(lineas, ['Servicio que ya no existe: solo consulta general'])
})

test('marcar "todo el servicio" incluye el servicio y se manda sin programas', () => {
  const borrador = panel.marcarCobertura([], 'ce', { opcion: { tipo: 'todo' }, marcado: true })
  assert.equal(panel.estaMarcada(borrador, 'ce', { tipo: 'todo' }), true)
  assert.deepEqual(panel.coberturaParaEnviar(borrador), [cobertura('ce', { todo: true })])
})

test('con "todo" marcado, los programas que quedaron en el borrador no se mandan', () => {
  let borrador = panel.marcarCobertura([], 'ce', { opcion: { tipo: 'programa', programaId: 'pym' }, marcado: true })
  borrador = panel.marcarCobertura(borrador, 'ce', { opcion: { tipo: 'todo' }, marcado: true })
  assert.deepEqual(panel.coberturaParaEnviar(borrador), [cobertura('ce', { todo: true })])
})

test('marcar y desmarcar programas arma la cobertura del servicio', () => {
  let borrador = panel.marcarCobertura([], 'ce', { opcion: { tipo: 'programa', programaId: 'pym' }, marcado: true })
  borrador = panel.marcarCobertura(borrador, 'ce', { opcion: { tipo: 'programa', programaId: 'cro' }, marcado: true })
  borrador = panel.marcarCobertura(borrador, 'ce', { opcion: { tipo: 'programa', programaId: 'pym' }, marcado: false })
  borrador = panel.marcarCobertura(borrador, 'odonto', { opcion: { tipo: 'sinPrograma' }, marcado: true })
  assert.equal(panel.estaMarcada(borrador, 'ce', { tipo: 'programa', programaId: 'cro' }), true)
  assert.equal(panel.estaMarcada(borrador, 'ce', { tipo: 'programa', programaId: 'pym' }), false)
  assert.deepEqual(panel.coberturaParaEnviar(borrador), [cobertura('ce', { programaIds: ['cro'], especialidadIds: [] }), cobertura('odonto', { sinPrograma: true })])
})

test('un servicio sin nada marcado no se manda', () => {
  const borrador = panel.marcarCobertura([cobertura('ce', { sinPrograma: true })], 'ce', { opcion: { tipo: 'sinPrograma' }, marcado: false })
  assert.deepEqual(panel.coberturaParaEnviar(borrador), [])
  assert.equal(panel.estaMarcada(borrador, 'odonto', { tipo: 'todo' }), false)
})

test('marcar no muta el borrador anterior', () => {
  const antes = [cobertura('ce', { programaIds: ['pym'] })]
  panel.marcarCobertura(antes, 'ce', { opcion: { tipo: 'programa', programaId: 'cro' }, marcado: true })
  assert.deepEqual(antes, [cobertura('ce', { programaIds: ['pym'] })])
})

test('se ofrecen los servicios activos y los inactivos que el grupo ya cubre', () => {
  const ids = (lista) => lista.map((s) => s.id)
  assert.deepEqual(ids(panel.serviciosParaElegir(CATALOGO.servicios, [])), ['ce', 'odonto'])
  assert.deepEqual(ids(panel.serviciosParaElegir(CATALOGO.servicios, [cobertura('viejo', { todo: true })])), ['ce', 'odonto', 'viejo'])
})

test('se ofrecen los programas activos del servicio y los inactivos ya marcados', () => {
  const ids = (lista) => lista.map((p) => p.id)
  assert.deepEqual(ids(panel.programasParaElegir(CATALOGO.programas, { servicioId: 'ce', borrador: [] })), ['pym', 'cro', 'rm'])
  const conAntiguo = [cobertura('ce', { programaIds: ['antiguo'] })]
  assert.deepEqual(ids(panel.programasParaElegir(CATALOGO.programas, { servicioId: 'ce', borrador: conAntiguo })), ['pym', 'cro', 'rm', 'antiguo'])
  assert.deepEqual(panel.programasParaElegir(CATALOGO.programas, { servicioId: 'odonto', borrador: [] }), [])
})

test('el selector del televisor ofrece "sin grupo" y solo los grupos activos', () => {
  const opciones = panel.opcionesDeGrupo([grupo('a', 'Odontologia'), grupo('b', 'Viejo', false)], null)
  assert.deepEqual(opciones, [
    { valor: '', etiqueta: 'Sin grupo: muestra todo' },
    { valor: 'a', etiqueta: 'Odontologia' },
  ])
})

test('el grupo actual del televisor siempre aparece en su selector, aunque este desactivado', () => {
  const opciones = panel.opcionesDeGrupo([grupo('b', 'Viejo', false)], 'b')
  assert.deepEqual(opciones.map((o) => o.valor), ['', 'b'])
  assert.equal(opciones[1].etiqueta, 'Viejo (desactivado)')
})

test('sin grupos activos ni televisores en grupo, la lista de televisores no muestra el selector', () => {
  assert.equal(panel.hayGruposParaElegir([], {}), false)
  assert.equal(panel.hayGruposParaElegir([grupo('b', 'Viejo', false)], {}), false)
  assert.equal(panel.hayGruposParaElegir([grupo('a', 'Odontologia')], {}), true)
  assert.equal(panel.hayGruposParaElegir([grupo('b', 'Viejo', false)], { tv1: 'b' }), true)
})

test('cuantos televisores tiene un grupo, en palabras', () => {
  assert.equal(panel.cuantosTelevisores(0), 'Sin televisores')
  assert.equal(panel.cuantosTelevisores(1), '1 televisor')
  assert.equal(panel.cuantosTelevisores(3), '3 televisores')
})

test('confirmar el cambio de grupo de un televisor dice a donde pasa y que se ve de inmediato en esa sala', () => {
  const aGrupo = panel.confirmacionDeCambioDeGrupo('Televisor 2', { valor: 'a', etiqueta: 'Odontologia' })
  assert.match(aGrupo.titulo, /Televisor 2/)
  assert.match(aGrupo.descripcion, /pasa al grupo Odontologia/)
  assert.match(aGrupo.descripcion, /de inmediato en esa sala/)

  const sinGrupo = panel.confirmacionDeCambioDeGrupo('Televisor 2', { valor: '', etiqueta: 'Sin grupo: muestra todo' })
  assert.match(sinGrupo.descripcion, /volvera a mostrar todo/)
  assert.match(sinGrupo.descripcion, /de inmediato en esa sala/)
})

test('al editar un grupo con televisores se avisa que el cambio se ve de inmediato; sin televisores, no', () => {
  assert.equal(panel.avisoDeGrupoConTelevisores(0), null)
  assert.equal(panel.avisoDeGrupoConTelevisores(1), 'Este grupo tiene 1 televisor: el cambio se ve de inmediato en esa sala.')
  assert.equal(panel.avisoDeGrupoConTelevisores(3), 'Este grupo tiene 3 televisores: el cambio se ve de inmediato en esas salas.')
})
