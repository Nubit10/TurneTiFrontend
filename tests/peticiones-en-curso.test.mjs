// LA PANTALLA NO SE RECARGA SOLA A MITAD DE UNA PETICION.
//
// El aviso de version espera a que no haya peticiones en curso. `pedir` las
// anota solo; las que usan `fetch` directo (subir el logo o un fondo a
// Cloudinary, vincular el televisor con PIN, entrar con contraseña) tienen
// que anotarse a mano, o una recarga corta la subida o el ingreso a medias.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const { anotarInicioDePeticion, conPeticionEnCurso, hayPeticionEnCurso } = await import('@/lib/version/actividad')
const { ingresarConCredenciales } = await import('@/lib/auth-ingreso')

test('una peticion anotada cuenta como en curso hasta que se da por terminada, una sola vez', () => {
  const terminar = anotarInicioDePeticion()
  assert.equal(hayPeticionEnCurso(), true)
  terminar()
  terminar()
  assert.equal(hayPeticionEnCurso(), false)
})

test('conPeticionEnCurso cuenta mientras la tarea corre y suelta aunque falle', async () => {
  let duranteLaTarea = false
  await assert.rejects(
    conPeticionEnCurso(async () => {
      duranteLaTarea = hayPeticionEnCurso()
      throw new Error('sin red')
    }),
  )
  assert.equal(duranteLaTarea, true)
  assert.equal(hayPeticionEnCurso(), false)
})

test('entrar con contraseña cuenta como peticion en curso hasta el final', async () => {
  const vistas = []
  const pedir = async (url) => {
    vistas.push(hayPeticionEnCurso())
    if (url.includes('csrf')) return new Response(JSON.stringify({ csrfToken: 't' }), { status: 200 })
    return new Response(JSON.stringify({ url: 'http://localhost/inicio' }), { status: 200 })
  }
  await ingresarConCredenciales({ email: 'a@b.co', password: 'x' }, pedir)
  assert.ok(vistas.length > 0)
  assert.ok(vistas.every(Boolean))
  assert.equal(hayPeticionEnCurso(), false)
})

// Componentes de React: sin navegador en `node --test`, se revisa la fuente.
const RAIZ = path.resolve(import.meta.dirname, '..')
const COMPONENTES_CON_FETCH_DIRECTO = ['app/admin/ajustes/EditorLogo.tsx', 'app/admin/pantalla/ElegirFondo.tsx', 'app/tv/IngresoConPin.tsx']

for (const archivo of COMPONENTES_CON_FETCH_DIRECTO) {
  test(`${archivo}: su fetch directo se anota como peticion en curso`, () => {
    const fuente = readFileSync(path.join(RAIZ, archivo), 'utf8')
    assert.match(fuente, /fetch\(/)
    assert.match(fuente, /anotarInicioDePeticion\(\)/)
    assert.match(fuente, /finally\s*\{[^}]*terminarPeticion\(\)/)
  })
}
