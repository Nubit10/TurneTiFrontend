// Ajustes > Voz del llamado: vista previa en vivo, el orden de los datos y el
// aviso cuando la base aun no tiene la columna.
import assert from 'node:assert/strict'
import test from 'node:test'

const { vistaPreviaDelAla, alternarCampo, moverCampo, esFaltaDeMigracionDeVoz, resumenDeLaVoz } = await import('@/lib/turnos/ajustes-de-voz')
const { VOZ_INICIAL } = await import('@/lib/turnos/voz-del-llamado')

test('la vista previa usa la casilla de ejemplo y sigue el orden elegido', () => {
  assert.equal(vistaPreviaDelAla(VOZ_INICIAL, 'consultaExterna'), 'María López, consultorio número 3.')
  assert.equal(
    vistaPreviaDelAla({ ...VOZ_INICIAL, campos: ['codigo', 'consultorio', 'servicio'] }, 'consultaExterna'),
    'Turno C 12, consultorio número 3, Consulta Externa.',
  )
  assert.equal(vistaPreviaDelAla({ ...VOZ_INICIAL, formatoNombre: 'completo' }, 'consultaExterna'), 'María Fernanda López Díaz, consultorio número 3.')
})

test('alternar un campo lo agrega al final o lo quita, sin dejar la lista vacia', () => {
  assert.deepEqual(alternarCampo(['nombre'], 'codigo'), ['nombre', 'codigo'])
  assert.deepEqual(alternarCampo(['nombre', 'codigo'], 'nombre'), ['codigo'])
  assert.deepEqual(alternarCampo(['nombre'], 'nombre'), ['nombre'])
})

test('mover un campo cambia el orden y respeta los bordes', () => {
  assert.deepEqual(moverCampo(['nombre', 'codigo', 'consultorio'], 'consultorio', -1), ['nombre', 'consultorio', 'codigo'])
  assert.deepEqual(moverCampo(['nombre', 'codigo'], 'nombre', -1), ['nombre', 'codigo'])
  assert.deepEqual(moverCampo(['nombre', 'codigo'], 'codigo', 1), ['nombre', 'codigo'])
})

test('reconoce el aviso de que falta migrar la voz', () => {
  assert.equal(
    esFaltaDeMigracionDeVoz('La base de datos aun no tiene donde guardar la voz del llamado. Hay que aplicar las migraciones (npm run db:deploy) y volver a intentarlo.'),
    true,
  )
  assert.equal(esFaltaDeMigracionDeVoz('Otro administrador cambio la configuracion'), false)
})

test('el resumen dice si esta apagada o que se dice', () => {
  assert.equal(resumenDeLaVoz({ ...VOZ_INICIAL, activa: false }), 'Voz apagada · sin sonido de aviso')
  assert.match(resumenDeLaVoz({ ...VOZ_INICIAL, genero: 'mujer', campos: ['nombre', 'consultorio'] }), /^Voz de mujer · nombre \+ consultorio$/)
  assert.match(resumenDeLaVoz({ ...VOZ_INICIAL, genero: 'hombre', campos: ['codigo', 'consultorio'] }), /^Voz de hombre · turno \+ consultorio$/)
})

// ---------- La frase por piezas de cada ala (pantalla nueva) ----------

test('los botones "+" ofrecen solo las piezas que faltan, en el orden de siempre', async () => {
  const { piezasQueFaltan } = await import('@/lib/turnos/ajustes-de-voz')
  assert.deepEqual(piezasQueFaltan(['especialidad', 'nombre', 'consultorio']), ['codigo', 'servicio', 'medico', 'programa'])
  assert.deepEqual(piezasQueFaltan(['nombre', 'codigo', 'consultorio', 'servicio', 'medico', 'programa', 'especialidad']), [])
})

test('usar en odontologia la frase de consulta externa copia las piezas, no la frase del consultorio', async () => {
  const { conLaMismaFraseEnOdontologia } = await import('@/lib/turnos/ajustes-de-voz')
  const { conPiezasDelAla, piezasDelAla } = await import('@/lib/turnos/voz-del-llamado')
  const voz = conLaMismaFraseEnOdontologia(conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['consultorio', 'nombre', 'especialidad']))
  assert.deepEqual(piezasDelAla(voz, 'odontologia'), ['consultorio', 'nombre', 'especialidad'])
  assert.equal(voz.plantillaOdontologia, VOZ_INICIAL.plantillaOdontologia)
})

test('"Escuchar" de cada ala usa el ejemplo de su ala; un ala desconocida cae a consulta externa', async () => {
  const { vistaPreviaDelAla, alaDeLaPrueba } = await import('@/lib/turnos/ajustes-de-voz')
  assert.equal(vistaPreviaDelAla(VOZ_INICIAL, 'odontologia'), 'María López, consultorio número 2, odontología.')
  assert.equal(vistaPreviaDelAla(VOZ_INICIAL, 'consultaExterna'), 'María López, consultorio número 3.')
  assert.equal(alaDeLaPrueba('odontologia'), 'odontologia')
  assert.equal(alaDeLaPrueba(null), 'consultaExterna')
  assert.equal(alaDeLaPrueba('cualquiera'), 'consultaExterna')
})

test('"Cómo se dice el nombre" se habilita si alguna ala dice el nombre', async () => {
  const { algunaAlaDice, conPiezasDelAla } = await import('@/lib/turnos/voz-del-llamado')
  const voz = conPiezasDelAla(conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['codigo']), 'odontologia', ['nombre'])
  assert.equal(algunaAlaDice({ ...voz, activa: false }, 'nombre'), true)
  assert.equal(algunaAlaDice(voz, 'medico'), false)
})

test('al quitar una pieza, el foco va a la que ocupa su lugar, o a la anterior si era la ultima', async () => {
  const { vecinaTrasQuitar } = await import('@/lib/turnos/ajustes-de-voz')
  assert.equal(vecinaTrasQuitar(['nombre', 'consultorio', 'medico'], 'consultorio'), 'medico')
  assert.equal(vecinaTrasQuitar(['nombre', 'consultorio', 'medico'], 'medico'), 'consultorio')
  assert.equal(vecinaTrasQuitar(['nombre'], 'nombre'), null)
  assert.equal(vecinaTrasQuitar(['nombre'], 'codigo'), null)
})
