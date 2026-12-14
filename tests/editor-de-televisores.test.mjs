// SPEC-35: el editor de televisores por arrastre (asas, empujar a la vecina,
// hacer espacio al mostrar una seccion) y el contenido entre televisores.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  DISENO_DE_FABRICA,
  PLANTILLAS,
  alternarEnLista,
  cambiarEmpujando,
  contenidoCopiadoDe,
  mostrarHaciendoEspacio,
  problemasDelDiseno,
  regionArrastrada,
  resumenDelContenido,
  resumenDelDiseno,
  tamanoEnPalabras,
  televisoresQueUsan,
  TEXTO_DEL_ESTADO,
} = await import('@/lib/pantallas/diseno-del-televisor')

const tres = PLANTILLAS.find((p) => p.id === 'tres').diseno
const sinDatos = ({ x, y, w, h }) => ({ x, y, w, h })

test('las asas cambian el lado que toca y no bajan del minimo ni se salen', () => {
  const r = { x: 2, y: 2, w: 6, h: 6 }
  assert.deepEqual(regionArrastrada(r, 'mover', 20, -20), { x: 6, y: 0, w: 6, h: 6 })
  assert.deepEqual(regionArrastrada(r, 'se', 2, 1), { x: 2, y: 2, w: 8, h: 7 })
  assert.deepEqual(regionArrastrada(r, 'no', -1, -2), { x: 1, y: 0, w: 7, h: 8 })
  assert.deepEqual(regionArrastrada(r, 'o', 10, 0, 4), { x: 4, y: 2, w: 4, h: 6 }, 'tope en el minimo')
  assert.deepEqual(regionArrastrada(r, 'e', 30, 0), { x: 2, y: 2, w: 10, h: 6 }, 'tope en el borde')
})

test('agrandar Turnos contra Video hace que Video ceda su borde', () => {
  const nuevo = cambiarEmpujando(DISENO_DE_FABRICA, 'turnos', { x: 0, y: 0, w: 9, h: 12 })
  assert.deepEqual(sinDatos(nuevo.turnos), { x: 0, y: 0, w: 9, h: 12 })
  assert.deepEqual(sinDatos(nuevo.video), { x: 9, y: 0, w: 3, h: 12 })
  assert.deepEqual(problemasDelDiseno(nuevo), [])
})

test('si la vecina quedaria bajo su minimo, no se mueve nada', () => {
  const nuevo = cambiarEmpujando(DISENO_DE_FABRICA, 'turnos', { x: 0, y: 0, w: 11, h: 12 })
  assert.equal(nuevo, DISENO_DE_FABRICA)
})

test('sin choque, empujar es lo mismo que mover', () => {
  const nuevo = cambiarEmpujando(tres, 'video', { x: 8, y: 0, w: 4, h: 5 })
  assert.deepEqual(sinDatos(nuevo.video), { x: 8, y: 0, w: 4, h: 5 })
  assert.deepEqual(sinDatos(nuevo.imagenes), sinDatos(tres.imagenes))
})

test('mostrar Imagenes sin hueco parte a Video en dos (no a Turnos)', () => {
  const nuevo = mostrarHaciendoEspacio(DISENO_DE_FABRICA, 'imagenes')
  assert.ok(nuevo)
  assert.deepEqual(sinDatos(nuevo.turnos), sinDatos(DISENO_DE_FABRICA.turnos))
  assert.deepEqual(sinDatos(nuevo.video), { x: 8, y: 0, w: 4, h: 6 })
  assert.deepEqual(sinDatos(nuevo.imagenes), { x: 8, y: 6, w: 4, h: 6 })
  assert.equal(nuevo.imagenes.visible, true)
  assert.deepEqual(problemasDelDiseno(nuevo), [])
})

test('mostrar Video con Turnos a pantalla completa parte a Turnos', () => {
  const solo = PLANTILLAS.find((p) => p.id === 'solo-turnos').diseno
  const nuevo = mostrarHaciendoEspacio(solo, 'video')
  assert.ok(nuevo)
  assert.deepEqual(problemasDelDiseno(nuevo), [])
  assert.equal(nuevo.video.visible, true)
})

test('el tamaño se dice en palabras', () => {
  assert.equal(tamanoEnPalabras({ w: 8, h: 12 }), 'Ocupa dos tercios del ancho y todo el alto')
  assert.equal(tamanoEnPalabras({ w: 5, h: 6 }), 'Ocupa 5 de 12 partes del ancho y la mitad del alto')
})

test('que televisores usan un elemento: "todos" o elegido, con su seccion visible', () => {
  const base = { segundosPorImagen: 8, videoSinSonido: true }
  const tvs = [
    { nombre: 'A', diseno: DISENO_DE_FABRICA, contenido: { ...base, videoIds: null, imagenIds: null } },
    { nombre: 'B', diseno: DISENO_DE_FABRICA, contenido: { ...base, videoIds: ['v2'], imagenIds: ['i1'] } },
    { nombre: 'C', diseno: tres, contenido: { ...base, videoIds: [], imagenIds: ['i1'] } },
  ]
  assert.deepEqual(televisoresQueUsan(tvs, 'v1', 'video').map((t) => t.nombre), ['A'])
  assert.deepEqual(televisoresQueUsan(tvs, 'v2', 'video').map((t) => t.nombre), ['A', 'B'])
  assert.deepEqual(televisoresQueUsan(tvs, 'i1', 'imagen').map((t) => t.nombre), ['C'], 'A y B tienen Imagenes escondida')
})

test('copiar el contenido de otro televisor da una copia independiente', () => {
  const origen = { videoIds: ['v1'], imagenIds: null, segundosPorImagen: 10, videoSinSonido: false }
  const copia = contenidoCopiadoDe(origen)
  assert.deepEqual(copia, origen)
  copia.videoIds.push('v2')
  assert.deepEqual(origen.videoIds, ['v1'])
})

test('marcar y desmarcar conserva el orden; con "todos" no cambia', () => {
  assert.deepEqual(alternarEnLista(['a', 'b'], 'c'), ['a', 'b', 'c'])
  assert.deepEqual(alternarEnLista(['a', 'b', 'c'], 'b'), ['a', 'c'])
  assert.equal(alternarEnLista(null, 'a'), null)
})

test('los estados se dicen sin palabras tecnicas', () => {
  assert.equal(TEXTO_DEL_ESTADO['sin-aparato'], 'Sin televisor vinculado')
})

test('el menu del editor resume el diseño y el contenido de las partes que se ven', () => {
  assert.equal(resumenDelDiseno(tres), 'Turnos · Video · Imágenes')
  const soloTurnos = { ...tres, video: { ...tres.video, visible: false }, imagenes: { ...tres.imagenes, visible: false } }
  assert.equal(resumenDelDiseno(soloTurnos), 'Turnos')
  const contenido = { videoIds: null, imagenIds: ['a'], segundosPorImagen: 10, videoSinSonido: true }
  assert.equal(resumenDelContenido(contenido, tres), 'Todos los videos · 1 imagen')
  assert.equal(resumenDelContenido({ ...contenido, videoIds: [], imagenIds: ['a', 'b'] }, tres), 'Sin videos · 2 imágenes')
  assert.equal(resumenDelContenido(contenido, soloTurnos), 'Solo turnos')
})

test('la vista previa arma la pantalla con lo que se edita: todos, una lista en su orden, o nada', async () => {
  const { pantallaDeVistaPrevia } = await import('@/lib/pantallas/vista-previa')
  const el = (id, tipo) => ({ id, tipo, url: `https://res.cloudinary.com/x/${id}`, miniatura: null, formato: 'jpg', ancho: 1, alto: 1, bytes: 1, duracion: null, nombre: id, creadoEn: '', enUso: false })
  const galeria = [el('v1', 'video'), el('v2', 'video'), el('i1', 'imagen'), el('i2', 'imagen')]
  const tv = { id: 't', nombre: 'TV', sala: 'Sala', piso: null }
  const contenido = { videoIds: null, imagenIds: ['i2', 'borrada', 'i1'], segundosPorImagen: 8, videoSinSonido: true }
  const p = pantallaDeVistaPrevia(tv, tres, contenido, galeria)
  assert.deepEqual(p.videos.map((m) => m.id), ['v1', 'v2'])
  assert.deepEqual(p.imagenes.map((m) => m.id), ['i2', 'i1'], 'en el orden elegido y sin las borradas')
  assert.equal(p.segundosPorImagen, 8)
  assert.deepEqual(pantallaDeVistaPrevia(tv, tres, { ...contenido, videoIds: [] }, null).videos, [])
})
