// "NUEVA CITA": CADA MEDICO CON LO QUE ATIENDE.
//
// La lista de medicos dice "Consultorio N · Pediatria" (o "Consulta general"),
// ya no el servicio, y el buscador tambien encuentra por especialidad o
// programa, sin distinguir tildes ni mayusculas. Por nombre sigue igual.
import assert from 'node:assert/strict'
import test from 'node:test'

const { medicosDelDia, medicosQueCoinciden, lugarDelMedico } = await import('@/lib/citas/nueva-cita-de-hoy')

const columna = (profesionalId, profesionalNombre, moduloNombre, atiende) => ({
  profesionalId,
  profesionalNombre,
  servicioNombre: 'CONSULTA EXTERNA',
  moduloNombre,
  citas: 0,
  ...(atiende ? { atiende } : {}),
})

const medicos = medicosDelDia([
  {
    jornada: 'MANANA',
    columnas: [
      columna('pro-ped', 'DRA. ANA RUIZ', 'Consultorio 1', { especialidades: ['Pediatría'], programas: [] }),
      columna('pro-pym', 'DR. LUIS MORA', 'Consultorio 2', { especialidades: [], programas: ['PyM', 'Crónicos'] }),
      columna('pro-gen', 'DR. JOSE PAEZ', 'Consultorio 3', { especialidades: [], programas: [] }),
      columna('pro-viejo', 'DRA. SOL DIAZ', null),
    ],
  },
])
const ids = (texto) => medicosQueCoinciden(medicos, texto).map((m) => m.profesionalId)

test('el medico del dia lleva lo que atiende', () => {
  assert.deepEqual(medicos.find((m) => m.profesionalId === 'pro-ped').atiende, { especialidades: ['Pediatría'], programas: [] })
})

test('la lista dice el consultorio y lo que atiende, ya no el servicio', () => {
  const lugar = (id) => lugarDelMedico(medicos.find((m) => m.profesionalId === id))
  assert.equal(lugar('pro-ped'), 'Consultorio 1 · Pediatría')
  assert.equal(lugar('pro-pym'), 'Consultorio 2 · PyM · Crónicos')
  assert.equal(lugar('pro-gen'), 'Consultorio 3 · Consulta general')
  assert.equal(lugar('pro-viejo'), 'Consulta general', 'sin consultorio ni dato: solo Consulta general')
})

test('se encuentra por especialidad, sin tildes ni mayusculas', () => {
  assert.deepEqual(ids('pediatria'), ['pro-ped'])
  assert.deepEqual(ids('PEDIATRÍA'), ['pro-ped'])
})

test('se encuentra por programa', () => {
  assert.deepEqual(ids('pym'), ['pro-pym'])
  assert.deepEqual(ids('cronicos'), ['pro-pym'])
})

test('por nombre y por consultorio sigue igual', () => {
  assert.deepEqual(ids('ruiz'), ['pro-ped'])
  assert.deepEqual(ids('consultorio 3'), ['pro-gen'])
})
