// SPEC-29: el logo del negocio contra el Backend. Lectura de `BrandStatus`,
// el aviso `brand.changed` del canal, y la revision del archivo antes de subir.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { estadoDeLaMarcaDesde, logoDelAviso, logoDesde, problemaDelArchivoDelLogo } = await import('@/lib/marca/backend')
const { interpretarMensajeDelCanal } = await import('@/lib/tiempo-real/mensajes')
const { esRutaConTokenDelTelevisor } = await import('@/lib/contratos/televisores')
const { rutaDelLogoDelNegocio } = await import('@/lib/contratos/marca')

const LOGO = {
  url: 'https://res.cloudinary.com/demo/image/upload/v17/logo.png',
  width: 1200,
  height: 1000,
  bytes: 30000,
  format: 'png',
  updatedAt: '2026-12-09T15:00:00.000Z',
  lowResolution: false,
}

test('BrandStatus: el logo subido y si se puede subir', () => {
  assert.deepEqual(estadoDeLaMarcaDesde({ name: ' Clínica Norte ', configured: true, logo: LOGO }), {
    nombre: 'Clínica Norte',
    configurada: true,
    logo: { url: LOGO.url, ancho: 1200, alto: 1000, bajaResolucion: false, cambiadoEn: LOGO.updatedAt },
  })
  assert.deepEqual(estadoDeLaMarcaDesde({ configured: false, logo: null }), { nombre: null, configurada: false, logo: null })
})

test('sin una url https no hay logo: va el de fabrica', () => {
  assert.equal(logoDesde({ ...LOGO, url: 'http://otro/logo.png' }), null)
  assert.equal(logoDesde({ ...LOGO, url: 42 }), null)
  assert.deepEqual(estadoDeLaMarcaDesde('nada'), { nombre: null, configurada: false, logo: null })
  assert.deepEqual(estadoDeLaMarcaDesde({ name: '', logo: null }), { nombre: null, configurada: false, logo: null })
})

test('baja resolucion: la dice el servidor, o el lado menor < 300', () => {
  assert.equal(logoDesde({ ...LOGO, lowResolution: true }).bajaResolucion, true)
  const { lowResolution: _sinDato, ...sinDato } = LOGO
  assert.equal(logoDesde({ ...sinDato, width: 299, height: 800 }).bajaResolucion, true)
  assert.equal(logoDesde({ ...sinDato, width: 300, height: 300 }).bajaResolucion, false)
})

test('brand.changed: logo nuevo, de fabrica (null) o releer (mal formado)', () => {
  assert.deepEqual(interpretarMensajeDelCanal(JSON.stringify({ type: 'brand.changed', name: 'Clínica Norte', logo: LOGO })), {
    tipo: 'evento',
    evento: { tipo: 'marca.cambiada', logo: logoDesde(LOGO), nombre: 'Clínica Norte' },
  })
  assert.deepEqual(interpretarMensajeDelCanal(JSON.stringify({ type: 'brand.changed', logo: null })), {
    tipo: 'evento',
    evento: { tipo: 'marca.cambiada', logo: null, nombre: null },
  })
  assert.equal(logoDelAviso({ url: 'roto' }), undefined)
  assert.equal(logoDelAviso(undefined), undefined)
})

test('ninguna pantalla lleva escrito el nombre de un negocio (SPEC-51)', () => {
  for (const archivo of ['components/brand/Marca.tsx', 'app/pantalla/MarcoCartelera.tsx', 'app/pantalla/error.tsx', 'app/layout.tsx', 'app/manifest.ts', 'lib/turnos/configuracion-inicial.ts']) {
    assert.doesNotMatch(readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8'), /San Rafael/i, archivo)
  }
})

test('el archivo se revisa antes de subirlo', () => {
  assert.equal(problemaDelArchivoDelLogo({ type: 'image/png', size: 1024 }), null)
  assert.equal(problemaDelArchivoDelLogo({ type: 'image/webp', size: 5 * 1024 * 1024 }), null)
  assert.equal(problemaDelArchivoDelLogo({ type: 'image/gif', size: 1024 }), 'Sube el logo en PNG, JPG o WEBP.')
  assert.equal(problemaDelArchivoDelLogo({ type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 }), 'El logo pesa más de 5 MB.')
  assert.equal(problemaDelArchivoDelLogo({ type: 'image/png', size: 0 }), 'Elige la imagen del logo.')
})

test('el televisor pide su logo con su token; sin sesion, por el id del negocio', () => {
  assert.equal(esRutaConTokenDelTelevisor('/api/screens/brand'), true)
  assert.equal(esRutaConTokenDelTelevisor('/api/brand'), false)
  assert.equal(rutaDelLogoDelNegocio('hospital chinu'), '/api/brand/logo/hospital%20chinu')
})
