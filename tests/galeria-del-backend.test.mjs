// La galeria del negocio (SPEC-30): traduccion de `MediaList`, revision del
// archivo antes de subirlo y el video de fondo en la cartelera.
import assert from 'node:assert/strict'
import test from 'node:test'

const { galeriaDesde, elementoDesde, problemaDelArchivo, tipoDelArchivo, duracionLegible, marcarEnUso, LIMITES_DE_FABRICA } =
  await import('@/lib/galeria/backend')
const { rutaDelFondo, esFondoValido, videoDelFondo, posterDelVideo, esFotoDeGaleria, FONDO_POR_DEFECTO } = await import(
  '@/lib/turnos/fondo-pantalla'
)
const { cuerpoDeAjustesDeCartelera, ajustesDeCarteleraDesdeElBackend } = await import('@/lib/cartelera/backend')

const VIDEO = 'https://res.cloudinary.com/demo/video/upload/q_auto,w_1920,c_limit/v17/turnetix/hospital/sala.mp4'
const IMAGEN = 'https://res.cloudinary.com/demo/image/upload/v17/turnetix/hospital/sala.jpg'

const MEDIA_LIST = {
  configured: true,
  limits: { imageBytes: 8 * 1048576, videoBytes: 50 * 1048576, videoSeconds: 180, images: 20, videos: 5 },
  items: [
    { id: 'v1', kind: 'video', url: VIDEO, posterUrl: posterDelVideo(VIDEO), format: 'mp4', width: 1920, height: 1080, bytes: 9, duration: 65.4, name: 'sala.mp4', createdAt: '2026-12-09T10:00:00Z', inUse: true },
    { id: 'i1', kind: 'image', url: IMAGEN, posterUrl: null, format: 'jpg', width: 1920, height: 1080, bytes: 9, duration: null, name: 'sala.jpg', createdAt: '2026-12-09T09:00:00Z', inUse: false },
    { id: 'x', kind: 'audio', url: IMAGEN },
    { id: 'y', kind: 'image', url: 'http://inseguro/x.jpg' },
  ],
}

test('la lista del Backend se traduce y descarta lo mal formado', () => {
  const galeria = galeriaDesde(MEDIA_LIST)
  assert.equal(galeria.configurada, true)
  assert.equal(galeria.limites.videos, 5)
  assert.deepEqual(galeria.elementos.map((e) => [e.id, e.tipo, e.enUso]), [['v1', 'video', true], ['i1', 'imagen', false]])
  assert.equal(galeria.elementos[0].miniatura, posterDelVideo(VIDEO))
  assert.equal(galeria.elementos[1].miniatura, IMAGEN)
  assert.equal(galeria.elementos[1].duracion, null)
})

test('una respuesta rara deja la galeria vacia, sin subir y con los topes de la guia', () => {
  assert.deepEqual(galeriaDesde(null), { configurada: false, limites: LIMITES_DE_FABRICA, elementos: [] })
  assert.equal(elementoDesde({ id: '', kind: 'image', url: IMAGEN }), null)
})

test('el archivo se revisa con los topes antes de subirlo', () => {
  const galeria = galeriaDesde(MEDIA_LIST)
  const MB = 1048576
  assert.equal(problemaDelArchivo({ type: 'image/gif', name: 'a.gif', size: 10 }, galeria), 'Sube una imagen PNG, JPG o WEBP, o un video MP4, WEBM o MOV.')
  assert.equal(problemaDelArchivo({ type: 'image/png', name: 'a.png', size: 9 * MB }, galeria), 'La imagen pesa más de 8 MB.')
  assert.equal(problemaDelArchivo({ type: 'video/mp4', name: 'a.mp4', size: 51 * MB }, galeria), 'El archivo pesa más de 50 MB.')
  assert.equal(problemaDelArchivo({ type: 'video/mp4', name: 'a.mp4', size: MB }, galeria, 200), 'El video dura más de 3 minutos.')
  assert.equal(problemaDelArchivo({ type: 'video/quicktime', name: 'a.mov', size: MB }, galeria, 60), null)
  const llena = { ...galeria, limites: { ...galeria.limites, imagenes: 1 } }
  assert.match(problemaDelArchivo({ type: 'image/jpeg', name: 'a.jpg', size: MB }, llena), /llena \(1 imágenes\)/)
})

test('sin tipo del navegador, la extension decide', () => {
  assert.equal(tipoDelArchivo({ type: '', name: 'Sala.MOV' }), 'video')
  assert.equal(tipoDelArchivo({ type: '', name: 'foto.webp' }), 'imagen')
  assert.equal(tipoDelArchivo({ type: '', name: 'nada' }), null)
})

test('la duracion se lee corta', () => {
  assert.equal(duracionLegible(65.4), '1:05')
  assert.equal(duracionLegible(12), '12 s')
  assert.equal(duracionLegible(null), '')
})

test('tras guardar, la marca "en uso" sigue al fondo', () => {
  const { elementos } = galeriaDesde(MEDIA_LIST)
  assert.deepEqual(marcarEnUso(elementos, IMAGEN).map((e) => e.enUso), [false, true])
  assert.deepEqual(marcarEnUso(elementos, '').map((e) => e.enUso), [false, false])
})

test('un video de la galeria es un fondo valido; en la imagen, su primer cuadro', () => {
  assert.equal(esFondoValido(VIDEO), true)
  assert.equal(videoDelFondo(VIDEO), VIDEO)
  assert.equal(videoDelFondo(IMAGEN), null)
  assert.equal(rutaDelFondo(VIDEO), 'https://res.cloudinary.com/demo/video/upload/so_0,q_auto,w_1920,c_limit/v17/turnetix/hospital/sala.jpg')
  // Un video no se encuadra, y uno fuera de Cloudinary no pasa.
  assert.equal(esFondoValido(`${VIDEO}#encuadre=50,30,140`), false)
  assert.equal(rutaDelFondo('https://otro.com/video.mp4'), FONDO_POR_DEFECTO)
})

test('el primer cuadro sin la transformacion de siempre', () => {
  assert.equal(
    posterDelVideo('https://res.cloudinary.com/demo/video/upload/v1/a/b.webm'),
    'https://res.cloudinary.com/demo/video/upload/so_0,q_auto,w_1920,c_limit/v1/a/b.jpg',
  )
})

test('una foto de la galeria con transformaciones sigue siendo valida', () => {
  assert.equal(esFotoDeGaleria('https://res.cloudinary.com/demo/image/upload/q_auto:best,w_1920/v1/a/b.png'), true)
})

test('backgroundKind se lee pero no vuelve en el PUT', () => {
  const ajustes = ajustesDeCarteleraDesdeElBackend({ columns: [], abbreviations: [], background: VIDEO, backgroundKind: 'video', version: 3 })
  const cuerpo = cuerpoDeAjustesDeCartelera(ajustes)
  assert.equal(cuerpo.background, VIDEO)
  assert.equal('backgroundKind' in cuerpo, false)
})
