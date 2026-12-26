// Permisos por seccion: el administrador ve todo y a un operador se le puede
// recortar el menu o darle secciones sueltas de administracion, sin volverlo
// administrador (ver `lib/permissions/rutas.ts`).
import assert from 'node:assert/strict'
import test from 'node:test'

const { secciones, seccionesDelRol, puedeVerSeccion, primeraRutaPermitida } = await import(
  '@/lib/permissions/rutas'
)

test('sin lista explicita, cada rol ve exactamente las secciones de su rol', () => {
  // El operador no entra a administracion por defecto...
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador/llegada'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/usuarios'), false)

  // ...y el administrador no hereda las pantallas de operador.
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/usuarios'), true)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/operador/llegada'), false)
})

test('una lista explicita manda sobre el rol, en ambos sentidos', () => {
  const soloLlegadas = ['/operador/llegada']

  assert.equal(puedeVerSeccion('ADMISIONISTA', soloLlegadas, '/operador/llegada'), true)
  // Le recortaron el resto de su propio menu.
  assert.equal(puedeVerSeccion('ADMISIONISTA', soloLlegadas, '/operador/agenda'), false)
})

test('a un operador se le puede dar una seccion de administracion', () => {
  const conCitas = ['/operador/llegada', '/admin/citas']

  assert.equal(puedeVerSeccion('ADMISIONISTA', conCitas, '/admin/citas'), true)
  // Pero solo esa: no se le abre el resto de administracion.
  assert.equal(puedeVerSeccion('ADMISIONISTA', conCitas, '/admin/usuarios'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', conCitas, '/admin/servicios'), false)
})

test('una seccion retirada del catalogo no la ve nadie, ni el administrador', () => {
  // Historico y Llamado de turnos se borraron (SPEC-52); una cuenta vieja puede conservar la llave.
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/historico'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador/historico'), false)
  // El operador no pasa turnos: eso lo hace cada medico desde su consultorio.
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador'), false)
  // Ni siquiera nombrandola a mano en la lista del usuario.
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/historico'], '/admin/historico'), true)
  assert.equal(primeraRutaPermitida('ADMISIONISTA', ['/admin/historico']), '/auth/login')
})

test('reportes volvio al menu del administrador', () => {
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/reportes'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/reportes'), false)
})

test('la lista vacia deja al usuario sin ninguna seccion', () => {
  assert.equal(puedeVerSeccion('ADMISIONISTA', [], '/operador/llegada'), false)
  assert.equal(primeraRutaPermitida('ADMISIONISTA', []), '/auth/login')
})

test('la ruta de entrada respeta el orden del menu, no el orden de la lista', () => {
  // Aunque se marcaron al reves, entra por la primera del menu.
  const ruta = primeraRutaPermitida('ADMISIONISTA', ['/operador/llegada', '/operador/agenda'])
  assert.equal(ruta, '/operador/agenda')
})

test('la entrada de un operador con solo una seccion de admin es esa seccion', () => {
  assert.equal(primeraRutaPermitida('ADMISIONISTA', ['/admin/citas']), '/admin/citas')
})

test('por defecto cada rol entra a su primera seccion', () => {
  assert.equal(primeraRutaPermitida('ADMINISTRADOR', null), '/admin/turnos')
  assert.equal(primeraRutaPermitida('ADMISIONISTA', null), '/operador/atencion')
  assert.equal(primeraRutaPermitida('PORTERO', null), '/operador/admision')
})

test('el catalogo no tiene hrefs repetidos', () => {
  const hrefs = secciones.map((s) => s.href)
  assert.equal(new Set(hrefs).size, hrefs.length)
})

test('cada rol tiene al menos una seccion propia', () => {
  assert.ok(seccionesDelRol('ADMINISTRADOR').length > 0)
  assert.ok(seccionesDelRol('ADMISIONISTA').length > 0)
})

test('la simulacion solo la ve el usuario de prueba, y no se reparte desde Usuarios', async () => {
  const { puedeVerSeccion, seccionesRepartibles } = await import('@/lib/permissions/rutas')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/simulacion'), false, 'el administrador real no la ve')
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/simulacion'], '/admin/simulacion'), false, 'ni dandosela a mano')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/simulacion', true), true, 'el usuario de prueba si')
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/simulacion', true), false, 'es del administrador: a otro rol no se la abre la lista')
  assert.ok(!seccionesRepartibles.some((s) => s.href === '/admin/simulacion'))
  // Lo demas del administrador no cambia.
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/usuarios'), true)
})

test('Ajustes es solo del administrador: ni marcandosela a un operador, y no se reparte desde Usuarios', async () => {
  const { puedeVerSeccion, seccionesRepartibles } = await import('@/lib/permissions/rutas')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/ajustes'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/admin/ajustes'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/ajustes', '/admin/pantalla'], '/admin/ajustes'), false, 'una lista vieja no basta')
  assert.ok(!seccionesRepartibles.some((s) => s.href === '/admin/ajustes'))
  // "Pantalla" (abrir el televisor y el volumen) se sigue pudiendo dar.
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/pantalla'], '/admin/pantalla'), true)
})

test('los enlaces de consultorio se retiraron: no hay seccion de enlaces y "PIN de medicos" se ve siempre', async () => {
  const { puedeVerSeccion, seccionDelModo, secciones, seccionesRepartibles } = await import('@/lib/permissions/rutas')
  assert.ok(!secciones.some((s) => s.href === '/admin/enlaces'))
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/admin/enlaces'), false, 'nadie entra a la pantalla retirada')
  assert.ok(!seccionesRepartibles.some((s) => s.href === '/admin/enlaces'))
  for (const modo of ['PIN', 'ENLACE', 'AMBOS', undefined]) {
    assert.equal(seccionDelModo('/admin/pines', modo), true, `PIN de medicos visible con ${modo}`)
  }
})

test('el fondo y los demas ajustes solo los cambia quien entra a Ajustes, aunque el operador tenga Pantalla', async () => {
  const { puedeCambiarAjustes } = await import('@/lib/permissions/rutas')
  assert.equal(puedeCambiarAjustes({ rol: 'ADMINISTRADOR', secciones: null }), true)
  assert.equal(puedeCambiarAjustes({ rol: 'ADMISIONISTA', secciones: ['/admin/pantalla'] }), false)
  assert.equal(puedeCambiarAjustes({ rol: 'ADMISIONISTA', secciones: ['/admin/pantalla', '/admin/ajustes'] }), false)
})

// --- Llaves de accion (fase 3a): no son secciones del menu ---

test('cambiar paciente de profesional: el administrador siempre; el operador solo con la llave', async () => {
  const { ACCION_CAMBIAR_PROFESIONAL, puedeHacerAccion } = await import('@/lib/permissions/rutas')

  assert.equal(puedeHacerAccion({ rol: 'ADMINISTRADOR', secciones: null }, ACCION_CAMBIAR_PROFESIONAL), true)
  assert.equal(puedeHacerAccion({ rol: 'ADMINISTRADOR', secciones: ['/admin/citas'] }, ACCION_CAMBIAR_PROFESIONAL), true)
  assert.equal(puedeHacerAccion({ rol: 'ADMISIONISTA', secciones: null }, ACCION_CAMBIAR_PROFESIONAL), false)
  assert.equal(puedeHacerAccion({ rol: 'ADMISIONISTA', secciones: ['/operador/agenda'] }, ACCION_CAMBIAR_PROFESIONAL), false)
  assert.equal(
    puedeHacerAccion({ rol: 'ADMISIONISTA', secciones: ['/operador/agenda', ACCION_CAMBIAR_PROFESIONAL] }, ACCION_CAMBIAR_PROFESIONAL),
    true,
  )
})

test('una llave de accion se reparte desde Usuarios pero no sale en el menu ni es pantalla de entrada', async () => {
  const { ACCION_CAMBIAR_PROFESIONAL, seccionesRepartibles, seccionesDelMenu } = await import('@/lib/permissions/rutas')

  assert.ok(seccionesRepartibles.some((s) => s.href === ACCION_CAMBIAR_PROFESIONAL))
  assert.equal(seccionesDelMenu('ADMINISTRADOR', null).some((s) => s.href === ACCION_CAMBIAR_PROFESIONAL), false)
  assert.equal(primeraRutaPermitida('ADMISIONISTA', [ACCION_CAMBIAR_PROFESIONAL, '/operador/agenda']), '/operador/agenda')
})

test('el «Inicio» de las sedes es solo de quien administra varias: ni una lista vieja ni otro rol lo abren (SPEC-79)', async () => {
  const { puedeVerSeccion, SECCION_MIS_SEDES, seccionesDelMenu, seccionesRepartibles } = await import('@/lib/permissions/rutas')
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, SECCION_MIS_SEDES, false, true), true)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, SECCION_MIS_SEDES), false)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', [SECCION_MIS_SEDES], SECCION_MIS_SEDES), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, SECCION_MIS_SEDES, false, true), false)
  assert.equal(seccionesRepartibles.some((s) => s.href === SECCION_MIS_SEDES), false)
  assert.equal(seccionesDelMenu('ADMINISTRADOR').some((s) => s.href === SECCION_MIS_SEDES), false)
})
