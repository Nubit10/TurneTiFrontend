import assert from 'node:assert/strict'
import test from 'node:test'

const { administradores, cambiarQuienAdministra, dondeFallo, problemaDeLasSedes, quitarSede, sedeNueva } = await import('@/lib/plataforma/cliente-nuevo')
const { enLista, televisoresDeLaSede } = await import('@/lib/plataforma/textos')
const { mensajeDeLaApi } = await import('@/lib/api/cliente')

const persona = (nombre, usuario = null) => ({ nombre, usuario, password: 'clave-larga' })
const sede = (id, nombre, cuenta, laDe = null) => ({ ...sedeNueva(id, cuenta, laDe), nombre })
/** La dueña no administra nada. Ana lleva la principal y Sur; Luis, Norte y Centro. */
const DUENA = persona('Rosa Díaz')
const CUATRO = [sede(1, '', persona('Ana Pérez')), sede(2, 'Sede Sur', persona(''), 1), sede(3, 'Sede Norte', persona('Luis Mora')), sede(4, 'Sede Centro', persona(''), 3)]

test('la sede principal siempre tiene su administrador', () => {
  assert.deepEqual(administradores([CUATRO[0]]).map((p) => [p.cuenta.nombre, p.sedes]), [['Ana Pérez', [0]]])
})

test('una sede adicional la lleva la misma persona de la principal u otra, y cada quien solo las suyas', () => {
  assert.deepEqual(administradores(CUATRO).map((p) => [p.cuenta.nombre, p.sedes]), [['Ana Pérez', [0, 1]], ['Luis Mora', [2, 3]]])
})

test('al quitar una sede, o dársela a otro, no se pierde la persona que tambien llevaba otra', () => {
  const sedes = [sede(1, 'Uno', persona('Ana')), sede(2, 'Dos', persona('Luis')), sede(3, 'Tres', persona(''), 2), sede(4, 'Cuatro', persona(''), 2)]
  const quedan = quitarSede(sedes, 2)
  assert.deepEqual(quedan.map((s) => [s.id, s.cuenta.nombre, s.laDe]), [[1, 'Ana', null], [3, 'Luis', null], [4, '', 3]])
  assert.deepEqual(administradores(quedan).map((p) => p.sedes), [[0], [1, 2]])
  const deAna = cambiarQuienAdministra(sedes, 2, 1)
  assert.deepEqual(deAna.map((s) => s.laDe), [null, 1, null, 3])
  assert.deepEqual(administradores(deAna).map((p) => [p.cuenta.nombre, p.sedes]), [['Ana', [0, 1]], ['Luis', [2, 3]]])
  assert.equal(cambiarQuienAdministra(deAna, 2, null)[1].laDe, null)
})

test('dos sedes o dos usuarios iguales se dicen antes de seguir', () => {
  assert.equal(problemaDeLasSedes(CUATRO, 'IPS Vida', DUENA), null)
  const conElDeLaInstitucion = [CUATRO[0], sede(2, 'ips  VÍDA', persona('Luis Mora'))]
  assert.equal(problemaDeLasSedes(conElDeLaInstitucion, 'IPS Vida', DUENA).campo, 'sites.1.name')
  const mismoUsuario = [CUATRO[0], CUATRO[1], sede(3, 'Sede Norte', persona('Ana María', 'Ana.Perez'))]
  assert.equal(problemaDeLasSedes(mismoUsuario, 'IPS Vida', DUENA).campo, 'admins.2.username')
  // La cuenta que no se va a crear no estorba: esa sede la lleva Ana.
  assert.equal(problemaDeLasSedes(cambiarQuienAdministra(mismoUsuario, 3, 1), 'IPS Vida', DUENA), null)
})

test('el administrador no puede usar el usuario del dueño, aunque sea la misma persona', () => {
  const problema = problemaDeLasSedes([CUATRO[0]], 'IPS Vida', persona('Ana Pérez'))
  assert.equal(problema.campo, 'admins.0.username')
  assert.match(problema.mensaje, /ya es el del dueño/)
})

test('un error del Backend lleva a su paso y a su campo', () => {
  const personas = administradores(CUATRO)
  const donde = (field) => dondeFallo({ field }, 'Mal', personas)
  assert.deepEqual(donde('taxId'), { paso: 1, campo: 'taxId', mensaje: 'Mal' })
  // El dueño se escribe con la institucion; cada administrador, en su sede: el segundo, en la tercera.
  assert.deepEqual(donde('owner.username'), { paso: 1, campo: 'owner.username', mensaje: 'Mal' })
  assert.equal(donde('owner.password').campo, 'owner.password')
  assert.deepEqual(donde('admins.0.username'), { paso: 2, campo: 'admins.0.username', mensaje: 'Mal' })
  assert.deepEqual(donde('admins.1.username'), { paso: 2, campo: 'admins.2.username', mensaje: 'Mal' })
  assert.equal(donde('admins.1.sites').campo, 'admins.2.username')
  assert.equal(donde('planId').paso, 2)
  assert.deepEqual([donde('sites.1.city').paso, donde('sites.1.city').campo], [2, 'sites.1.city'])
  assert.equal(donde('trialEndsOn').paso, 3)
  assert.equal(dondeFallo({ message: 'Sin campo' }, 'Mal', personas), null)
  assert.equal(dondeFallo(null, 'Mal', personas), null)
})

test('el mensaje de un dato anidado se lee sin la ruta que le pone NestJS', () => {
  assert.equal(mensajeDeLaApi({ message: ['admins.1.La contraseña debe tener mínimo 8 caracteres.'] }), 'La contraseña debe tener mínimo 8 caracteres.')
  assert.equal(mensajeDeLaApi({ message: ['admin.El usuario ya existe.', 'Elige un plan.'] }), 'El usuario ya existe. Elige un plan.')
})

test('las sedes y los televisores se dicen con palabras', () => {
  assert.equal(enLista(['Norte']), 'Norte')
  assert.equal(enLista(['Norte', 'Sur', 'Centro']), 'Norte, Sur y Centro')
  assert.equal(televisoresDeLaSede(3, 0), '3 incluidos')
  assert.equal(televisoresDeLaSede(1, 2), '1 incluido + 2 adicionales')
  assert.equal(televisoresDeLaSede(null, 2), 'Sin tope de televisores')
})
