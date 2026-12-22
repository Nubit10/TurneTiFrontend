// Toda ruta `/api/...` que escribe el Frontend existe en el Backend (SPEC-49).
//
// Por que: al separar el Frontend del monolito quedaron pantallas llamando
// rutas que el Backend nunca tuvo (agendar una cita, cambiar la contrasena...).
// Compilaban, pasaban las pruebas y fallaban con 404 delante del paciente.
//
// `datos/rutas-del-backend.json` sale del Swagger del Backend (`/docs-json`).
// Si el Backend agrega una ruta, se agrega alli; aqui no se inventan.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEL_BACKEND = new Set(
  JSON.parse(readFileSync(join(RAIZ, 'tests/datos/rutas-del-backend.json'), 'utf8')).map((r) => r.split(' ')[1]),
)

/** Las que contesta el propio Frontend, sin pasar por el Backend. */
const PROPIAS = [/^\/api\/auth(\/|$)/, /^\/api\/account\/password$/, /^\/api\/version$/]

/** Codigo retirado que ninguna pantalla abre (SPEC-49, "Lo que queda sin conectar"). */
const RETIRADOS = new Set([
  'app/admin/ajustes/useRedDelHospital.ts',
  'app/admin/pantallas/PantallasDemostracionClient.tsx',
  'app/admin/pruebas/PruebasClient.tsx',
  'app/operador/OperadorClient.tsx',
  'components/admin/HistoricoTurnos.tsx',
  'components/admin/UnificarConsultorios.tsx',
  'lib/pantallas/forma.ts',
  'lib/realtime/canal.ts',
])

/** Rutas publicas que el Swagger del Backend no trae. */
const SIN_SWAGGER = new Set(['/api/v1/integration/spec'])

/** Armadas por partes: la accion o el id se agregan despues, y se comprueban por su comienzo. */
const POR_PARTES = new Set(['/api/doctor/tickets/*/*', '/api/counter/tickets/*/*', '/api/screens/voice', '/api/consultorio', '/api/doctor', '/api/screens', '/api/:path'])

function archivos(carpeta) {
  return readdirSync(join(RAIZ, carpeta), { withFileTypes: true }).flatMap((e) => {
    const ruta = `${carpeta}/${e.name}`
    if (e.isDirectory()) return /^(modo-prueba|muestra)/.test(e.name) ? [] : archivos(ruta)
    return /\.tsx?$/.test(e.name) ? [ruta] : []
  })
}

const FUENTES = [...['app', 'components', 'lib'].flatMap(archivos), 'proxy.ts'].map((archivo) => [
  archivo,
  readFileSync(join(RAIZ, archivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
])

const CONSTANTES = new Map(
  FUENTES.flatMap(([, texto]) => [...texto.matchAll(/const (\w+) = ['"`]([^'"`]*)['"`]/g)].map((m) => [m[1], m[2]])),
)

function resolver(literal) {
  let ruta = literal
  for (let i = 0; i < 5 && ruta.includes('${'); i += 1) {
    ruta = ruta.replace(/\$\{(\w+)\}/g, (todo, nombre) => CONSTANTES.get(nombre) ?? todo)
  }
  // Lo que va pegado a un tramo (`/tickets${consulta}`) es la consulta, no un tramo.
  return ruta.replace(/\$\{[^}]*\}/g, '*').split('?')[0].replace(/([^/])\*+$/, '$1').replace(/\*+/g, '*').replace(/\/$/, '')
}

function rutasDe(texto) {
  return [...texto.matchAll(/'(\/api\/[^'\n]*)'|"(\/api\/[^"\n]*)"|`((?:\/api\/|\$\{\w+\}\/)[^`]*)`/g)]
    .map((m) => resolver(m[1] ?? m[2] ?? m[3]))
    .filter((ruta) => ruta.startsWith('/api/'))
}

test('el Frontend solo llama rutas que el Backend tiene', () => {
  const desconocidas = FUENTES.filter(([archivo]) => !RETIRADOS.has(archivo)).flatMap(([archivo, texto]) =>
    rutasDe(texto)
      .filter((ruta) => !DEL_BACKEND.has(ruta) && !SIN_SWAGGER.has(ruta) && !POR_PARTES.has(ruta) && !PROPIAS.some((propia) => propia.test(ruta)))
      .map((ruta) => `${archivo}: ${ruta}`),
  )
  assert.deepEqual([...new Set(desconocidas)], [])
})

test('lo retirado sigue existiendo: si se borra o se conecta, sale de la lista', () => {
  const porArchivo = new Map(FUENTES)
  for (const archivo of RETIRADOS) {
    const rutas = rutasDe(porArchivo.get(archivo) ?? '')
    assert.ok(rutas.some((ruta) => !DEL_BACKEND.has(ruta)), `${archivo} ya no llama ninguna ruta sin Backend`)
  }
})
