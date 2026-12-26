// A donde entra quien administra varias sedes, y su menu (SPEC-79).
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { destinoDeLaCuenta, pasoTrasEntrar, rutaInicialPorRol } = await import('@/lib/auth-routing')
const { buscarSedes, inicialesDeLaSede } = await import('@/lib/plataforma/mis-sedes')
const { usuarioDesdeBackend } = await import('@/lib/usuarios/backend')

const VARIAS = { rol: 'ADMINISTRADOR', secciones: null, llevaVariasSedes: true }
const UNA = { ...VARIAS, llevaVariasSedes: false }

test('quien administra varias sedes entra a «Inicio»; con una sola, directo a sus turnos', () => {
  assert.equal(rutaInicialPorRol('ADMINISTRADOR', null, true), '/admin/sedes')
  assert.equal(rutaInicialPorRol('ADMINISTRADOR', null), '/admin/turnos')
  assert.equal(destinoDeLaCuenta(VARIAS, null), '/admin/sedes')
  assert.equal(destinoDeLaCuenta(UNA, null), '/admin/turnos')
  assert.equal(destinoDeLaCuenta(null, '/admin/citas'), '/auth/login')
})

test('con la sesion vencida no vuelve a la pantalla de una sede, que podria ser de otra', () => {
  assert.equal(destinoDeLaCuenta(VARIAS, '/admin/citas?fecha=2026-12-26'), '/admin/sedes')
  assert.equal(destinoDeLaCuenta(VARIAS, '/soporte?ticket=1'), '/admin/sedes')
  assert.equal(destinoDeLaCuenta(VARIAS, '/admin/plan'), '/admin/plan')
  assert.equal(destinoDeLaCuenta(UNA, '/admin/citas?fecha=2026-12-26'), '/admin/citas?fecha=2026-12-26')
})

test('el QR de un televisor si se conserva: esa pantalla pregunta la sede', () => {
  assert.equal(destinoDeLaCuenta(VARIAS, '/televisores/vincular?codigo=482193'), '/televisores/vincular?codigo=482193')
})

test('el destino pedido viaja al paso que lee la cuenta, y uno ajeno no', () => {
  assert.equal(pasoTrasEntrar(null, 'https://turnetix.com'), '/auth/redirect')
  assert.equal(pasoTrasEntrar('/admin/citas?x=1', 'https://turnetix.com'), '/auth/redirect?volverA=%2Fadmin%2Fcitas%3Fx%3D1')
  assert.equal(pasoTrasEntrar('//evil.com', 'https://turnetix.com'), '/auth/redirect')
  assert.equal(destinoDeLaCuenta(UNA, '//evil.com'), '/admin/turnos')
  assert.equal(destinoDeLaCuenta(UNA, '/auth/redirect?volverA=/x'), '/admin/turnos')
})

test('el buscador encuentra por nombre o municipio, sin tildes', () => {
  const sedes = [{ name: 'Sede Norte', city: 'Cereté' }, { name: 'Sede Sur', city: 'Montería' }]
  assert.deepEqual(buscarSedes(sedes, 'cerete').map((s) => s.name), ['Sede Norte'])
  assert.deepEqual(buscarSedes(sedes, 'SEDE mont').map((s) => s.name), ['Sede Sur'])
  assert.equal(buscarSedes(sedes, ' ').length, 2)
  assert.equal(inicialesDeLaSede('Sede Norte'), 'SN')
  assert.equal(inicialesDeLaSede('Principal'), 'PR')
})

test('en Usuarios se sabe quien lleva varias sedes y si su cuenta se puede cambiar', () => {
  const fila = { id: 'u1', username: 'ana', role: 'ADMIN', managesSites: true, canEdit: false }
  assert.deepEqual([usuarioDesdeBackend(fila).llevaVariasSedes, usuarioDesdeBackend(fila).sePuedeCambiar], [true, false])
  assert.equal(usuarioDesdeBackend({ id: 'u2', username: 'eva', role: 'ADMIN' }).sePuedeCambiar, true)
})

test('el dueño entra siempre a «Mi plan»: no administra ninguna sede ni sale en Usuarios', async () => {
  const { rolDelBackend } = await import('@/lib/backend/adaptador-ingreso')
  const { PAGINA_DE_MI_PLAN, primeraRutaPermitida, secciones, puedeVerSeccion, sinMenuLateral } = await import('@/lib/permissions/rutas')
  const rol = rolDelBackend('OWNER')
  assert.equal(rol, 'DUENO')
  assert.equal(destinoDeLaCuenta({ rol }, null), PAGINA_DE_MI_PLAN)
  assert.equal(destinoDeLaCuenta({ rol }, '/admin/usuarios'), PAGINA_DE_MI_PLAN)
  assert.equal(primeraRutaPermitida(rol, ['/admin/citas']), PAGINA_DE_MI_PLAN)
  assert.equal(secciones.some((s) => puedeVerSeccion(rol, [s.href], s.href, true, true)), false)
  assert.equal(sinMenuLateral(rol), true)
  assert.equal(usuarioDesdeBackend({ id: 'u1', username: 'rosa', role: 'OWNER' }), null)
})
