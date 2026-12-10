// SPEC-25: los grupos de televisores contra el Backend. Grupo, cobertura,
// columna "Servicio", aviso de medicos sin televisor y el grupo y el PIN
// cedido en la lista de televisores.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  avisoDesdeElBackend,
  coberturaDesdeElBackend,
  coberturaHaciaElBackend,
  grupoDeCadaTelevisor,
  gruposDesdeElBackend,
  idDelGrupoRespondido,
  presentacionDesdeElBackend,
  presentacionHaciaElBackend,
} = await import('@/lib/pantallas/grupos-del-backend')
const { listaDesdeElBackend } = await import('@/lib/pantallas/televisores-del-backend')

const GRUPO = {
  id: 'g1',
  name: 'Consulta externa',
  isActive: true,
  createdAt: '2026-12-09T15:00:00.000Z',
  coverage: [
    { serviceId: 's1', all: false, generalConsultation: true, programIds: ['p1'], specialtyIds: ['e1'] },
    { serviceId: 's2', all: true, generalConsultation: false, programIds: ['p9'], specialtyIds: [] },
  ],
  screens: 2,
  pin: '731',
  presentation: { show: 'program', showByOffice: { o1: 'service' } },
}

test('el grupo del Backend queda en español, con su PIN y su columna', () => {
  const [grupo] = gruposDesdeElBackend({ groups: [GRUPO, { name: 'sin id' }, { id: 'g3', name: '  ' }] })
  assert.deepEqual(grupo, {
    id: 'g1',
    nombre: 'Consulta externa',
    activo: true,
    creadoEn: '2026-12-09T15:00:00.000Z',
    creadoPor: null,
    cobertura: [
      { servicioId: 's1', todo: false, sinPrograma: true, programaIds: ['p1'], especialidadIds: ['e1'] },
      { servicioId: 's2', todo: true, sinPrograma: false, programaIds: [], especialidadIds: [] },
    ],
    televisores: 2,
    pin: '731',
    presentacion: { muestra: 'programa', muestraPorConsultorio: { o1: 'servicio' } },
  })
  assert.equal(gruposDesdeElBackend({ groups: [GRUPO, { name: 'sin id' }] }).length, 1)
  assert.deepEqual(gruposDesdeElBackend(null), [])
})

test('la cobertura va y vuelve igual', () => {
  const cobertura = coberturaDesdeElBackend(GRUPO.coverage)
  assert.deepEqual(coberturaHaciaElBackend(cobertura), [
    { serviceId: 's1', all: false, generalConsultation: true, programIds: ['p1'], specialtyIds: ['e1'] },
    { serviceId: 's2', all: true, generalConsultation: false, programIds: [], specialtyIds: [] },
  ])
  assert.deepEqual(coberturaDesdeElBackend([{ all: true }, 'x', null]), [])
})

test('columna Servicio: vacia es la general, y se traduce en los dos sentidos', () => {
  assert.equal(presentacionDesdeElBackend(null), null)
  assert.equal(presentacionDesdeElBackend({}), null)
  assert.equal(presentacionDesdeElBackend({ show: 'otra', showByOffice: { o1: 'nada' } }), null)
  assert.deepEqual(presentacionDesdeElBackend({ show: 'programOrSpecialty' }), { muestra: 'programaOEspecialidad' })
  assert.equal(presentacionHaciaElBackend(null), null)
  assert.equal(presentacionHaciaElBackend({}), null)
  assert.deepEqual(presentacionHaciaElBackend({ muestra: 'especialidad', muestraPorConsultorio: { o2: 'programa', o3: 'servicio' } }), {
    show: 'specialty',
    showByOffice: { o2: 'program', o3: 'service' },
  })
})

test('aviso de medicos sin televisor: solo si aplica', () => {
  assert.deepEqual(avisoDesdeElBackend({ applies: false, professionals: [{ id: 'm1', name: 'Ana' }] }), { aplica: false, medicos: [] })
  assert.deepEqual(avisoDesdeElBackend({ applies: true, professionals: [{ id: 'm1', name: 'Ana', serviceId: 's1' }, { id: 'm2' }] }), {
    aplica: true,
    medicos: [{ id: 'm1', nombre: 'Ana', servicioId: 's1' }],
  })
})

test('GET /screens trae el grupo de cada televisor y el PIN general cedido', () => {
  const lista = listaDesdeElBackend({
    screens: [
      { id: 't1', name: 'Sala 1', groupId: 'g1' },
      { id: 't2', name: 'Sala 2', groupId: null },
    ],
    pin: { pin: '482', createdAt: '2026-12-09T16:20:00.000Z', cededTo: 'Consulta externa', cededInUse: true },
  })
  assert.deepEqual(grupoDeCadaTelevisor(lista.televisores), { t1: 'g1' })
  assert.equal(lista.pin.cedidoAGrupo, 'Consulta externa')
  assert.equal(lista.pin.cedidoEnUso, true)
})

test('el id del grupo respondido', () => {
  assert.equal(idDelGrupoRespondido({ group: { id: 'g9' }, pin: '123' }), 'g9')
  assert.equal(idDelGrupoRespondido({}), null)
})
