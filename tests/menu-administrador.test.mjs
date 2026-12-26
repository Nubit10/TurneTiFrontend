// Orden del menu lateral del administrador (pedido del hospital, nov. 2026):
// Operacion, Administracion, Seguridad, Informes y registros y Sistema, en ese
// orden y con esas secciones. El menu del operador no cambia.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import config from '../next.config.js'

const { seccionesDelMenu, seccionesDeLaBarra, sinMenuLateral, agruparSecciones, primeraRutaPermitida, puedeVerSeccion, secciones, seccionesRepartibles } = await import(
  '@/lib/permissions/rutas'
)
const { rutaInicialPorRol } = await import('@/lib/auth-routing')
const { nombreDeSeccion } = await import('@/lib/permissions/nombres-secciones')

const menuAgrupado = (...args) =>
  agruparSecciones(seccionesDelMenu(...args)).map(({ grupo, items }) => ({ grupo, items: items.map((s) => s.label) }))

test('el menu del administrador sale en los seis grupos pedidos, en orden', () => {
  assert.deepEqual(menuAgrupado('ADMINISTRADOR', null), [
    { grupo: 'Operación', items: ['Turnos en curso', 'Citas'] },
    // SPEC-77: registrar a quien llega. SPEC-32: las filas por orden de llegada. Las tiene siempre.
    { grupo: 'Atención', items: ['Admisión', 'Turnos por servicio'] },
    { grupo: 'Administración', items: ['Servicios', 'Consultorios', 'Ventanillas', 'Profesionales', 'Usuarios'] },
    { grupo: 'Seguridad', items: ['PIN de médicos', 'Equipos bloqueados'] },
    { grupo: 'Informes y registros', items: ['Reportes', 'Historial de turnos', 'Estadísticas'] },
    { grupo: 'Sistema', items: ['Ajustes', 'Integraciones'] },
  ])
})

test('el usuario de prueba ve la simulacion como grupo propio, despues de Sistema', () => {
  const grupos = menuAgrupado('ADMINISTRADOR', null, true).map(({ grupo }) => grupo)
  assert.deepEqual(grupos.slice(grupos.indexOf('Sistema'), grupos.indexOf('Sistema') + 2), ['Sistema', 'Pruebas'])
})

test('el administrador sigue entrando por Turnos en curso', () => {
  assert.equal(primeraRutaPermitida('ADMINISTRADOR', null), '/admin/turnos')
  assert.equal(rutaInicialPorRol('ADMINISTRADOR', null), '/admin/turnos')
})

test('SPEC-77: Admisión es del portero y del administrador; a la admisionista hay que darsela', () => {
  assert.equal(puedeVerSeccion('PORTERO', null, '/operador/admision'), true)
  assert.equal(puedeVerSeccion('ADMINISTRADOR', null, '/operador/admision'), true)
  assert.equal(puedeVerSeccion('ADMISIONISTA', null, '/operador/admision'), false)
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/operador/admision'], '/operador/admision'), true)
  // Las ventanillas se arman solo con el administrador, aunque otra cuenta las tenga en su lista.
  assert.equal(puedeVerSeccion('ADMISIONISTA', ['/admin/ventanillas'], '/admin/ventanillas'), false)
  assert.equal(puedeVerSeccion('PORTERO', ['/admin/ventanillas'], '/admin/ventanillas'), false)
})

test('SPEC-77: cada direccion vieja lleva a una pantalla del menu, sin encadenar', async () => {
  const viejas = await config.redirects()
  const nuevas = new Set(secciones.map((s) => s.href))
  for (const { source, destination } of viejas) {
    assert.ok(nuevas.has(destination), `${destination} no es una pantalla`)
    assert.ok(!nuevas.has(source), `${source} sigue en uso`)
  }
  assert.equal(viejas.length, 6)
})

test('SPEC-77: cada pantalla del menu tiene su pagina', () => {
  for (const { href, esAccion } of secciones) {
    if (!esAccion) assert.ok(existsSync(new URL(`../app${href}/page.tsx`, import.meta.url)), `falta app${href}/page.tsx`)
  }
})

test('un operador con secciones de administracion entra por la primera del menu', () => {
  assert.equal(primeraRutaPermitida('ADMISIONISTA', ['/admin/historial', '/admin/usuarios']), '/admin/usuarios')
})

test('el menu de la admisionista conserva su grupo y su orden (Atención primero, SPEC-39)', () => {
  assert.deepEqual(
    seccionesDelMenu('ADMISIONISTA', null).map((s) => s.href),
    ['/operador/atencion', '/operador/agenda', '/operador/llegada', '/operador/pantalla'],
  )
  assert.deepEqual(menuAgrupado('ADMISIONISTA', null).map(({ grupo }) => grupo), ['Atención'])
  // El portero solo registra personas.
  assert.deepEqual(seccionesDelMenu('PORTERO', null).map((s) => s.href), ['/operador/admision'])
})

test('SPEC-57: quien opera no tiene menu lateral; el resto lo conserva', () => {
  assert.equal(sinMenuLateral('ADMISIONISTA'), true)
  assert.equal(sinMenuLateral('PORTERO'), true)
  assert.equal(sinMenuLateral('ADMINISTRADOR'), false)
  assert.equal(sinMenuLateral('PLATAFORMA'), false)
})

test('SPEC-57: la barra de arriba trae TODAS las pantallas de la cuenta, primero las de Atención', () => {
  const barra = (...args) => seccionesDeLaBarra(...args).map((s) => s.label)
  const lasDos = ['/operador/atencion', '/operador/admision', '/acciones/admisiones-en-cualquier-orden']
  assert.deepEqual(barra('ADMISIONISTA', lasDos), ['Admisión', 'Atención'])
  assert.deepEqual(barra('PORTERO', null), ['Admisión'])
  assert.deepEqual(barra('ADMISIONISTA', null), ['Atención', 'Agenda de citas', 'Registro de llegada', 'Abrir pantalla'])
  // Sin menu lateral, lo que no salga aqui no se puede abrir.
  assert.deepEqual(barra('ADMISIONISTA', [...lasDos, '/admin/reportes', '/operador/agenda']), ['Admisión', 'Atención', 'Agenda de citas', 'Reportes'])
  assert.equal(primeraRutaPermitida('ADMISIONISTA', lasDos), '/operador/atencion', 'sigue entrando a su ventanilla')
})

test('un nombre personalizado manda sobre la etiqueta nueva', () => {
  assert.equal(nombreDeSeccion('/admin/consultorios', {}), 'Consultorios')
  assert.equal(nombreDeSeccion('/admin/consultorios', { '/admin/consultorios': 'Ventanillas' }), 'Ventanillas')
})

test('Usuarios agrupa los permisos con los grupos nuevos', () => {
  const grupos = agruparSecciones(seccionesRepartibles).map(({ grupo }) => grupo)
  assert.deepEqual(grupos, ['Operación', 'Administración', 'Seguridad', 'Informes y registros', 'Sistema', 'Atención', 'Permisos especiales'])
})
