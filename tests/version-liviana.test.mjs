// SPEC-61: que cartelera recibe cada navegador en `/tv`.
import assert from 'node:assert/strict'
import test from 'node:test'

const { necesitaLaLiviana } = await import('@/lib/televisor/version-liviana')

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)'
const SAMSUNG_2025 = `Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) ${WEBKIT} 120.0.6099.5/9.0 TV Safari/537.36`
const CHROME_DE_HOY = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/144.0.0.0 Safari/537.36`

const CASOS = [
  ['Samsung 2016', 'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4.0 TV Safari/538.1', true],
  ['Samsung 2025', SAMSUNG_2025, true],
  ['LG 2016', `Mozilla/5.0 (Web0S; Linux/SmartTV) ${WEBKIT} Chrome/38.0.2125.122 Safari/537.36 WebAppManager`, true],
  ['LG 2025', `Mozilla/5.0 (Web0S; Linux/SmartTV) ${WEBKIT} Chrome/120.0.6099.270 Safari/537.36 WebAppManager`, true],
  ['LG viejo', 'Mozilla/5.0 (Unknown; Linux armv7l) AppleWebKit/537.1+ (KHTML, like Gecko) Safari/537.1+ LG Browser/6.00.00 LG NetCast.TV-2013', true],
  ['La app Turnetix TV', `Mozilla/5.0 (Linux; Android 14; Google TV Streamer Build/UTT1; wv) ${WEBKIT} Version/4.0 Chrome/113.0.5672.136 Safari/537.36 TurnosTV/1.3.9`, false],
  ['La app en un televisor de marca', `Mozilla/5.0 (Linux; Android 12; Hisense SmartTV 4K; wv) ${WEBKIT} Version/4.0 Chrome/113.0.5672.136 Safari/537.36 TurnosTV/1.3.9`, false],
  ['Chrome de hoy en un PC', CHROME_DE_HOY, false],
  ['Chrome de Windows 7', `Mozilla/5.0 (Windows NT 6.1; Win64; x64) ${WEBKIT} Chrome/109.0.0.0 Safari/537.36`, true],
  ['El primer Chrome que sirve', `Mozilla/5.0 (X11; Linux x86_64) ${WEBKIT} Chrome/111.0.0.0 Safari/537.36`, false],
  ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', false],
  ['Safari 16.3', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Safari/605.1.15', true],
  ['Safari 16.4', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Safari/605.1.15', false],
  ['Firefox de hoy', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', false],
  ['Uno que no se reconoce', 'Mozilla/5.0 (Linux) Otro/1.0', true],
  ['Sin decir quien es', '', true],
]

for (const [navegador, agente, liviana] of CASOS) {
  test(`${navegador}: ${liviana ? 'liviana' : 'completa'}`, () => assert.equal(necesitaLaLiviana(agente), liviana))
}

test('?version= manda sobre el navegador; otro valor no cambia nada', () => {
  assert.equal(necesitaLaLiviana(SAMSUNG_2025, 'completa'), false)
  assert.equal(necesitaLaLiviana(CHROME_DE_HOY, 'liviana'), true)
  assert.equal(necesitaLaLiviana(CHROME_DE_HOY, 'otra'), false)
  assert.equal(necesitaLaLiviana(SAMSUNG_2025, null), true)
})
