import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { COOKIE_DE_LA_SESION, isAuthSessionCookie } from '@/lib/auth-cookies'

test('la sesion tiene nombre propio: el de Auth.js lo comparte CliqCut con demo.cliqcut.com', () => {
  assert.match(COOKIE_DE_LA_SESION, /turnetix\.session-token$/)
  assert.ok(isAuthSessionCookie(COOKIE_DE_LA_SESION))
  assert.ok(isAuthSessionCookie('__Secure-turnetix.session-token.0'), 'partida en pedazos tambien se borra')
})

test('quien escribe la sesion y quienes la leen usan el mismo nombre', () => {
  assert.match(readFileSync('lib/auth.ts', 'utf8'), /sessionToken: \{ name: COOKIE_DE_LA_SESION \}/)
  for (const archivo of ['proxy.ts', 'lib/backend/servidor.ts']) {
    assert.match(readFileSync(archivo, 'utf8'), /cookieName: COOKIE_DE_LA_SESION/, archivo)
  }
})
