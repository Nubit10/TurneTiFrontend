// LO QUE ATIENDE CADA MEDICO, bajo su nombre (su pantalla, Citas, Nueva cita).
//
// El servicio (Consulta Externa, Odontologia) es lo general y ya NO se muestra
// bajo el nombre. Lo que distingue al medico son sus especialidades y
// programas VIGENTES (activos y de su servicio): primero especialidades, luego
// programas, unidos con " · ". Sin ninguno, "Consulta general" (tambien en
// Odontologia), el mismo rotulo de la casilla de los grupos de TV.
import assert from 'node:assert/strict'
import test from 'node:test'

const { loQueAtiende, rotuloDeLoQueAtiende, datosDeLoQueAtiende, NADA_EN_PARTICULAR, ROTULO_CONSULTA_GENERAL } = await import(
  '@/lib/catalogo-del-medico/lo-que-atiende'
)
const panelDeGrupos = await import('@/lib/pantallas/grupos/panel')

const CE = 'srv-consulta-externa'
const ODONTO = 'srv-odontologia'
let siguiente = 0
const elemento = (nombre, opciones = {}) => ({
  id: `el-${++siguiente}`,
  nombre,
  servicioId: opciones.servicioId ?? CE,
  activo: opciones.activo ?? true,
  creadoEn: '2026-11-12T00:00:00.000Z',
})
const medico = { id: 'pro-1', servicioId: CE }
const catalogo = (programas = [], especialidades = []) => ({
  programas: new Map(programas.length ? [[medico.id, programas]] : []),
  especialidades: new Map(especialidades.length ? [[medico.id, especialidades]] : []),
})

test('con una especialidad muestra la especialidad', () => {
  const atiende = loQueAtiende(medico, catalogo([], [elemento('Pediatría')]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Pediatría')
})

test('con un programa muestra el programa', () => {
  const atiende = loQueAtiende(medico, catalogo([elemento('PyM')]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'PyM')
})

test('con ambos van primero las especialidades y luego los programas', () => {
  const atiende = loQueAtiende(medico, catalogo([elemento('PyM')], [elemento('Pediatría')]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Pediatría · PyM')
})

test('con varios, todos unidos con " · " y en orden alfabetico', () => {
  const atiende = loQueAtiende(medico, catalogo([elemento('PyM'), elemento('Crónicos')]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Crónicos · PyM')
})

test('sin ninguno muestra "Consulta general", nunca el servicio', () => {
  const atiende = loQueAtiende(medico, catalogo())
  assert.deepEqual(atiende, NADA_EN_PARTICULAR)
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Consulta general')
})

test('sin dato (respuesta vieja o sin cargar) tambien es "Consulta general"', () => {
  assert.equal(rotuloDeLoQueAtiende(undefined), 'Consulta general')
})

test('"Consulta general" es el mismo rotulo de la casilla de los grupos de TV', () => {
  assert.equal(ROTULO_CONSULTA_GENERAL, 'Consulta general')
  assert.equal(panelDeGrupos.ROTULO_CONSULTA_GENERAL, ROTULO_CONSULTA_GENERAL)
})

test('un programa desactivado no cuenta', () => {
  const atiende = loQueAtiende(medico, catalogo([elemento('PyM', { activo: false }), elemento('Crónicos')]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Crónicos')
})

test('solo desactivados: Consulta general', () => {
  const atiende = loQueAtiende(medico, catalogo([elemento('PyM', { activo: false })]))
  assert.equal(rotuloDeLoQueAtiende(atiende), 'Consulta general')
})

test('lo de otro servicio (le cambiaron el servicio al medico) no cuenta', () => {
  const atiende = loQueAtiende(medico, catalogo([], [elemento('Ortodoncia', { servicioId: ODONTO })]))
  assert.deepEqual(atiende, NADA_EN_PARTICULAR)
})

test('lo de otro medico no se le cuela', () => {
  const ajeno = { programas: new Map([['pro-2', [elemento('PyM')]]]), especialidades: new Map() }
  assert.deepEqual(loQueAtiende(medico, ajeno), NADA_EN_PARTICULAR)
})

test('los datos de la tarjeta: uno por lista, en singular o plural, y nada si no tiene', () => {
  assert.deepEqual(datosDeLoQueAtiende(NADA_EN_PARTICULAR), [])
  assert.deepEqual(datosDeLoQueAtiende({ especialidades: ['Pediatría'], programas: ['Crónicos', 'PyM'] }), [
    { tipo: 'especialidad', etiqueta: 'Especialidad', valor: 'Pediatría' },
    { tipo: 'programa', etiqueta: 'Programas', valor: 'Crónicos · PyM' },
  ])
  assert.deepEqual(datosDeLoQueAtiende({ especialidades: [], programas: ['PyM'] }), [
    { tipo: 'programa', etiqueta: 'Programa', valor: 'PyM' },
  ])
})
