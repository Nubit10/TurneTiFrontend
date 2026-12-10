// El fondo del televisor: "" (nunca se eligio) es la foto del hospital,
// "ninguno" es fondo liso, y solo se aceptan rutas de este mismo sitio.
import assert from 'node:assert/strict'
import test from 'node:test'

const { FONDO_POR_DEFECTO, SIN_FONDO, rutaDelFondo, esFondoValido, opcionDelFondo } = await import(
  '@/lib/turnos/fondo-pantalla'
)
const { guardarPantallaSinRed, leerPantallaSinRed } = await import('@/lib/turnos/pantalla-sin-red')
const { CONFIGURACION_INICIAL } = await import('@/lib/turnos/configuracion-inicial')

test('una instalacion que nunca eligio fondo muestra la foto por defecto', () => {
  assert.equal(rutaDelFondo(''), FONDO_POR_DEFECTO)
  assert.equal(rutaDelFondo('   '), FONDO_POR_DEFECTO)
})

test('"sin fondo" es una eleccion explicita y no muestra imagen', () => {
  assert.equal(rutaDelFondo(SIN_FONDO), null)
})

test('una ruta propia se respeta tal cual', () => {
  assert.equal(rutaDelFondo('/img/fondo-sala.jpg'), '/img/fondo-sala.jpg')
})

test('solo se aceptan rutas de este mismo sitio, vacio o "sin fondo"', () => {
  assert.equal(esFondoValido(''), true)
  assert.equal(esFondoValido(SIN_FONDO), true)
  assert.equal(esFondoValido('/img/fondo-sala.jpg'), true)
  assert.equal(esFondoValido('https://otro.com/x.png'), false)
  assert.equal(esFondoValido('//otro.com/x.png'), false)
  assert.equal(esFondoValido('/img/../../secreto'), false)
})

test('rutas que el navegador convierte en externas se rechazan', () => {
  // El navegador lee "\" como "/" y borra tabuladores y saltos de linea:
  // new URL('/\\evil.com/a.png', base) apunta a evil.com.
  assert.equal(esFondoValido('/\\evil.com/a.png'), false)
  assert.equal(esFondoValido('/\t/evil.com/a.png'), false)
  assert.equal(esFondoValido('/\n/evil.com/a.png'), false)
  assert.equal(esFondoValido('/img/fondo sala.jpg'), false)
  assert.equal(esFondoValido('/img/a:b.png'), false)
  assert.equal(esFondoValido('/img/fondo_sala-2.jpg'), true)
})

test('un fondo guardado con la regla vieja que apunta fuera del sitio se pinta como la foto por defecto', () => {
  assert.equal(rutaDelFondo('/\\evil.com/a.png'), FONDO_POR_DEFECTO)
  assert.equal(rutaDelFondo('//evil.com/a.png'), FONDO_POR_DEFECTO)
})

test('la pantalla sin red no recupera un fondo que apunte fuera del sitio', () => {
  const caja = almacen()
  const configuracion = { ...CONFIGURACION_INICIAL, fondoPantalla: '/\\evil.com/a.png' }
  guardarPantallaSinRed(caja, { casillas: [], configuracion })
  assert.equal(leerPantallaSinRed(caja), null)
})

test('la opcion que ve el administrador sale del valor guardado', () => {
  assert.equal(opcionDelFondo(''), 'POR_DEFECTO')
  assert.equal(opcionDelFondo(FONDO_POR_DEFECTO), 'POR_DEFECTO')
  assert.equal(opcionDelFondo(SIN_FONDO), 'NINGUNO')
  assert.equal(opcionDelFondo('/img/fondo-sala.jpg'), 'PROPIO')
})

function almacen() {
  const datos = new Map()
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  }
}

test('la pantalla sin red se recupera aunque el fondo nunca se haya elegido o sea "sin fondo"', () => {
  for (const fondoPantalla of ['', SIN_FONDO]) {
    const caja = almacen()
    const configuracion = { ...CONFIGURACION_INICIAL, fondoPantalla }
    guardarPantallaSinRed(caja, { casillas: [], configuracion })
    const leida = leerPantallaSinRed(caja)
    assert.ok(leida, `debio recuperarse con fondo "${fondoPantalla}"`)
    assert.equal(leida.cartelera.fondoPantalla, fondoPantalla)
  }
})

// --- Galeria de Cloudinary ---------------------------------------------------

const FOTO = 'https://res.cloudinary.com/hospital-chinu/image/upload/v1729900000/turnos/fondos/evento_salud.jpg'

test('una foto de la galeria es un fondo valido y se pide ajustada al televisor', async () => {
  const { valorDelFondo } = await import('@/lib/turnos/fondo-pantalla')
  assert.equal(esFondoValido(FOTO), true)
  assert.equal(opcionDelFondo(FOTO), 'GALERIA')
  assert.equal(valorDelFondo('GALERIA', '', FOTO), FOTO)
  assert.equal(
    rutaDelFondo(FOTO),
    'https://res.cloudinary.com/hospital-chinu/image/upload/f_auto,q_auto:best,w_1920,h_1080,c_limit/v1729900000/turnos/fondos/evento_salud.jpg',
  )
})

test('solo pasan direcciones de imagenes de Cloudinary, nada de otro servidor', () => {
  for (const ajena of [
    'https://evil.com/image/upload/x.jpg',
    'http://res.cloudinary.com/hospital/image/upload/x.jpg',
    'https://res.cloudinary.com.evil.com/hospital/image/upload/x.jpg',
    // Un video de la galeria SI pasa desde SPEC-30 (tests/galeria-del-backend.test.mjs); uno que no es de video, no.
    'https://res.cloudinary.com/hospital/video/upload/x.gif',
    'https://res.cloudinary.com/hospital/image/upload/../../x.jpg',
    'https://res.cloudinary.com/hospital/image/upload/x.jpg?a=1',
    'https://res.cloudinary.com/hospital/image/upload/x.svg',
  ]) {
    assert.equal(esFondoValido(ajena), false, ajena)
    assert.equal(rutaDelFondo(ajena), FONDO_POR_DEFECTO, ajena)
  }
})

// --- Encuadre: mover y acercar la foto ----------------------------------------

test('el encuadre se guarda junto a la foto y se lee igual', async () => {
  const { conEncuadre, separarFondo, ENCUADRE_CENTRADO } = await import('@/lib/turnos/fondo-pantalla')
  const valor = conEncuadre(FOTO, { x: 30, y: 70, zoom: 1.5 })
  assert.equal(valor, `${FOTO}#encuadre=30,70,150`)
  assert.equal(esFondoValido(valor), true)
  assert.equal(opcionDelFondo(valor), 'GALERIA')
  assert.deepEqual(separarFondo(valor), { base: FOTO, encuadre: { x: 30, y: 70, zoom: 1.5 } })
  // Centrada no lleva nada: lo de siempre se sigue guardando igual.
  assert.equal(conEncuadre(FOTO, ENCUADRE_CENTRADO), FOTO)
  // La foto del hospital ("") se escribe con su ruta para colgarle el encuadre.
  const hospital = conEncuadre('', { x: 50, y: 20, zoom: 1 })
  assert.equal(hospital, `${FONDO_POR_DEFECTO}#encuadre=50,20,100`)
  assert.equal(opcionDelFondo(hospital), 'POR_DEFECTO')
  assert.equal(rutaDelFondo(hospital), FONDO_POR_DEFECTO)
  assert.equal(conEncuadre(SIN_FONDO, { x: 10, y: 10, zoom: 2 }), SIN_FONDO)
})

test('al acercar, la foto se pide mas grande para que siga en HD', () => {
  assert.match(rutaDelFondo(`${FOTO}#encuadre=50,50,200`), /,w_3840,h_2160,c_limit\//)
  assert.match(rutaDelFondo(`${FOTO}#encuadre=50,50,150`), /,w_2880,h_1620,c_limit\//)
})

test('un encuadre con otra forma no pasa', () => {
  for (const malo of [
    `${FOTO}#encuadre=50,50`,
    `${FOTO}#otra=1`,
    `${FOTO}#encuadre=50,50,150#x`,
    '#encuadre=50,50,150',
    `${SIN_FONDO}#encuadre=50,50,150`,
    '/img/x.png#encuadre=a,b,c',
  ]) {
    assert.equal(esFondoValido(malo), false, malo)
  }
})
