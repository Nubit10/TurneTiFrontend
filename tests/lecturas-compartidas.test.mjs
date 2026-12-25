import test from 'node:test'
import assert from 'node:assert/strict'

const { pedir, esCancelacion } = await import('@/lib/api/cliente')
const { MS_PARA_COMPARTIR } = await import('@/lib/api/lecturas-compartidas')
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/** Un `fetch` que tarda y cuenta cuantas veces lo llamaron. */
function conFetch(ms = 60) {
  const llamadas = []
  globalThis.fetch = (url, init) =>
    new Promise((resolver, rechazar) => {
      const n = llamadas.push({ url, init, cortada: false })
      const reloj = setTimeout(() => resolver(new Response(JSON.stringify({ n, lista: [1] }), { status: 200 })), ms)
      init?.signal?.addEventListener('abort', () => {
        llamadas[n - 1].cortada = true
        clearTimeout(reloj)
        rechazar(new DOMException('cortada', 'AbortError'))
      })
    })
  return llamadas
}

test('tres lecturas iguales a la vez salen una sola vez y cada quien recibe su copia', async () => {
  const llamadas = conFetch()
  const [a, b, c] = await Promise.all([pedir('/api/services'), pedir('/api/services'), pedir('/api/services')])
  assert.equal(llamadas.length, 1)
  assert.deepEqual(a, b)
  b.lista.push(2)
  assert.deepEqual(a.lista, [1])
  assert.deepEqual(c.lista, [1])
})

test('otra direccion, una relectura posterior o una ya terminada salen de nuevo', async () => {
  const llamadas = conFetch(MS_PARA_COMPARTIR * 3)
  const primera = pedir('/api/services')
  const otra = pedir('/api/offices')
  await esperar(MS_PARA_COMPARTIR + 15)
  const relectura = pedir('/api/services')
  await Promise.all([primera, otra, relectura])
  await pedir('/api/services')
  assert.equal(llamadas.length, 4)
})

test('tras guardar un cambio no se reparte una lectura que salio antes', async () => {
  const llamadas = conFetch(12)
  const antes = pedir('/api/services')
  const guardar = pedir('/api/services', { method: 'POST', body: '{}' })
  await guardar
  const despues = pedir('/api/services')
  await Promise.all([antes, despues])
  assert.equal(llamadas.filter((l) => l.init?.method !== 'POST').length, 2)
})

test('cancelar la propia no corta la de los demas; sin nadie esperando, se corta', async () => {
  const llamadas = conFetch()
  const mio = new AbortController()
  const cancelada = pedir('/api/x', { signal: mio.signal })
  const vecina = pedir('/api/x')
  mio.abort()
  await assert.rejects(cancelada, (error) => esCancelacion(error))
  assert.equal((await vecina).n, 1)
  assert.equal(llamadas[0].cortada, false)

  const solo = new AbortController()
  const unica = pedir('/api/y', { signal: solo.signal })
  solo.abort()
  await assert.rejects(unica, (error) => esCancelacion(error))
  assert.equal(llamadas[1].cortada, true)
})

test('un error llega a todos los que esperaban', async () => {
  let veces = 0
  globalThis.fetch = async () => {
    veces += 1
    await esperar(20)
    return new Response(JSON.stringify({ message: 'No existe' }), { status: 404 })
  }
  const r = await Promise.allSettled([pedir('/api/z'), pedir('/api/z')])
  assert.equal(veces, 1)
  assert.ok(r.every((x) => x.status === 'rejected' && x.reason.status === 404))
})
