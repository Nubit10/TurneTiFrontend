// Orden del menu lateral del administrador (pedido del hospital, nov. 2026):
// Operacion, Administracion, Seguridad, Informes y registros y Sistema, en ese
// orden y con esas secciones. El menu del operador no cambia.
import assert from 'node:assert/strict'
import test from 'node:test'

const { seccionesDelMenu, agruparSecciones, primeraRutaPermitida, seccionesRepartibles } = await import(
  '@/lib/permissions/rutas'
)
const { rutaInicialPorRol } = await import('@/lib/auth-routing')
const { nombreDeSeccion } = await import('@/lib/permissions/nombres-secciones')

const menuAgrupado = (...args) =>
  agruparSecciones(seccionesDelMenu(...args)).map(({ grupo, items }) => ({ grupo, items: items.map((s) => s.label) }))

test('el menu del administrador sale en los cinco grupos pedidos, en orden', () => {
  assert.deepEqual(menuAgrupado('ADMINISTRADOR', null), [
    { grupo: 'Operación', items: ['Turnos en curso', 'Citas'] },
    { grupo: 'Administración', items: ['Servicios', 'Consultorios', 'Profesionales', 'Usuarios'] },
    { grupo: 'Seguridad', items: ['PIN de médicos', 'Equipos bloqueados'] },
    { grupo: 'Informes y registros', items: ['Reportes', 'Historial de turnos'] },
    { grupo: 'Sistema', items: ['Ajustes'] },
  ])
})

test('la cuenta de demostracion ve la simulacion como grupo propio, despues de Sistema', () => {
  const grupos = menuAgrupado('ADMINISTRADOR', null, true).map(({ grupo }) => grupo)
  assert.deepEqual(grupos.slice(-2), ['Sistema', 'Pruebas'])
})

test('el administrador sigue entrando por Turnos en curso', () => {
  assert.equal(primeraRutaPermitida('ADMINISTRADOR', null), '/admin/turnos')
  assert.equal(rutaInicialPorRol('ADMINISTRADOR', null), '/admin/turnos')
})

test('un operador con secciones de administracion entra por la primera del menu', () => {
  assert.equal(primeraRutaPermitida('OPERADOR', ['/admin/historial', '/admin/usuarios']), '/admin/usuarios')
})

test('el menu del operador conserva su grupo y su orden', () => {
  assert.deepEqual(
    seccionesDelMenu('OPERADOR', null).map((s) => s.href),
    ['/operador/agenda', '/operador/admisiones', '/operador/pantalla'],
  )
  assert.deepEqual(menuAgrupado('OPERADOR', null).map(({ grupo }) => grupo), ['Atención'])
})

test('un nombre personalizado manda sobre la etiqueta nueva', () => {
  assert.equal(nombreDeSeccion('/admin/modulos', {}), 'Consultorios')
  assert.equal(nombreDeSeccion('/admin/modulos', { '/admin/modulos': 'Ventanillas' }), 'Ventanillas')
})

test('Usuarios agrupa los permisos con los grupos nuevos', () => {
  const grupos = agruparSecciones(seccionesRepartibles).map(({ grupo }) => grupo)
  assert.deepEqual(grupos, ['Operación', 'Administración', 'Seguridad', 'Informes y registros', 'Sistema', 'Atención', 'Permisos especiales'])
})
