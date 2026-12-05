// Los enlaces de consultorio se retiraron: los medicos entran SOLO con su PIN.
// Un enlace viejo (`/consultorio/<token>`, guardado en un chat o en el
// historial) no puede abrir ningun consultorio: lleva a la pantalla del PIN,
// borra la cookie que hubiera y no guarda el token del enlace en ninguna parte.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'

const { default: proxy } = await import('@/proxy')

for (const enlace of ['/consultorio/token-que-parece-bueno', '/consultorio/abc%E0%A4%A']) {
  test(`un enlace viejo (${enlace}) no da entrada: lleva al PIN y borra la cookie`, async () => {
    const respuesta = await proxy(new NextRequest(`http://localhost${enlace}`))

    assert.equal(respuesta.status, 307)
    assert.equal(new URL(respuesta.headers.get('location')).pathname, '/medico')
    const cookie = respuesta.cookies.get('turnos_consultorio')
    assert.equal(cookie?.value, '', 'nunca se guarda el token del enlace')
    assert.equal(cookie?.maxAge, 0)
  })
}
