// El login se traduce al Backend real (DigiTurno API): campos en ingles,
// `businessCode` del hospital y roles ADMIN/OPERATOR. Una respuesta que no se
// entiende NO abre sesion.
import assert from 'node:assert/strict'
import test from 'node:test'

const { cuerpoDeIngreso, leerRespuestaDeIngreso, rolDelBackend, vencimientoDelJwt, formaDelCuerpo, debeRenovarElToken } = await import(
  '@/lib/backend/adaptador-ingreso'
)

const AHORA = 1_800_000_000_000

function jwt(carga) {
  const parte = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${parte({ alg: 'HS256' })}.${parte(carga)}.firma`
}

test('el cuerpo lleva SOLO username y password (nada de businessCode)', () => {
  const cuerpo = cuerpoDeIngreso('admin', 'secreta-1')
  assert.deepEqual(cuerpo, { username: 'admin', password: 'secreta-1' })
  assert.deepEqual(Object.keys(cuerpo).sort(), ['password', 'username'])
})

test('roles del Backend se traducen a los del Frontend', () => {
  assert.equal(rolDelBackend('ADMIN'), 'ADMINISTRADOR')
  assert.equal(rolDelBackend('OPERATOR'), 'ADMISIONISTA')
  assert.equal(rolDelBackend('otro'), null)
})

test('respuesta con usuario anidado y vencimiento del JWT', () => {
  const token = jwt({ sub: 'u1', exp: 1_800_003_600 })
  const ingreso = leerRespuestaDeIngreso(
    {
      token,
      user: { id: 'u1', fullName: 'Ana Perez', username: 'ana', role: 'OPERATOR', area: 'Admisiones', sections: ['agenda'] },
    },
    AHORA,
  )
  assert.deepEqual(ingreso, {
    token,
    expiraEn: 1_800_003_600_000,
    usuario: {
      id: 'u1',
      nombre: 'Ana Perez',
      usuario: 'ana',
      rol: 'ADMISIONISTA',
      area: 'Admisiones',
      secciones: ['/operador/agenda'],
      esDemostracion: false,
      negocio: null,
      negocioId: null,
      llevaVariasSedes: false,
    },
  })
})

test('el nombre del negocio llega a la sesion, y el super administrador entra con su propio rol (SPEC-49)', () => {
  const token = jwt({ exp: 1_800_003_600 })
  const deNegocio = leerRespuestaDeIngreso(
    { token, id: 'u1', username: 'ana', role: 'ADMIN', sections: null, business: { id: 'b1', name: 'Clínica Norte', code: 'norte' } },
    AHORA,
  )
  assert.equal(deNegocio.usuario.negocio, 'Clínica Norte')
  const superAdmin = leerRespuestaDeIngreso({ token, id: 'u2', username: 'raiz', role: 'SUPER_ADMIN', sections: null, business: null }, AHORA)
  assert.equal(superAdmin.usuario.rol, 'PLATAFORMA')
  assert.equal(superAdmin.usuario.negocio, null)
})

test('quien administra varias sedes llega marcado, con la sede en la que esta (SPEC-79)', () => {
  const cuerpo = { token: jwt({ exp: 1_800_003_600 }), id: 'u1', username: 'marta', role: 'ADMIN', sections: null, businessId: 'b7', business: { id: 'b7', name: 'Sede Cereté', code: 'c' } }
  const dueno = leerRespuestaDeIngreso({ ...cuerpo, managesSites: true }, AHORA)
  assert.deepEqual([dueno.usuario.llevaVariasSedes, dueno.usuario.negocioId], [true, 'b7'])
  assert.equal(leerRespuestaDeIngreso(cuerpo, AHORA).usuario.llevaVariasSedes, false)
})

test('respuesta del Backend real: usuario plano con expiresAt ISO y negocio', () => {
  const ingreso = leerRespuestaDeIngreso(
    {
      id: 'u9',
      fullName: 'Administrador General',
      username: 'admin',
      role: 'ADMIN',
      sections: null,
      businessId: 'b1',
      business: { id: 'b1', name: 'ESE Hospital San Rafael de Chinu', code: 'hospital-chinu' },
      token: 'jwt-opaco',
      expiresAt: '2027-01-15T12:00:00.000Z',
    },
    AHORA,
  )
  assert.equal(ingreso.token, 'jwt-opaco')
  assert.equal(ingreso.expiraEn, Date.parse('2027-01-15T12:00:00.000Z'))
  assert.equal(ingreso.usuario.rol, 'ADMINISTRADOR')
  assert.equal(ingreso.usuario.nombre, 'Administrador General')
  assert.equal(ingreso.usuario.secciones, null)
})

test('respuesta plana con accessToken y expiresIn', () => {
  const ingreso = leerRespuestaDeIngreso(
    { accessToken: 'opaco', expiresIn: 3600, id: 7, username: 'admin', role: 'ADMIN', sections: null },
    AHORA,
  )
  assert.equal(ingreso.token, 'opaco')
  assert.equal(ingreso.expiraEn, AHORA + 3_600_000)
  assert.equal(ingreso.usuario.id, '7')
  assert.equal(ingreso.usuario.nombre, 'admin')
  assert.equal(ingreso.usuario.rol, 'ADMINISTRADOR')
  assert.equal(ingreso.usuario.secciones, null)
})

test('sin token, sin rol conocido o sin vencimiento: no hay sesion', () => {
  assert.equal(leerRespuestaDeIngreso({ user: { id: 'u1', username: 'a', role: 'ADMIN' } }, AHORA), null)
  assert.equal(leerRespuestaDeIngreso({ token: jwt({ exp: 1 }), user: { id: 'u1', username: 'a', role: 'X' } }, AHORA), null)
  assert.equal(leerRespuestaDeIngreso({ token: 'opaco', user: { id: 'u1', username: 'a', role: 'ADMIN' } }, AHORA), null)
  assert.equal(leerRespuestaDeIngreso('texto', AHORA), null)
})

test('JWT malformado no revienta', () => {
  assert.equal(vencimientoDelJwt('no.es.jwt'), null)
  assert.equal(vencimientoDelJwt('opaco'), null)
})

test('la forma del cuerpo lista llaves, nunca valores', () => {
  const forma = formaDelCuerpo({ token: 'SECRETO', user: { id: 1, role: 'ADMIN' } })
  assert.equal(forma, 'token, user{id,role}')
  assert.ok(!forma.includes('SECRETO'))
})

test('se renueva solo en los ultimos 15 minutos del token', () => {
  const min = 60_000
  assert.equal(debeRenovarElToken(AHORA + 60 * min, AHORA), false)
  assert.equal(debeRenovarElToken(AHORA + 14 * min, AHORA), true)
  assert.equal(debeRenovarElToken(AHORA - 1, AHORA), false)
})

test('codigo del negocio, plano o anidado', async () => {
  const { codigoDelNegocio } = await import('@/lib/backend/adaptador-ingreso')
  assert.equal(codigoDelNegocio({ token: 't', business: { code: 'hospital-chinu' } }), 'hospital-chinu')
  assert.equal(codigoDelNegocio({ token: 't', user: { business: { code: 'hospital-chinu' } } }), 'hospital-chinu')
  assert.equal(codigoDelNegocio({ token: 't' }), null)
})

test('las llaves de seccion del Backend se leen como rutas del menu', () => {
  const ingreso = leerRespuestaDeIngreso(
    {
      token: jwt({ sub: 'u2', exp: 1_800_003_600 }),
      user: { id: 'u2', username: 'op', role: 'OPERATOR', sections: ['appointments', 'agenda', 'action:change-professional', 'otra'] },
    },
    AHORA,
  )
  assert.deepEqual(ingreso.usuario.secciones, ['/admin/citas', '/operador/agenda', '/acciones/cambiar-profesional', 'otra'])
})

