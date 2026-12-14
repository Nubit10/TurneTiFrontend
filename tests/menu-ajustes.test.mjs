// Ajustes como lugar central de la configuracion general (pedido del hospital,
// oct. 2026). La pantalla de la sala y los televisores salen del menu
// principal y se abren en una ventana dentro de Ajustes, pero SUS LLAVES DE
// PERMISO NO CAMBIAN: quien hoy las tiene, las sigue teniendo.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { seccionesDelMenu, puedeVerSeccion, seccionesRepartibles, primeraRutaPermitida, destinoEnAjustes } =
  await import('@/lib/permissions/rutas')

const hrefsDelMenu = (...args) => seccionesDelMenu(...args).map((seccion) => seccion.href)

test('el menu del administrador ya no muestra Pantalla ni Televisores, y si Ajustes', () => {
  const menu = hrefsDelMenu('ADMINISTRADOR', null)
  assert.ok(!menu.includes('/admin/pantalla'))
  assert.ok(!menu.includes('/admin/pantallas'))
  assert.ok(menu.includes('/admin/ajustes'))
  assert.ok(menu.includes('/admin/servicios'))
  assert.ok(menu.includes('/admin/pines'))
  assert.ok(menu.includes('/admin/profesionales'))
})

test('los permisos de pantalla y televisores siguen igual', () => {
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/pantalla'), true)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/pantallas'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/pantalla'], '/admin/pantalla'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/pantallas'], '/admin/pantallas'), false, 'televisores sigue siendo solo del administrador')
  assert.ok(seccionesRepartibles.some((s) => s.href === '/admin/pantalla'), 'Usuarios la sigue pudiendo dar')
})

test('un operador con Pantalla y sin Ajustes la sigue viendo en su menu y entra por su ruta', () => {
  const secciones = ['/operador/admisiones', '/admin/pantalla']
  assert.ok(hrefsDelMenu('ADMISIONISTA', secciones).includes('/admin/pantalla'))
  assert.equal(destinoEnAjustes({ rol: 'ADMISIONISTA', secciones }, '/admin/pantalla'), null)
  assert.equal(primeraRutaPermitida('ADMISIONISTA', ['/admin/pantalla']), '/admin/pantalla', 'sin bucle de redirecciones')
})

test('las direcciones viejas llevan al administrador a su parte de Ajustes > Sala de espera', () => {
  const admin = { rol: 'ADMINISTRADOR', secciones: null }
  assert.equal(destinoEnAjustes(admin, '/admin/pantalla'), '/admin/ajustes?seccion=sala&parte=sonido')
  assert.equal(destinoEnAjustes(admin, '/admin/pantallas'), '/admin/ajustes?seccion=sala&parte=televisores')
  assert.equal(destinoEnAjustes(admin, '/admin/servicios'), null, 'lo que tiene menu propio no se mueve')
})

test('Ajustes ya no ofrece servicios, PIN de medicos ni profesionales: se gestionan en su menu', () => {
  // Nombrar la seccion con el nombre que le puso el hospital (`nombreDeSeccion`)
  // no es enlazarla: esas lecturas se quitan antes de buscar.
  const fuente = readFileSync(new URL('../app/admin/ajustes/AjustesClient.tsx', import.meta.url), 'utf8').replace(
    /nombreDeSeccion\('[^']*'/g,
    'nombreDeSeccion(',
  )
  for (const href of ['/admin/servicios', '/admin/pines', '/admin/profesionales', '/admin/pantalla']) {
    assert.ok(!fuente.includes(`'${href}'`) && !fuente.includes(`"${href}"`), `Ajustes no enlaza a ${href}`)
  }
})
