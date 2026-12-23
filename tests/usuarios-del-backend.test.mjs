// `GET /api/users` va por paginas (50 sin `limit`): se piden todas (T-49.10).
import assert from 'node:assert/strict'
import test from 'node:test'

const { USUARIOS_POR_PAGINA, pedirUsuarios } = await import('@/lib/api/usuarios-del-backend')
const { pedirEspecialidades, pedirProgramas } = await import('@/lib/api/catalogos-del-backend')

const usuario = (n) => ({ id: `u-${n}`, fullName: `Persona ${n}`, username: `persona${n}`, role: 'ADMISSIONS', isActive: true })

async function conBackend(responder, fn) {
  const antes = globalThis.fetch
  const pedidas = []
  globalThis.fetch = async (url) => {
    const ruta = new URL(String(url), 'http://front.test')
    pedidas.push(`${ruta.pathname}${ruta.search}`)
    return Response.json(responder(ruta.searchParams))
  }
  try {
    return { valor: await fn(), pedidas }
  } finally {
    globalThis.fetch = antes
  }
}

/** Como el Backend: sin `limit`, 50. */
const deA = (total) => (consulta) => {
  const desde = Number(consulta.get('offset') ?? 0)
  const cuantos = Number(consulta.get('limit') ?? 50)
  return Array.from({ length: total }, (_, n) => usuario(n)).slice(desde, desde + cuantos)
}

test('con mas de una pagina llegan todos, sin repetir', async () => {
  const total = USUARIOS_POR_PAGINA + 31
  const { valor, pedidas } = await conBackend(deA(total), () => pedirUsuarios())
  assert.equal(new Set(valor.map((u) => u.id)).size, total)
  assert.equal(pedidas.length, 2)
})

test('si caben en una, no se pide otra', async () => {
  const { valor, pedidas } = await conBackend(deA(81), () => pedirUsuarios())
  assert.equal(valor.length, 81)
  assert.equal(pedidas.length, 1)
})

test('un usuario que no se entiende no corta la lista', async () => {
  const total = USUARIOS_POR_PAGINA + 5
  const conUnoRaro = (consulta) => deA(total)(consulta).map((u) => (u.id === 'u-3' ? { id: 'u-3' } : u))
  const { valor } = await conBackend(conUnoRaro, () => pedirUsuarios())
  assert.equal(valor.length, total - 1)
})

test('programas y especialidades se piden sin `all`: el Backend responde 400', async () => {
  const { pedidas } = await conBackend(() => [], () => Promise.all([pedirProgramas({ todos: true }), pedirEspecialidades({ todos: true })]))
  assert.deepEqual(pedidas, ['/api/programs', '/api/specialties'])
})
