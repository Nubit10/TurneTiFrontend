// SPEC-27: Ajustes como indice y cada seccion con su propia direccion.
import assert from 'node:assert/strict'
import test from 'node:test'

const { leerSeccion, direccionDeSeccion } = await import('@/lib/ajustes/secciones')

const leer = (texto) => leerSeccion(new URLSearchParams(texto))

test('sin seccion, o con una que no existe, es el indice', () => {
  assert.equal(leer(''), null)
  assert.equal(leer('seccion=logo'), null)
})

test('una seccion con su parte; la sala sin parte (o con una mala) abre la cartelera', () => {
  assert.deepEqual(leer('seccion=horarios'), { seccion: 'horarios', parte: null })
  assert.deepEqual(leer('seccion=horarios&parte=sonido'), { seccion: 'horarios', parte: null })
  assert.deepEqual(leer('seccion=sala&parte=televisores'), { seccion: 'sala', parte: 'televisores' })
  assert.deepEqual(leer('seccion=sala'), { seccion: 'sala', parte: 'cartelera' })
  assert.deepEqual(leer('seccion=sala&parte=fondo'), { seccion: 'sala', parte: 'cartelera' })
})

test('las direcciones viejas de la ventana de pantallas siguen sirviendo', () => {
  assert.deepEqual(leer('abrir=pantallas&pestana=sala'), { seccion: 'sala', parte: 'sonido' })
  assert.deepEqual(leer('abrir=pantallas&pestana=televisores'), { seccion: 'sala', parte: 'televisores' })
  assert.deepEqual(leer('abrir=pantallas'), { seccion: 'sala', parte: 'sonido' })
})

test('la direccion de cada seccion se vuelve a leer igual', () => {
  assert.equal(direccionDeSeccion(), '/admin/ajustes')
  assert.equal(direccionDeSeccion('nombres'), '/admin/ajustes?seccion=nombres')
  assert.deepEqual(leer('seccion=formatos'), { seccion: 'formatos', parte: null })
  assert.equal(direccionDeSeccion('sala'), '/admin/ajustes?seccion=sala&parte=cartelera')
  const direccion = direccionDeSeccion('sala', 'sonido')
  assert.deepEqual(leer(direccion.split('?')[1]), { seccion: 'sala', parte: 'sonido' })
})
