/**
 * SPEC-65: los permisos de una admisionista en Usuarios. «Atención» se responde
 * como «¿atiende en una ventanilla?», y lo que depende de otra pantalla no se
 * queda encendido sin ella.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { atiendeEnVentanilla, conPermiso, conVentanilla, pantallasEncendidas, permisosDeLaFicha } = await import('@/lib/usuarios/permisos')
const { ACCION_ADMISIONES_EN_CUALQUIER_ORDEN, ACCION_CAMBIAR_PROFESIONAL, ACCION_GESTIONAR_PINES, SECCION_ADMISIONES, seccionesRepartibles } = await import(
  '@/lib/permissions/rutas'
)
const { cuerpoDeMiCuenta } = await import('@/lib/usuarios/backend')
const { admisionistasActivas } = await import('@/lib/admisiones/modulos')

const LLEGADA = '/operador/admisiones'
const AGENDA = '/operador/agenda'

test('sin ventanilla queda con los consultorios y pierde el orden de llamado', () => {
  const antes = [SECCION_ADMISIONES, AGENDA, ACCION_ADMISIONES_EN_CUALQUIER_ORDEN]
  const sin = conVentanilla(antes, false)
  assert.equal(atiendeEnVentanilla(sin), false)
  assert.equal(sin.includes(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN), false)
  assert.ok(sin.includes(LLEGADA), 'sin ventanilla necesita registrar la llegada')
  assert.ok(sin.includes(AGENDA))
  assert.equal(atiendeEnVentanilla(conVentanilla(sin, true)), true)
})

test('una accion no se queda encendida sin la pantalla donde se usa', () => {
  const con = conPermiso([], ACCION_CAMBIAR_PROFESIONAL, true)
  assert.ok(con.includes(AGENDA), 'encenderla enciende la agenda')
  assert.equal(conPermiso(con, AGENDA, false).includes(ACCION_CAMBIAR_PROFESIONAL), false)
  const enLasDos = conPermiso(con, '/admin/citas', true)
  assert.ok(conPermiso(enLasDos, AGENDA, false).includes(ACCION_CAMBIAR_PROFESIONAL), 'le queda Citas')
  assert.deepEqual(conPermiso(conPermiso([], ACCION_GESTIONAR_PINES, true), '/admin/pines', false), [])
})

test('la ficha numera los permisos una sola vez y no repite la ventanilla', () => {
  const { diarios, adicionales } = permisosDeLaFicha(seccionesRepartibles, seccionesRepartibles.map((s) => s.href))
  const todos = [...diarios, ...adicionales]
  assert.deepEqual(todos.map((p) => p.numero), todos.map((_, i) => i + 1))
  const pintadas = todos.flatMap((p) => [p.seccion.href, ...p.extras.map((e) => e.href)])
  assert.equal(new Set(pintadas).size, pintadas.length)
  const enDondeAtiende = new Set([SECCION_ADMISIONES, ACCION_ADMISIONES_EN_CUALQUIER_ORDEN])
  assert.deepEqual([...pintadas].sort(), seccionesRepartibles.map((s) => s.href).filter((h) => !enDondeAtiende.has(h)).sort(), 'no se pierde ninguno')
  for (const { seccion, extras } of todos) for (const s of [seccion, ...extras]) assert.ok(s.descripcion, `${s.label} dice para que sirve`)
})

test('quien no es administrador solo ve lo que puede dar', () => {
  const { diarios, adicionales } = permisosDeLaFicha(seccionesRepartibles.filter((s) => s.href === AGENDA), [AGENDA])
  assert.deepEqual(diarios.map((p) => [p.numero, p.seccion.href, p.extras.length]), [[1, AGENDA, 0]])
  assert.deepEqual(adicionales, [])
})

test('lo que depende de otro permiso sale debajo del que este encendido', () => {
  const debajoDe = (marcadas) => {
    const { diarios, adicionales } = permisosDeLaFicha(seccionesRepartibles, marcadas)
    return [...diarios, ...adicionales].filter((p) => p.extras.some((e) => e.href === ACCION_CAMBIAR_PROFESIONAL)).map((p) => p.seccion.href)
  }
  assert.deepEqual(debajoDe([]), [])
  assert.deepEqual(debajoDe(['/admin/citas']), ['/admin/citas'])
  assert.deepEqual(debajoDe(['/admin/citas', AGENDA]), [AGENDA])
})

test('una llave de accion no cuenta como pantalla', () => {
  assert.equal(pantallasEncendidas([AGENDA, ACCION_CAMBIAR_PROFESIONAL]), 1)
  assert.equal(pantallasEncendidas([ACCION_CAMBIAR_PROFESIONAL]), 0)
})

test('la cuenta propia solo manda sus datos y la contraseña actual con la nueva', () => {
  const datos = { nombre: ' Ana ', usuario: ' ana ', area: '', password: '', passwordActual: '' }
  assert.deepEqual(cuerpoDeMiCuenta(datos), { fullName: 'Ana', username: 'ana', area: null })
  assert.deepEqual(cuerpoDeMiCuenta({ ...datos, password: 'la-nueva-1', passwordActual: 'la-de-antes' }), {
    fullName: 'Ana',
    username: 'ana',
    area: null,
    password: 'la-nueva-1',
    currentPassword: 'la-de-antes',
  })
})

test('en Ventanillas no se ofrece a quien solo trabaja con los consultorios', () => {
  const cuenta = (id, extra = {}) => ({ id, nombre: id, rol: 'ADMISIONISTA', activo: true, ...extra })
  const lista = [cuenta('a'), cuenta('b', { secciones: [LLEGADA] }), cuenta('c', { secciones: [SECCION_ADMISIONES] }), cuenta('d', { activo: false })]
  assert.deepEqual(admisionistasActivas(lista).map((u) => u.id), ['a', 'c'])
})
